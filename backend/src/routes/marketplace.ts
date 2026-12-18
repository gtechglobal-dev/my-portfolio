import { Router, Request, Response, NextFunction } from 'express';
import {
  getCategories, getProducts, getProduct, getAvailablePinCount,
  getOrders, getOrder, getOrderByPaymentReference, getCustomer, putCustomer, putOrder,
  getWebhookEvent, putWebhookEvent, putFulfilment, getFulfilments, getPins,
  getSchoolIntegration, getSchoolByApiKeyHash,
} from '../marketplace/store.js';
import {
  makeId, makeReference, paystackSignature, constantTimeEqual,
  generateApiKey, hashApiKey, hashToken, orderReturnSignature, type OrderDoc,
} from '../marketplace/types.js';
import { requireDb, authenticateSchool, resolveLaunchToken, generateMarketplaceToken, verifyCustomerToken, type SchoolAuthRequest } from '../marketplace/auth.js';
import { initializePaystack, verifyPaystack, buildOrder, generateAndFulfil, retryOrderFulfilment } from '../marketplace/payment.js';
import { isDbConnected } from '../db.js';
import { decryptPin, isPinEncryptionConfigured } from '../marketplace/pinCrypto.js';
import { rateLimit } from '../marketplace/rateLimit.js';

const router = Router();

function marketplaceBase(req: Request): string {
  const configured = process.env.MARKETPLACE_PUBLIC_URL
    || process.env.SCHOOL_CLIENT_PUBLIC_URL
    || process.env.RENDER_EXTERNAL_URL
    || '';
  return (configured || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
}

router.use(requireDb);

router.get('/bootstrap', async (_req: Request, res: Response) => {
  try {
    const token = _req.query.token as string | undefined;
    let school: any = null;
    if (token) {
      const resolved = await resolveLaunchToken(token);
      if (resolved) school = resolved.school;
    }
    const [categories, allProducts] = await Promise.all([getCategories(), getProducts({ available: true })]);
    const products = allProducts.filter((p) => !p.schoolOnly);
    const availablePins = await getAvailablePinCount();
    res.json({
      categories: categories.map((c) => ({ ...c, productCount: products.filter((p) => p.categoryId === c.id).length })),
      products: products.map((p) => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        shortDescription: p.shortDescription,
        description: p.description,
        image: p.image,
        price: p.price,
        type: p.type,
        minQty: p.minQty,
        maxQty: p.maxQty,
        availableQty: p.type === 'DIGITAL_PIN' ? availablePins : undefined,
        featured: p.featured,
        categoryId: p.categoryId,
        session: p.session,
        usageLimit: p.usageLimit,
      })),
      school,
    });
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to load marketplace' });
  }
});

router.post('/orders/quote', async (req: Request, res: Response) => {
  try {
    const { productId, quantity } = req.body;
    const product = await getProduct(productId);
    if (!product || !product.available || product.schoolOnly) return res.status(404).json({ error: 'Product not found' });
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < product.minQty || qty > product.maxQty) {
      return res.status(400).json({ error: `Quantity must be between ${product.minQty} and ${product.maxQty}` });
    }
    const available = product.type === 'DIGITAL_PIN' ? await getAvailablePinCount(product.session) : Infinity;
    if (qty > available) return res.status(400).json({ error: `Only ${available} PINs available` });
    const bulk = [...(product.bulkPricing || [])].sort((a, b) => b.minQty - a.minQty);
    const unitPrice = bulk.find((b) => qty >= b.minQty)?.price ?? product.price;
    res.json({ product: { id: product.id, name: product.name, type: product.type, image: product.image }, quantity: qty, unitPrice, total: unitPrice * qty });
  } catch {
    res.status(500).json({ error: 'Failed to calculate quote' });
  }
});

router.post('/orders', rateLimit(20, 15 * 60 * 1000, 'create-order'), async (req: Request, res: Response) => {
  try {
    const { productId, quantity, customer, token } = req.body;
    if (!productId || !customer?.name || !customer?.email) {
      return res.status(400).json({ error: 'Product, name and email are required' });
    }
    const product = await getProduct(productId);
    if (!product || !product.available || product.schoolOnly) return res.status(404).json({ error: 'Product not found' });
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < product.minQty || qty > product.maxQty) {
      return res.status(400).json({ error: `Quantity must be between ${product.minQty} and ${product.maxQty}` });
    }
    const available = product.type === 'DIGITAL_PIN' ? await getAvailablePinCount(product.session) : Infinity;
    if (qty > available) return res.status(409).json({ error: 'Insufficient inventory' });

    let school: { id: string; name: string; returnUrl?: string } | null = null;
    let launchTokenId: string | null = null;
    if (token) {
      const resolved = await resolveLaunchToken(token, true);
      if (!resolved) return res.status(401).json({ error: 'Marketplace session expired or already used. Please restart from your school dashboard.' });
      school = resolved.school;
      launchTokenId = resolved.tokenHash;
    }

    const order = buildOrder(customer, [{ product, quantity: qty }], school, launchTokenId);
    await putOrder(order);
    const existingCustomer = await getCustomer(order.customer.email);
    if (!existingCustomer) {
      await putCustomer({
        email: order.customer.email,
        name: order.customer.name,
        phone: order.customer.phone,
        verified: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }
    const init = await initializePaystack(order, order.customer.email);
    order.payment.accessCode = init.access_code;
    order.payment.authorizationUrl = init.authorization_url;
    order.status = 'awaiting_payment';
    await putOrder(order);
    res.status(201).json({
      order: {
        reference: order.reference,
        paymentReference: order.payment.reference,
        total: order.total,
        authorizationUrl: init.authorization_url,
        status: order.status,
      },
    });
  } catch (err: any) {
    res.status(500).json({ error: err.message === 'PAYSTACK_NOT_CONFIGURED' ? 'Payment gateway unavailable' : 'Failed to create order' });
  }
});

router.post('/payment/webhook', async (req: Request, res: Response) => {
  const secret = process.env.PAYSTACK_WEBHOOK_SECRET || process.env.PAYSTACK_SECRET_KEY || '';
  const raw = (req as any).rawBody || JSON.stringify(req.body);
  const signature = req.headers['x-paystack-signature'];
  if (!secret || typeof signature !== 'string' || !constantTimeEqual(paystackSignature(secret, raw), signature)) {
    return res.status(401).json({ error: 'Invalid signature' });
  }
  const event = req.body?.event;
  const reference = req.body?.data?.reference;
  if (!reference) return res.status(400).json({ error: 'Missing reference' });
  const eventId = String(req.body?.data?.id || req.headers['x-paystack-event-id'] || reference);
  const existing = await getWebhookEvent(eventId);
  if (existing) return res.json({ received: true, duplicate: true });

  try {
    if (event === 'charge.success') {
      await putWebhookEvent({ id: eventId, event, reference, status: 'processed', createdAt: new Date().toISOString() });
      await confirmPayment(reference);
    } else {
      await putWebhookEvent({ id: eventId, event, reference, status: 'processed', createdAt: new Date().toISOString() });
    }
    res.json({ received: true });
  } catch (err: any) {
    await putWebhookEvent({ id: eventId, event, reference, status: 'failed', createdAt: new Date().toISOString() });
    res.status(500).json({ error: 'Processing failed' });
  }
});

const confirmLocks = new Map<string, Promise<any>>();
const withConfirmLock = async <T>(key: string, task: () => Promise<T>): Promise<T> => {
  const prev = confirmLocks.get(key) || Promise.resolve();
  const next = prev.catch(() => {}).then(task);
  const cleanup = next.finally(() => { if (confirmLocks.get(key) === cleanup) confirmLocks.delete(key); }).catch(() => {});
  confirmLocks.set(key, cleanup);
  return next;
};

async function confirmPayment(reference: string): Promise<OrderDoc | null> {
  return withConfirmLock(String(reference || ''), async () => {
  const order = await getOrderByPaymentReference(reference);
  if (!order) return null;
  if (order.payment.status === 'success' && order.fulfilment?.status === 'delivered') return order;

  const verification = await verifyPaystack(reference);
  const expectedMinor = Math.round(Number(order.total || 0) * 100);
  const verifiedRef = String(verification.reference || reference);
  const verifiedCurrency = String(verification.currency || 'NGN').toUpperCase();
  const amountMatches = verification.amountMinor === expectedMinor;
  const refMatches = verifiedRef === String(order.payment.reference || reference);
  const currencyMatches = verifiedCurrency === String(order.currency || 'NGN').toUpperCase();
  const gatewayStatus = String(verification.status || '').toLowerCase();

  if (!verification.verified || !amountMatches || !refMatches || !currencyMatches) {
    // Only mark terminal failure for explicitly failed/abandoned/reversed gateway statuses.
    if (['failed', 'abandoned', 'reversed'].includes(gatewayStatus)) {
      order.payment.status = gatewayStatus === 'reversed' ? 'reversed' : gatewayStatus === 'abandoned' ? 'abandoned' : 'failed';
      order.status = 'failed';
    } else {
      // Pending/unknown/mismatch: never treat as completed.
      order.payment.status = 'pending';
      if (order.status !== 'delivered') order.status = 'awaiting_payment';
    }
    order.updatedAt = new Date().toISOString();
    await putOrder(order);
    return order;
  }

  // Re-read after verification to avoid double fulfilment.
  const fresh = await getOrderByPaymentReference(reference);
  const current = fresh || order;
  if (current.payment.status === 'success' && current.fulfilment?.status === 'delivered') return current;

  current.payment.status = 'success';
  current.payment.paidAt = verification.paidAt;
  current.payment.gatewayResponse = verification.gatewayResponse;
  if (current.status !== 'delivered') current.status = 'processing';
  current.updatedAt = new Date().toISOString();
  await putOrder(current);

  let deliveredCodes: string[] = [];
  if (current.fulfilment?.status !== 'delivered') {
    const products = await Promise.all(current.items.map((i) => getProduct(i.productId)));
    const valid = products.filter(Boolean) as any[];
    const { codes } = await generateAndFulfil(current, valid);
    deliveredCodes = codes;
    current.fulfilment = {
      ...current.fulfilment,
      status: 'delivered',
      deliveredAt: new Date().toISOString(),
      itemCount: codes.length,
    };
    current.status = 'delivered';
    current.receiptNumber = current.receiptNumber || makeReference('RCP');
  } else {
    const records = await getFulfilments(current.id);
    deliveredCodes = records.flatMap((r) =>
      ((r.payload?.pins as { code?: string }[] | undefined) || [])
        .map((p) => p.code || '')
        .filter(Boolean),
    );
  }

  if (current.delivery?.mode === 'school_stock') {
    try {
      const { deliverSchoolStock } = await import('../marketplace/payment.js');
      await deliverSchoolStock(current, deliveredCodes);
      current.delivery.status = 'delivered';
      current.delivery.deliveredAt = new Date().toISOString();
    } catch (err: any) {
      current.delivery.status = 'failed';
      current.delivery.error = err.message;
    }
  }

  current.updatedAt = new Date().toISOString();
  await putOrder(current);

  import('../services/whatsapp.js').then(({ sendMarketplaceOrderAlert }) =>
    sendMarketplaceOrderAlert({
      reference: current.reference,
      customer: current.customer.name,
      email: current.customer.email,
      total: current.total,
      schoolName: current.schoolName,
      pinCount: current.quantity,
    }),
  ).catch(() => {});

  return current;
  });
}

router.post('/payment/verify', async (req: Request, res: Response) => {
  try {
    const { reference } = req.body;
    if (!reference) return res.status(400).json({ error: 'Reference required' });
    const order = await getOrderByPaymentReference(reference);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    if (order.payment.status !== 'success') {
      const updated = await confirmPayment(reference);
      if (!updated || updated.payment.status !== 'success') {
        return res.status(402).json({ error: 'Payment not confirmed', status: updated?.payment.status });
      }
    }
    const current = await getOrder(order.id);
    res.json({
      reference: current?.reference,
      status: current?.status,
      paymentStatus: current?.payment.status,
      receiptNumber: current?.receiptNumber,
      paidAt: current?.payment.paidAt,
    });
  } catch {
    res.status(500).json({ error: 'Verification failed' });
  }
});

router.get('/orders/:ref', async (req: Request, res: Response) => {
  try {
    const order = await getOrder(req.params.ref);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    const email = (req.query.email as string || '').toLowerCase();
    const auth = req.headers.authorization?.replace('Bearer ', '');
    const payload = auth ? verifyCustomerToken(auth) : null;
    const authorized = (email && email === order.customer.email) ||
      (payload && (payload.email === order.customer.email || payload.admin));
    if (!authorized) return res.status(403).json({ error: 'Unauthorized' });

    const fulfilments = await getFulfilments(order.id);
    const pins: any[] = [];
    if (order.payment.status === 'success') {
      const allocated = await getPins({ orderId: order.id }, order.quantity + 10);
      for (const pin of allocated) {
        pins.push({
          code: pin.codeCipher ? decryptPin(pin.codeCipher) : null,
          last4: pin.codeLast4,
          session: pin.session,
          status: pin.status,
          usageLimit: pin.usageLimit,
          usedCount: pin.usedCount,
          expiresAt: pin.expiresAt,
        });
      }
    }
    res.json({
      order: {
        reference: order.reference,
        status: order.status,
        paymentStatus: order.payment.status,
        total: order.total,
        currency: order.currency,
        createdAt: order.createdAt,
        paidAt: order.payment.paidAt,
        receiptNumber: order.receiptNumber,
        schoolName: order.schoolName,
        returnUrl: order.returnUrl,
        items: order.items,
        fulfilmentStatus: order.fulfilment?.status,
      },
      pins,
      fulfilments: fulfilments.map((f) => ({ status: f.status, type: f.type, attempts: f.attempts })),
    });
  } catch {
    res.status(500).json({ error: 'Failed to load order' });
  }
});

router.post('/customer/request-access', async (req: Request, res: Response) => {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Email required' });
  const customer = await getCustomer(email.toLowerCase());
  if (!customer) return res.json({ sent: true });
  const token = generateMarketplaceToken({ email: customer.email, purpose: 'order-access' }, '30m');
  res.json({ sent: true, devToken: process.env.NODE_ENV === 'development' ? token : undefined });
});

router.get('/customer/orders', async (req: Request, res: Response) => {
  const auth = req.headers.authorization?.replace('Bearer ', '');
  const payload = auth ? verifyCustomerToken(auth) : null;
  const emailHeader = (req.headers['x-customer-email'] as string || '').toLowerCase();
  const email = payload?.email || emailHeader;
  if (!email || (payload && payload.purpose && payload.purpose !== 'order-access')) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  const orders = await getOrders({ 'customer.email': email });
  res.json({ orders: orders.map((o) => ({
    reference: o.reference,
    status: o.status,
    paymentStatus: o.payment.status,
    total: o.total,
    createdAt: o.createdAt,
    itemCount: o.quantity,
  })) });
});

router.post('/customer/verify-access', async (req: Request, res: Response) => {
  const { token } = req.body;
  const payload = verifyCustomerToken(token || '');
  if (!payload || payload.purpose !== 'order-access' || !payload.email) {
    return res.status(401).json({ error: 'Invalid or expired access link' });
  }
  res.json({ token: generateMarketplaceToken({ email: payload.email }, '12h'), email: payload.email });
});

router.get('/orders/:ref/receipt', async (req: Request, res: Response) => {
  const order = await getOrder(req.params.ref);
  const auth = req.headers.authorization?.replace('Bearer ', '');
  const payload = auth ? verifyCustomerToken(auth) : null;
  if (!order || order.payment.status !== 'success') return res.status(404).json({ error: 'Receipt unavailable' });
  if (!payload || (payload.email !== order.customer.email && !payload.admin)) {
    return res.status(403).json({ error: 'Unauthorized' });
  }
  res.json({
    receiptNumber: order.receiptNumber,
    orderReference: order.reference,
    date: order.payment.paidAt,
    customer: order.customer,
    items: order.items,
    total: order.total,
    paymentReference: order.payment.reference,
    status: 'PAID',
  });
});

router.post('/retry/:ref', async (req: Request, res: Response) => {
  const order = await getOrder(req.params.ref);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  try {
    await retryOrderFulfilment(order.id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/school/catalogue', authenticateSchool, async (_req: SchoolAuthRequest, res: Response) => {
  try {
    const products = await getProducts({ available: true });
    res.json({
      availablePins: null,
      products: products
        .filter((p) => p.type === 'DIGITAL_PIN' && p.schoolOnly)
        .map((p) => ({
          id: p.id, slug: p.slug, name: p.name, description: p.description,
          shortDescription: p.shortDescription, price: p.price, currency: p.currency,
          minQty: p.minQty, maxQty: p.maxQty, bulkPricing: p.bulkPricing || [],
          usageLimit: p.usageLimit, availableQty: p.maxQty, session: p.session,
        })),
    });
  } catch {
    res.status(500).json({ error: 'Failed to load PIN catalogue' });
  }
});

router.post('/school/orders', authenticateSchool, async (req: SchoolAuthRequest, res: Response) => {
  try {
    const { productId, quantity, customer, returnUrl } = req.body;
    if (!productId || !customer?.name || !customer?.email) {
      return res.status(400).json({ error: 'Product, name and email are required' });
    }
    if (returnUrl && !/^https?:\/\//i.test(String(returnUrl))) {
      return res.status(400).json({ error: 'returnUrl must be an absolute URL' });
    }
    const product = await getProduct(productId);
    if (!product || !product.available || !product.schoolOnly) {
      return res.status(404).json({ error: 'PIN product not found' });
    }
    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < product.minQty || qty > product.maxQty) {
      return res.status(400).json({ error: `Quantity must be between ${product.minQty} and ${product.maxQty}` });
    }
    if (!isPinEncryptionConfigured()) {
      return res.status(503).json({ error: 'PIN generation is not configured on Gtech Global' });
    }

    const school = await getSchoolIntegration(req.school!.id);
    const order = buildOrder(
      customer,
      [{ product, quantity: qty }],
      { id: req.school!.id, name: req.school!.name, returnUrl },
      null,
    );
    order.delivery = {
      mode: 'school_stock',
      webhookUrl: school?.deliveryWebhookUrl || process.env.SCHOOL_PIN_DELIVERY_WEBHOOK || '',
      secret: school?.deliverySecret || process.env.PIN_DELIVERY_SECRET || '',
      status: 'pending',
    };
    await putOrder(order);

    const checkoutUrl = `${marketplaceBase(req)}/school-management/pin-order?reference=${encodeURIComponent(order.reference)}`;
    res.status(201).json({
      order: {
        reference: order.reference,
        paymentReference: order.payment.reference,
        total: order.total,
        quantity: order.quantity,
        checkoutUrl,
        status: order.status,
      },
    });
  } catch (err: any) {
    res.status(500).json({
      error: err.message === 'PAYSTACK_NOT_CONFIGURED' ? 'Payment gateway unavailable' : 'Failed to create PIN order',
    });
  }
});

const presentSchoolCheckout = (order: any) => ({
  reference: order.reference,
  paymentReference: order.payment.reference,
  seller: 'Gtech Global',
  productName: order.items[0]?.name || '',
  quantity: order.quantity,
  unitPrice: order.unitPrice,
  total: order.total,
  currency: order.currency || 'NGN',
  customerName: order.customer.name,
  customerEmail: order.customer.email,
  paymentStatus: order.payment.status,
  paidAt: order.payment.paidAt || order.fulfilment?.deliveredAt || null,
  createdAt: order.createdAt,
  returnUrl: order.returnUrl || null,
  returnSignature: order.delivery?.secret ? orderReturnSignature(order.delivery.secret, order.reference) : '',
  status: order.status,
});

router.get('/school/checkout/:ref', async (req: Request, res: Response) => {
  try {
    const order = await getOrder(req.params.ref) || await getOrderByPaymentReference(req.params.ref);
    if (!order || order.delivery?.mode !== 'school_stock') {
      return res.status(404).json({ error: 'Order not found' });
    }
    res.json({ order: presentSchoolCheckout(order) });
  } catch {
    res.status(500).json({ error: 'Failed to load order' });
  }
});

router.get('/school/checkout/:ref/receipt', async (req: Request, res: Response) => {
  try {
    const found = await getOrder(req.params.ref) || await getOrderByPaymentReference(req.params.ref);
    if (!found || found.delivery?.mode !== 'school_stock') {
      return res.status(404).json({ error: 'Order not found' });
    }
    // Never issue a receipt for an unverified/unpaid transaction.
    const order = (found.payment.status === 'success' && found.fulfilment?.status === 'delivered')
      ? found
      : await confirmPayment(found.payment.reference || found.reference);
    if (!order || order.payment.status !== 'success' || order.fulfilment?.status !== 'delivered') {
      return res.status(402).json({ error: 'Receipt unavailable. Payment has not been confirmed.', status: order?.payment?.status || 'pending' });
    }
    const o = presentSchoolCheckout(order);
    const amount = (o.total || 0).toLocaleString('en-NG');
    const paid = o.paidAt ? new Date(o.paidAt).toLocaleString('en-GB') : 'Pending';
    const created = o.createdAt ? new Date(o.createdAt).toLocaleString('en-GB') : '';
    const esc = (v: any) => String(v ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    const html = `<!doctype html><html><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Gtech PIN Purchase Receipt ${esc(o.reference)}</title>
<style>
  body{font-family:Arial,sans-serif;background:#f6f8fb;color:#122033;margin:0;padding:24px}
  .card{max-width:760px;margin:0 auto;background:#fff;border:1px solid #dbe3ee;border-radius:16px;overflow:hidden}
  .head{padding:24px 28px;background:#0b2f4a;color:#fff;display:flex;justify-content:space-between;gap:16px;align-items:flex-start}
  .head h1{margin:0;font-size:22px}.head p{margin:6px 0 0;opacity:.85}
  .badge{background:#dcfce7;color:#166534;padding:8px 12px;border-radius:999px;font-weight:700;font-size:12px;white-space:nowrap}
  .badge.pending{background:#fef3c7;color:#92400e}
  .body{padding:28px}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:14px 24px;margin:18px 0}
  .label{font-size:12px;color:#64748b;text-transform:uppercase;letter-spacing:.04em}
  .value{margin-top:4px;font-weight:600}
  table{width:100%;border-collapse:collapse;margin-top:18px}
  th,td{padding:12px 10px;border-bottom:1px solid #e6ebf2;text-align:left}
  th{font-size:12px;color:#64748b;text-transform:uppercase;letter-spacing:.04em}
  .total td{font-size:18px;font-weight:800;border-bottom:none;padding-top:16px}
  .foot{margin-top:24px;padding-top:16px;border-top:1px solid #e6ebf2;color:#64748b;font-size:12px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}
  .actions{margin-top:20px}
  button,.btn{display:inline-block;background:#0b2f4a;color:#fff;border:none;padding:10px 16px;border-radius:10px;font-weight:700;cursor:pointer;text-decoration:none}
  @media print{body{background:#fff;padding:0}.card{border:none}.actions{display:none}}
  @media (max-width:640px){.grid{grid-template-columns:1fr}.head{flex-direction:column}}
</style></head><body>
  <div class="card">
    <div class="head">
      <div><h1>Gtech Global</h1><p>Result PIN Purchase Receipt</p></div>
      <div class="badge ${o.paymentStatus==='success'?'':'pending'}">${o.paymentStatus==='success'?'PAYMENT CONFIRMED':'PAYMENT PENDING'}</div>
    </div>
    <div class="body">
      <div class="grid">
        <div><div class="label">Receipt / Order reference</div><div class="value">${esc(o.reference)}</div></div>
        <div><div class="label">Payment reference</div><div class="value">${esc(o.paymentReference)}</div></div>
        <div><div class="label">School / Customer</div><div class="value">${esc(o.customerName)}</div></div>
        <div><div class="label">Email</div><div class="value">${esc(o.customerEmail || 'N/A')}</div></div>
        <div><div class="label">Date created</div><div class="value">${esc(created)}</div></div>
        <div><div class="label">Date paid</div><div class="value">${esc(paid)}</div></div>
      </div>
      <table>
        <thead><tr><th>Item</th><th>Qty</th><th>Unit price</th><th>Amount</th></tr></thead>
        <tbody>
          <tr><td>${esc(o.productName || 'Result Checking PIN')}</td><td>${o.quantity}</td><td>${esc(o.currency)} ${(o.unitPrice||0).toLocaleString('en-NG')}</td><td>${esc(o.currency)} ${amount}</td></tr>
          <tr class="total"><td colspan="3">Total paid</td><td>${esc(o.currency)} ${amount}</td></tr>
        </tbody>
      </table>
      <div class="actions"><button onclick="window.print()">Download / Print receipt</button></div>
      <div class="foot"><span>Gtech Global • School PIN checkout</span><span>This receipt confirms the payment record for this order.</span></div>
    </div>
  </div>
</body></html>`;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  } catch {
    res.status(500).json({ error: 'Failed to generate receipt' });
  }
});

router.post('/school/checkout/:ref/pay', async (req: Request, res: Response) => {
  try {
    const order = await getOrder(req.params.ref) || await getOrderByPaymentReference(req.params.ref);
    if (!order || order.delivery?.mode !== 'school_stock') {
      return res.status(404).json({ error: 'Order not found' });
    }
    if (order.payment.status === 'success') {
      return res.json({ authorizationUrl: `${marketplaceBase(req)}/school-management/pin-order/callback?reference=${encodeURIComponent(order.payment.reference)}` });
    }
    const callbackUrl = `${marketplaceBase(req)}/school-management/pin-order/callback?reference=${encodeURIComponent(order.payment.reference)}`;
    const init = await initializePaystack(order, order.customer.email, callbackUrl);
    order.payment.accessCode = init.access_code;
    order.payment.authorizationUrl = init.authorization_url;
    order.status = 'awaiting_payment';
    await putOrder(order);
    res.json({
      authorizationUrl: init.authorization_url,
      reference: order.reference,
      paymentReference: order.payment.reference,
    });
  } catch (err: any) {
    res.status(500).json({
      error: err.message === 'PAYSTACK_NOT_CONFIGURED' ? 'Payment gateway unavailable' : 'Failed to start payment',
    });
  }
});

router.get('/school/health', authenticateSchool, (_req: SchoolAuthRequest, res: Response) => {
  res.json({ status: 'ok', db: isDbConnected(), timestamp: new Date().toISOString() });
});

router.post('/school/launch-token', authenticateSchool, async (req: SchoolAuthRequest, res: Response) => {
  try {
    const school = await getSchoolIntegration(req.school!.id);
    if (!school || !school.active || school.revokedAt) return res.status(401).json({ error: 'School integration inactive' });
    const { adminUserId, adminName, returnUrl } = req.body;
    const token = generateApiKey('launch').replace('launch_', '');
    const { hashToken, makeId } = await import('../marketplace/types.js');
    await (await import('../marketplace/store.js')).putLaunchToken({
      id: makeId(),
      tokenHash: hashToken(token),
      schoolId: school.id,
      schoolName: school.name,
      adminUserId,
      adminName,
      returnUrl,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      createdAt: new Date().toISOString(),
    });
    const base = process.env.MARKETPLACE_PUBLIC_URL || '';
    res.json({ token, url: `${base}/marketplace?token=${token}`, expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString() });
  } catch {
    res.status(500).json({ error: 'Failed to create launch token' });
  }
});

router.get('/school/order/:ref', authenticateSchool, async (req: SchoolAuthRequest, res: Response) => {
  let order = await getOrder(req.params.ref);
  if (!order || order.schoolId !== req.school!.id) return res.status(404).json({ error: 'Order not found' });

  // Self-heal: confirm payment if gateway paid but webhook was missed.
  if (order.payment.status !== 'success' && order.payment?.reference) {
    try {
      const confirmed = await confirmPayment(order.payment.reference);
      if (confirmed?.id === order.id) order = confirmed;
      else {
        const refreshed = await getOrder(req.params.ref);
        if (refreshed) order = refreshed;
      }
    } catch {
      // keep current order state
    }
  }

  let records = await getFulfilments(order.id);
  let codes = records.flatMap((r) =>
    ((r.payload?.pins as { code?: string }[] | undefined) || [])
      .map((p) => p.code || '')
      .filter(Boolean),
  );

  // Self-heal: paid school order missing delivered PIN codes (webhook/fulfilment gap).
  if (order.payment.status === 'success' && codes.length < (order.quantity || 0)) {
    try {
      const products = await Promise.all(order.items.map((i) => getProduct(i.productId)));
      const valid = products.filter(Boolean) as any[];
      const generated = await generateAndFulfil(order, valid);
      codes = generated.codes;
      records = generated.fulfilment;
      if (order.delivery) {
        try {
          const { deliverSchoolStock } = await import('../marketplace/payment.js');
          await deliverSchoolStock(order, codes);
          order.delivery.status = 'delivered';
          order.delivery.deliveredAt = new Date().toISOString();
          order.delivery.error = undefined;
        } catch (err: any) {
          order.delivery.status = 'failed';
          order.delivery.error = err?.message || 'Delivery failed';
        }
      }
      order.fulfilment = { ...(order.fulfilment || { status: 'pending' }), status: 'delivered', deliveredAt: new Date().toISOString(), itemCount: codes.length };
      order.status = 'delivered';
      order.updatedAt = new Date().toISOString();
      await putOrder(order);
    } catch {
      // Return whatever exists; caller can retry.
    }
  }

  res.json({
    order: {
        reference: order.reference,
        schoolId: order.schoolId,
        status: order.status,
        paymentStatus: order.payment.status,
        total: order.total,
        quantity: order.quantity,
      productName: order.items[0]?.name || '',
      delivery: order.delivery || null,
      createdAt: order.createdAt,
    },
    codes,
  });
});

router.get('/school/orders', authenticateSchool, async (req: SchoolAuthRequest, res: Response) => {
  const orders = await (await import('../marketplace/store.js')).getOrders({ schoolId: req.school!.id });
  res.json({ orders: orders.map((o) => ({ reference: o.reference, status: o.status, paymentStatus: o.payment.status, total: o.total, createdAt: o.createdAt })) });
});

router.post('/verify-pin', rateLimit(20, 15 * 60 * 1000, 'pin-verify'), async (req: Request, res: Response) => {
  const { pin, session, schoolId } = req.body;
  if (!pin || !session || !schoolId) return res.status(400).json({ error: 'pin, session and schoolId required' });
  const apiKey = req.headers['x-school-api-key'];
  if (!apiKey || typeof apiKey !== 'string') return res.status(401).json({ error: 'School API key required' });
  const school = await getSchoolByApiKeyHash(hashApiKey(apiKey));
  if (!school || school.id !== schoolId) return res.status(403).json({ error: 'School not authorized' });
  const { hashPin, normalizePin } = await import('../marketplace/types.js');
  const { getPinByCodeHash, consumePinAtomic, putRedemption, putSchoolIntegration } = await import('../marketplace/store.js');
  const record = await getPinByCodeHash(hashPin(pin));
  if (!record) {
    await putRedemption({ id: makeId(), pinId: 'unknown', schoolId, session, success: false, reason: 'INVALID_PIN', createdAt: new Date().toISOString() });
    return res.status(401).json({ error: 'Invalid PIN' });
  }
  if (record.status !== 'sold' && record.status !== 'available') {
    return res.status(401).json({ error: 'PIN is not active' });
  }
  if (record.expiresAt && new Date(record.expiresAt).getTime() < Date.now()) {
    return res.status(401).json({ error: 'PIN expired' });
  }
  const result = await consumePinAtomic(record.id, session, record.usageLimit);
  await putRedemption({
    id: makeId(), pinId: record.id, schoolId, regNo: req.body.regNo, studentRef: req.body.studentRef,
    session, term: req.body.term, success: result.ok, reason: result.reason, createdAt: new Date().toISOString(),
  });
  if (!result.ok) return res.status(result.reason === 'USAGE_LIMIT' ? 429 : 401).json({ error: result.reason });
  res.json({ valid: true, usageLimit: record.usageLimit, remaining: result.remaining, session });
});

router.post('/school/sync-orders', authenticateSchool, async (req: SchoolAuthRequest, res: Response) => {
  const { references } = req.body as { references?: string[] };
  if (!Array.isArray(references)) return res.status(400).json({ error: 'references array required' });
  const results = [];
  for (const ref of references) {
    const order = await getOrder(ref);
    if (!order || order.schoolId !== req.school!.id) {
      results.push({ reference: ref, error: 'not found' });
      continue;
    }
    results.push({
      reference: ref,
      status: order.status,
      paymentStatus: order.payment.status,
      quantity: order.quantity,
      deliveredAt: order.fulfilment?.deliveredAt,
    });
  }
  res.json({ results });
});

router.post('/school/notification', authenticateSchool, async (req: SchoolAuthRequest, res: Response) => {
  const { reference, status } = req.body;
  const order = await getOrder(reference);
  if (!order || order.schoolId !== req.school!.id) return res.status(404).json({ error: 'Order not found' });
  order.updatedAt = new Date().toISOString();
  await putOrder(order);
  res.json({ received: true, status });
});

export default router;
