import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Copy, Download, Eye, EyeOff, FileText, KeyRound, LogOut, Plus, RefreshCw, School, Settings, ShieldCheck, Ticket, Wifi } from 'lucide-react';
import { apiUrl } from '../../lib/api';
import { adminApi, ADMIN_TOKEN_KEY, dateLabel, money, schoolsApi, stageLabel } from '../../lib/schools';
import { normalizeSchoolLogos } from '../../lib/schoolLogos';
import { normalizeSchoolArms } from '../../lib/schoolArms';
import SchoolLogos from '../../components/SchoolLogos';

type Tab = 'schools' | 'agreements' | 'pins' | 'settings';
const TABS: { id: Tab; label: string; icon: any }[] = [
  { id: 'schools', label: 'Schools', icon: School },
  { id: 'agreements', label: 'TOS / Agreements', icon: FileText },
  { id: 'pins', label: 'PINs', icon: KeyRound },
  { id: 'settings', label: 'Settings', icon: Settings },
];

function Login({ onLogin }: { onLogin: (token: string) => void }) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      const res = await fetch('/api/admin/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Login failed');
      onLogin(data.token);
    } catch (err: any) { setError(err.message); } finally { setLoading(false); }
  }
  return (
    <div className="min-h-screen bg-ink flex items-center justify-center p-6">
      <form onSubmit={submit} className="card p-6 w-full max-w-sm space-y-4">
        <div className="text-center">
          <div className="w-12 h-12 rounded-xl bg-violet-500/10 flex items-center justify-center mx-auto mb-3"><ShieldCheck className="w-6 h-6 text-violet-400" /></div>
          <h1 className="text-xl font-bold">School Management Admin</h1>
          <p className="text-xs text-muted mt-1">Gtech Global</p>
        </div>
        <input required placeholder="Username" className="w-full px-4 py-3 rounded-lg bg-surface border border-white/[0.08] text-sm" value={username} onChange={(e) => setUsername(e.target.value)} />
        <input required type="password" placeholder="Password" className="w-full px-4 py-3 rounded-lg bg-surface border border-white/[0.08] text-sm" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className="text-xs text-red-400">{error}</p>}
        <button disabled={loading} className="btn btn-primary w-full">{loading ? 'Signing in...' : 'Sign in'}</button>
      </form>
    </div>
  );
}

const card = 'rounded-2xl border border-white/[0.08] bg-[#111115]';
const input = 'w-full px-3 py-2.5 rounded-lg bg-surface border border-white/[0.08] text-sm text-white outline-none focus:border-violet-500/40';
const btn = 'px-3 py-2 rounded-lg text-xs font-medium transition-colors disabled:opacity-50';
const scriptFont = "'Great Vibes', 'Edwardian Script ITC', 'Palace Script MT', 'Brush Script MT', cursive";

function sanitizeOnboardingData(data: any): Record<string, unknown> {
  const source = data && typeof data === 'object' ? data : {};
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(source)) {
    const normalizedKey = key.toLowerCase();
    if (['logo', 'logos', 'schoollogo', 'logo_url', 'logourl'].includes(normalizedKey)) continue;
    if (typeof value === 'string' && value.startsWith('data:image/')) continue;
    if (value === '' || value === null || value === undefined || (Array.isArray(value) && value.length === 0)) continue;
    if (normalizedKey === 'schoolarms' && Array.isArray(value)) {
      const arms = value
        .map((arm: any) => ({ id: arm?.id || '', name: arm?.name || '', level: arm?.level || '' }))
        .filter((arm: any) => arm.name || arm.level);
      if (arms.length) out[key] = arms;
      continue;
    }
    out[key] = value;
  }
  return out;
}

function agreementSignatures(agreement: any) {
  const existing = Array.isArray(agreement?.acceptance?.signatures) ? agreement.acceptance.signatures : [];
  if (existing.length) return existing;
  if (!agreement?.acceptance) return [];
  const adminName = agreement.acceptance.legalName || 'School Administrator';
  const schoolName = agreement.acceptance.schoolName || agreement.schoolName || 'The School';
  return [
    { role: 'administrator', name: adminName, title: agreement.acceptance.position || 'Administrator', organisation: schoolName, signature: adminName, signedAt: agreement.acceptance.at || '' },
    { role: 'gtech', name: 'Gtech Global', title: 'Gtech Global', organisation: 'Gtech Global', signature: 'Gtech Global', signedAt: agreement.acceptance.at || '' },
  ];
}

export default function SchoolManagementAdmin({ embedded = false }: { embedded?: boolean }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(ADMIN_TOKEN_KEY));
  const [tab, setTab] = useState<Tab>('schools');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [groups, setGroups] = useState<any[]>([]);
  const [clients, setClients] = useState<any[]>([]);
  const [agreements, setAgreements] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [pins, setPins] = useState<any[]>([]);
  const [batches, setBatches] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [agreementDraft, setAgreementDraft] = useState({ content: '', additionalTerms: '' });
  const [batchForm, setBatchForm] = useState({ name: '', count: '100', session: '', usageLimit: '4', validityDays: '' });
  const [settingsDraft, setSettingsDraft] = useState<any>({});
  const [revealedKey, setRevealedKey] = useState<{ clientId: string; value: string; deliverySecret?: string } | null>(null);
  const [integrations, setIntegrations] = useState<any[]>([]);
  const [keyPrompt, setKeyPrompt] = useState<{ clientId: string; integrationId: string; action: 'reveal' | 'rotate' } | null>(null);
  const [keyPassword, setKeyPassword] = useState('');
  const [visibleKeys, setVisibleKeys] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState<{msg:string; x:number; y:number} | null>(null);
  const [newVersionDraft, setNewVersionDraft] = useState<{ open: boolean; content: string; additionalTerms: string }>({ open: false, content: '', additionalTerms: '' });

  const selected = useMemo(() => groups.find((g) => String(g?.client?.id || '') === selectedId) || groups[0] || null, [groups, selectedId]);
  const selectedClient = useMemo(() => clients.find((c) => c.id === selected?.client?.id) || selected?.client || null, [clients, selected]);
  const selectedLogos = useMemo(
    () => normalizeSchoolLogos(selectedClient?.logos, selectedClient?.logo, selected?.client?.logos, selected?.client?.logo),
    [selectedClient, selected],
  );
  const selectedArms = useMemo(
    () => normalizeSchoolArms(selectedClient?.schoolArms || selected?.client?.schoolArms),
    [selectedClient, selected],
  );
  const selectedAgreements = useMemo(() => {
    const id = selected?.client?.id;
    const list = agreements.filter((a) => a.clientId === id || a.applicationId === selected?.client?.applicationId);
    return list.sort((a, b) => Number(b.version || 0) - Number(a.version || 0) || String(b.createdAt).localeCompare(String(a.createdAt)));
  }, [agreements, selected]);

  async function mp(path: string, options: RequestInit = {}) {
    const res = await fetch(apiUrl(`/api/admin/marketplace${path}`), { ...options, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(options.headers as Record<string, string> || {}) } });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Marketplace request failed');
    return data;
  }

  async function load(silent = false) {
    if (!token) return;
    if (!silent) setLoading(true);
    setError('');
    try {
      const [g, c, a, s, p, b, i] = await Promise.allSettled([
        schoolsApi.getAdminSchools(),
        adminApi.clients(),
        adminApi.agreements(),
        adminApi.settings(),
        mp('/pins?limit=100'),
        mp('/pin-batches'),
        mp('/schools'),
      ]);
      if ([g, c, a, s].some((r) => r.status === 'rejected' && String((r as any).reason?.message || '').toLowerCase().includes('auth'))) {
        localStorage.removeItem(ADMIN_TOKEN_KEY); setToken(null); return;
      }
      const nextGroups = g.status === 'fulfilled' ? (g.value.groups || []) : [];
      setGroups(nextGroups);
      setClients(c.status === 'fulfilled' ? (c.value.clients || []) : []);
      setAgreements(a.status === 'fulfilled' ? (a.value.agreements || []) : []);
      const st = s.status === 'fulfilled' ? s.value.settings : null;
      setSettings(st);
      setSettingsDraft((prev: any) => Object.keys(prev).length ? prev : {
        contactEmail: st?.contact?.email || '',
        contactWhatsapp: st?.contact?.whatsapp || '',
        terms: st?.terms || '',
        agreementTemplate: st?.agreementTemplate || '',
      });
      setPins(p.status === 'fulfilled' ? (p.value.pins || []) : []);
      setBatches(b.status === 'fulfilled' ? (b.value.batches || []) : []);
      setIntegrations(i.status === 'fulfilled' ? ((i.value as any).schools || []) : []);
      if (!selectedId && nextGroups[0]?.client?.id) setSelectedId(String(nextGroups[0].client.id));
    } catch (err: any) { setError(err.message); } finally { setLoading(false); }
  }

  useEffect(() => { load(); }, [token]);
  useEffect(() => {
    const current = selectedAgreements[0];
    setAgreementDraft({ content: String(current?.content || ''), additionalTerms: String(current?.additionalTerms || '') });
  }, [selected?.client?.id, selectedAgreements[0]?.id]);

  function onLogin(t: string) { localStorage.setItem(ADMIN_TOKEN_KEY, t); setToken(t); }
  function flash(msg: string, kind: 'ok'|'err'='ok', ms=2600) {
    const x = Math.max(window.innerWidth / 2 - 110, 20);
    setToast({ msg: (kind==='err' ? 'Error: ' : '') + msg, x, y: 18 });
    window.setTimeout(() => setToast((t) => (t?.msg === ((kind==='err' ? 'Error: ' : '') + msg) ? null : t)), ms);
  }
  function logout() { localStorage.removeItem(ADMIN_TOKEN_KEY); setToken(null); }
  async function copy(text: string, label: string, ev?: React.MouseEvent) {
    try {
      await navigator.clipboard.writeText(text);
      const x = ev ? Math.min(ev.clientX, window.innerWidth - 220) : window.innerWidth / 2;
      const y = ev ? Math.max(ev.clientY - 44, 10) : 20;
      setToast({ msg: `${label} copied`, x, y });
      window.setTimeout(() => setToast((t) => (t?.msg === `${label} copied` ? null : t)), 1600);
    } catch { setError('Could not copy.'); }
  }
  async function run(key: string, fn: () => Promise<any>, ok: string) {
    setBusy(key); setError(''); setNotice('');
    try { const r = await fn(); setNotice(ok); await load(true); return r; }
    catch (err: any) { setError(err.message); return null; }
    finally { setBusy(''); }
  }

  const selectedIntegration = useMemo(() => {
    const id = selectedClient?.marketplaceIntegrationId;
    return integrations.find((x: any) => x.id === id) || null;
  }, [integrations, selectedClient?.marketplaceIntegrationId]);

  async function connectSchool(clientId: string) {
    const r = await run(`connect-${clientId}`, () => adminApi.connectMarketplace(clientId), 'School connected. API key generated (hidden).');
    if (r?.apiKey) { setRevealedKey({ clientId, value: r.apiKey, deliverySecret: r.deliverySecret || '' }); setVisibleKeys((p) => ({ ...p, [clientId]: false })); }
  }
  function requestRevealKey(clientId: string, integrationId: string) {
    setError(''); setKeyPassword(''); setKeyPrompt({ clientId, integrationId, action: 'reveal' });
  }
  function requestRotateKey(clientId: string, integrationId: string) {
    setError(''); setKeyPassword(''); setKeyPrompt({ clientId, integrationId, action: 'rotate' });
  }
  async function confirmKeyPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!keyPrompt) return;
    setBusy('key-action'); setError('');
    try {
      const res = await fetch('/api/admin/verify-password', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ password: keyPassword }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Password verification failed');
      if (keyPrompt.action === 'reveal') {
        const r = await mp(`/schools/${encodeURIComponent(keyPrompt.integrationId)}/reveal`, { method: 'POST', body: JSON.stringify({ password: keyPassword }) });
        if (!r?.apiKey) throw new Error(r?.error || 'No stored API key found. Rotate key to generate one.');
        setRevealedKey({ clientId: keyPrompt.clientId, value: r.apiKey });
        setVisibleKeys((p) => ({ ...p, [keyPrompt.clientId]: true }));
      } else {
        const r = await mp(`/schools/${encodeURIComponent(keyPrompt.integrationId)}/rotate`, { method: 'POST' });
        if (!r?.apiKey) throw new Error(r?.error || 'Could not rotate key');
        setRevealedKey({ clientId: keyPrompt.clientId, value: r.apiKey });
        setVisibleKeys((p) => ({ ...p, [keyPrompt.clientId]: true }));
        await load(true);
      }
      setKeyPrompt(null); setKeyPassword('');
    } catch (err: any) { setError(err.message); } finally { setBusy(''); }
  }
  function downloadAgreementPdf(agreement: any, schoolName?: string) {
    if (!agreement) return;
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) { setError('Popup blocked. Allow popups to download PDF.'); return; }
    const esc = (value: any) => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const content = esc(agreement.content || '');
    const extra = esc(agreement.additionalTerms || '');
    const signatures = agreementSignatures(agreement);
    const signedAt = agreement.acceptance?.at ? new Date(agreement.acceptance.at).toLocaleString() : '';
    const signatureHtml = signatures.length ? `<div style="margin-top:30px;padding-top:18px;border-top:1px solid #ddd">
      <div style="font-size:12px;font-weight:700;color:#333;margin-bottom:4px">Signed document</div>
      ${signedAt ? `<div style="font-size:11px;color:#666;margin-bottom:18px">Signed on ${esc(signedAt)}${agreement.acceptance?.termsVersion ? ` · Terms ${esc(agreement.acceptance.termsVersion)}` : ''}</div>` : ''}
      <div style="display:flex;gap:40px">
        ${signatures.map((sig: any) => `<div style="flex:1"><div style="font-family:${esc(scriptFont)};font-size:24px;color:#12213c;line-height:1.2">${esc(sig.signature || sig.name)}</div><div style="height:1px;background:#999;margin:6px 0"></div><div style="font-size:12px;font-weight:700">${esc(sig.name)}</div><div style="font-size:11px;color:#666">${esc([sig.title, sig.organisation].filter(Boolean).join(' · '))}</div></div>`).join('')}
      </div>
    </div>` : '';
    win.document.write(`<!doctype html><html><head><title>${esc(schoolName || 'School')} - Agreement</title>
      <link rel="preconnect" href="https://fonts.googleapis.com">
      <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
      <link href="https://fonts.googleapis.com/css2?family=Great+Vibes&display=swap" rel="stylesheet">
      <style>body{font-family:Arial,Helvetica,sans-serif;color:#1a1a1a;padding:40px;line-height:1.7;max-width:900px;margin:0 auto}
      h1{font-size:22px;margin:0 0 6px} .meta{color:#666;font-size:12px;margin-bottom:24px}
      pre{white-space:pre-wrap;font-family:inherit;font-size:13px;line-height:1.8;margin:0}
      .extra{margin-top:24px;padding-top:16px;border-top:1px solid #ddd}.label{font-size:12px;font-weight:700;color:#555;margin-bottom:6px}
      @media print{body{padding:20px}}</style></head><body>
      <div style="font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#666;margin-bottom:8px">Gtech Global School Management</div>
      <h1>School Website and Management System Service Terms</h1>
      <div class="meta">${esc(schoolName || '')} · ${esc(agreement.reference || '')} · v${esc(agreement.version || '')} · ${esc(new Date().toLocaleString())}</div>
      <pre>${content}</pre>
      ${extra ? `<div class="extra"><div class="label">Additional terms</div><pre>${extra}</pre></div>` : ''}
      ${signatureHtml}
      <script>window.addEventListener('load', function () { var print = function () { window.print(); }; if (document.fonts && document.fonts.ready) { document.fonts.ready.then(print).catch(print); } else { print(); } });</script>
      </body></html>`);
    win.document.close();
  }
  async function publishNewAgreementVersion() {
    const appId = selected?.client?.applicationId;
    if (!appId) { setError('This school has no application record to attach a new agreement version.'); return; }
    if (!newVersionDraft.content.trim()) { setError('Agreement content is required.'); return; }
    if (!window.confirm('Publish this as a new agreement version for this school?')) return;
    const r = await run('new-agreement', () => adminApi.createAgreement({ applicationId: appId, content: newVersionDraft.content, additionalTerms: newVersionDraft.additionalTerms, projectDescription: `Service terms for ${selected?.client?.schoolName || 'school'}` }), 'New agreement version published.');
    if (r) setNewVersionDraft({ open: false, content: '', additionalTerms: '' });
  }
  async function saveAgreement() {
    const a = selectedAgreements[0];
    if (!a) return;
    await run('save-agreement', () => schoolsApi.updateAgreement(a.id, { content: agreementDraft.content, additionalTerms: agreementDraft.additionalTerms }), 'Agreement saved.');
  }
  async function createAgreementVersion() {
    const appId = selected?.client?.applicationId;
    if (!appId) { setError('This school has no application record to attach a new agreement version.'); return; }
    if (!window.confirm('Create a new TOS/agreement version for this school?')) return;
    await run('new-agreement', () => adminApi.createAgreement({ applicationId: appId, content: agreementDraft.content || settings?.agreementTemplate || settings?.terms || '', additionalTerms: agreementDraft.additionalTerms, projectDescription: `Service terms for ${selected?.client?.schoolName || 'school'}` }), 'New agreement version created.');
  }
  async function generatePins(e: React.FormEvent) {
    e.preventDefault();
    await run('generate-pins', () => mp('/pin-batches', { method: 'POST', body: JSON.stringify({ name: batchForm.name || `PIN Batch ${new Date().toLocaleDateString()}`, count: Number(batchForm.count || 0), session: batchForm.session || undefined, usageLimit: Number(batchForm.usageLimit || 4), validityDays: batchForm.validityDays ? Number(batchForm.validityDays) : undefined }) }), 'PIN batch generated.');
    setBatchForm({ name: '', count: '100', session: '', usageLimit: '4', validityDays: '' });
  }
  async function revokePin(id: string) {
    if (!window.confirm('Revoke this PIN?')) return;
    await run(`revoke-${id}`, () => mp(`/pins/${id}/revoke`, { method: 'POST' }), 'PIN revoked.');
  }
  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    await run('save-settings', () => adminApi.saveSettings({ ...settings, contact: { ...(settings?.contact || {}), email: settingsDraft.contactEmail, whatsapp: settingsDraft.contactWhatsapp }, terms: settingsDraft.terms, agreementTemplate: settingsDraft.agreementTemplate }), 'Settings saved.');
  }

  if (!token) return embedded ? <div className="card p-6 text-sm text-muted">Sign in to Gtech Admin to manage schools.</div> : <Login onLogin={onLogin} />;

  const pinStats = {
    available: pins.filter((p) => p.status === 'available').length,
    sold: pins.filter((p) => p.status === 'sold').length,
    redeemed: pins.filter((p) => p.status === 'redeemed').length,
    revoked: pins.filter((p) => p.status === 'revoked').length,
  };

  return (
    <div className={embedded ? '' : 'min-h-screen bg-ink text-white'}>
      <div className={embedded ? 'space-y-4' : 'max-w-7xl mx-auto px-3 sm:px-4 md:px-6 py-4 sm:py-6 space-y-4 sm:space-y-5'}>
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-[0.18em] text-violet-300/80">Gtech Global</p>
            <h1 className={embedded ? 'text-xl font-bold' : 'text-2xl font-bold'}>School Management Admin</h1>
            <p className="text-sm text-muted mt-1">Manage school profiles, onboarding, TOS, PINs, and website connectivity.</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => load()} className={`${btn} bg-white/[0.05] hover:bg-white/[0.09] text-white`}><RefreshCw className={`w-4 h-4 inline mr-1 ${loading ? 'animate-spin' : ''}`} />Refresh</button>
            {!embedded && <button onClick={logout} className={`${btn} bg-white/[0.05] hover:bg-white/[0.09] text-muted`}><LogOut className="w-4 h-4 inline mr-1" />Logout</button>}
          </div>
        </div>

        {/* notifications are shown as floating toasts / inline where relevant */}

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {[{ label: 'Schools', value: groups.length }, { label: 'Connected', value: clients.filter((c) => c.marketplaceIntegrationId).length }, { label: 'PINs Available', value: pinStats.available }, { label: 'PIN Batches', value: batches.length }].map((s) => (
            <div key={s.label} className={`${card} p-4`}>
              <div className="text-[11px] uppercase tracking-wider text-faint">{s.label}</div>
              <div className="text-xl sm:text-2xl font-bold mt-1">{s.value}</div>
            </div>
          ))}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
          {TABS.map((t) => { const Icon = t.icon; const active = tab === t.id; return (
            <button key={t.id} onClick={() => setTab(t.id)} className={`${btn} flex items-center gap-2 ${active ? 'bg-violet-500/15 text-violet-200 border border-violet-500/25' : 'bg-white/[0.04] text-muted border border-transparent hover:text-white'}`}>
              <Icon className="w-4 h-4 shrink-0" /><span className="whitespace-nowrap">{t.label}</span>
            </button>
          ); })}
        </div>
        {tab === 'schools' && (
          <div className="grid lg:grid-cols-[320px_minmax(0,1fr)] gap-4">
            <div className={`${card} p-3`}>
              <div className="px-2 py-2 text-xs font-semibold text-muted uppercase tracking-wider">Onboarded schools</div>
              <div className="space-y-2 max-h-[45vh] lg:max-h-[70vh] overflow-auto pr-1">
                {groups.map((g: any) => {
                  const id = String(g?.client?.id || '');
                  const active = id === (selected?.client?.id || '');
                  const logos = normalizeSchoolLogos(g?.client?.logos, g?.client?.logo);
                  return (
                    <button key={id} onClick={() => setSelectedId(id)} className={`w-full text-left p-3 rounded-xl border transition-colors ${active ? 'bg-violet-500/10 border-violet-500/25' : 'bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.04]'}`}>
                      <div className="flex items-center gap-3">
                        <SchoolLogos logos={logos} size="sm" className="shrink-0" />
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate">{g?.client?.schoolName || 'Unnamed school'}</div>
                          <div className="text-[11px] text-faint truncate">{g?.client?.email || 'No email'}</div>
                        </div>
                      </div>
                    </button>
                  );
                })}
                {!groups.length && <div className="p-4 text-sm text-muted">No schools have signed up yet.</div>}
              </div>
            </div>

            <div className="space-y-4 min-w-0">
              {!selected ? <div className={`${card} p-4 sm:p-6 text-sm text-muted`}>Select a school.</div> : (
                <>
                  <div className={`${card} p-4 sm:p-5`}>
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                      <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                        <SchoolLogos logos={selectedLogos} size="lg" className="shrink-0" />
                        <div>
                          <h2 className="text-lg font-semibold break-words">{selected.client?.schoolName}</h2>
                          <p className="text-sm text-muted">{selected.client?.contactName || 'No contact name'} · {selected.client?.email}</p>
                          <p className="text-xs text-faint mt-1">Joined {dateLabel(selected.client?.createdAt)} · Stage: {stageLabel(selected.project?.stage || 'agreement')}</p>
                          {selectedLogos.length ? (
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2">
                              {selectedLogos.map((logo, index) => {
                                const slug = String(selected.client?.schoolName || 'school').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
                                return (
                                  <a key={`${index}-${logo.slice(-24)}`} href={logo} download={`${slug}-logo${selectedLogos.length > 1 ? `-${index + 1}` : ''}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-violet-200 hover:text-violet-100">
                                    <Download className="w-3.5 h-3.5" />Download logo{selectedLogos.length > 1 ? ` ${index + 1}` : ''}
                                  </a>
                                );
                                })}
                              </div>
                            ) : null}
                            {selectedArms.length ? (
                              <div className="mt-3 space-y-2">
                                {selectedArms.map((arm) => {
                                  const schoolSlug = String(selected.client?.schoolName || 'school').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
                                  const armSlug = String(arm.name || arm.level || 'arm').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
                                  return (
                                    <div key={arm.id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2">
                                      <div className="flex items-center gap-2 text-xs">
                                        <SchoolLogos logos={arm.logos} size="sm" alt={`${arm.name} logo`} className="shrink-0" />
                                        <span className="font-medium text-white/90 truncate">{arm.name}</span>
                                        <span className="text-faint">· {arm.level}</span>
                                      </div>
                                      {arm.logos.length ? (
                                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 pl-1">
                                          {arm.logos.map((logo, index) => (
                                            <a key={`${index}-${logo.slice(-24)}`} href={logo} download={`${schoolSlug}-${armSlug}-logo${arm.logos.length > 1 ? `-${index + 1}` : ''}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[11px] text-violet-200 hover:text-violet-100">
                                              <Download className="w-3 h-3" />Arm logo{arm.logos.length > 1 ? ` ${index + 1}` : ''}
                                            </a>
                                          ))}
                                        </div>
                                      ) : null}
                                    </div>
                                  );
                                })}
                              </div>
                            ) : null}
                          </div>
                        </div>
                      <div className="text-xs text-muted bg-white/[0.03] border border-white/[0.06] rounded-xl px-3 py-2 w-full sm:w-auto">
                        <div><span className="text-faint">School ID:</span> <span className="font-mono">{selected.client?.id || '—'}</span></div>
                        <div className="mt-1"><span className="text-faint">Project:</span> {selected.project?.reference || '—'}</div>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className={`${card} p-4 sm:p-5`}>
                      <h3 className="font-semibold mb-3">School profile</h3>
                      <div className="space-y-1 text-sm min-w-0">
                        {[
                          ['School name', selected.client?.schoolName],
                          ['Contact person', selected.client?.contactName],
                          ['Email', selected.client?.email],
                          ['Phone', selected.client?.phone || ''],
                          ['Reference', selected.client?.reference || ''],
                          ['Application ID', selected.client?.applicationId || ''],
                          ['School ID', selected.client?.id || ''],
                          ['School arms', selectedArms.length ? selectedArms.map((arm) => `${arm.name} (${arm.level})`).join(', ') : ''],
                        ].map(([k, v]) => (
                          <div key={String(k)} className="flex justify-between items-start gap-3 border-b border-white/[0.05] py-2 last:border-0">
                            <span className="text-faint shrink-0">{k}</span>
                            <span className="inline-flex items-start gap-2 min-w-0">
                              <span className="text-right break-all">{String(v || '—')}</span>
                              {v ? <button type="button" onClick={(e) => copy(String(v), String(k), e)} className="shrink-0 p-1 rounded hover:bg-white/[0.08] text-muted hover:text-white" title={`Copy ${k}`}><Copy className="w-3.5 h-3.5" /></button> : null}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className={`${card} p-4 sm:p-5`}>
                      <h3 className="font-semibold mb-3 flex items-center gap-2"><Wifi className="w-4 h-4 text-violet-300" />Website connectivity</h3>
                      <p className="text-sm text-muted mb-3">Connect this school and manage its API key for PIN/result integration. “API key generated” only means credentials exist; “Live connection” turns connected after the school website makes a real API request.</p>
                      <div className="text-sm space-y-2 mb-4">
                        <div className="flex justify-between gap-4"><span className="text-faint">Setup</span><span className={selectedClient?.marketplaceIntegrationId ? 'text-emerald-300' : 'text-amber-300'}>{selectedClient?.marketplaceIntegrationId ? 'API key generated' : 'Not connected'}</span></div>
                        <div className="flex justify-between gap-4"><span className="text-faint">Live connection</span><span className={selectedIntegration?.lastConnectedAt ? 'text-emerald-300' : 'text-amber-300'}>{selectedIntegration?.lastConnectedAt ? `Connected (${dateLabel(selectedIntegration.lastConnectedAt)})` : 'Not connected yet'}</span></div>
                        <div className="flex justify-between gap-4 items-center">
                          <span className="text-faint">Integration ID</span>
                          <span className="inline-flex items-center gap-2 min-w-0">
                            <span className="font-mono text-xs break-all">{selectedClient?.marketplaceIntegrationId || '-'}</span>
                            {selectedClient?.marketplaceIntegrationId && <button type="button" onClick={(e) => copy(String(selectedClient.marketplaceIntegrationId), 'School ID', e)} className="shrink-0 p-1 rounded hover:bg-white/[0.08] text-muted hover:text-white" title="Copy School ID"><Copy className="w-3.5 h-3.5" /></button>}
                          </span>
                        </div>
                      </div>

                      {!selectedClient?.marketplaceIntegrationId ? (
                        <button disabled={busy === `connect-${selected.client.id}`} onClick={() => connectSchool(selected.client.id)} className={`${btn} bg-violet-500/15 text-violet-200 hover:bg-violet-500/25`}>{busy === `connect-${selected.client.id}` ? 'Connecting...' : 'Connect school & generate API key'}</button>
                      ) : (
                        <div className="space-y-3">
                          <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3">
                            <div className="flex items-center justify-between gap-3">
                              <div className="text-xs text-faint uppercase tracking-wider">API key</div>
                              <button onClick={() => { const id = String(selected.client.id); if (visibleKeys[id]) { setVisibleKeys((p) => ({ ...p, [id]: false })); setRevealedKey((r) => (r?.clientId === id ? null : r)); return; } requestRevealKey(id, String(selectedClient.marketplaceIntegrationId)); }} className="text-xs text-violet-200 hover:text-violet-100 inline-flex items-center gap-1">
                                {visibleKeys[String(selected.client.id)] ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                {visibleKeys[String(selected.client.id)] ? 'Hide' : 'View'}
                              </button>
                            </div>
                            <div className="mt-2 flex items-start gap-2">
                              <div className="font-mono text-xs break-all text-white/90 flex-1">
                                {visibleKeys[String(selected.client.id)] && revealedKey?.clientId === selected.client.id && revealedKey ? revealedKey.value : (selectedIntegration?.hasApiKey ? '••••••••••••••••••••••••••••••••' : 'No key on record. Rotate/regenerate to create one.')}
                              </div>
                              {visibleKeys[String(selected.client.id)] && revealedKey?.clientId === selected.client.id && revealedKey && (
                                <button type="button" onClick={(e) => copy(revealedKey.value, 'API key', e)} className="shrink-0 p-1.5 rounded hover:bg-white/[0.08] text-muted hover:text-white" title="Copy API key"><Copy className="w-3.5 h-3.5" /></button>
                              )}
                            </div>
                          </div>

                          {keyPrompt?.clientId === selected.client.id && (
                            <form onSubmit={confirmKeyPassword} className="rounded-xl border border-violet-500/20 bg-violet-500/5 p-3 space-y-2">
                              <div className="text-sm font-medium">Admin password required</div>
                              <p className="text-xs text-muted">{keyPrompt?.action === 'rotate' ? 'Enter admin password to rotate/regenerate this API key. The old key will stop working.' : 'Enter admin password to view this API key.'}</p>
                              <input type="password" className={input} value={keyPassword} onChange={(e) => setKeyPassword(e.target.value)} placeholder="Admin password" autoFocus />
                              {error && <div className="text-xs text-red-300">{error}</div>}
                              <div className="flex gap-2">
                                <button disabled={busy === 'key-action' || !keyPassword} className={`${btn} bg-violet-500/15 text-violet-200 hover:bg-violet-500/25`}>{busy === 'key-action' ? 'Verifying...' : (keyPrompt?.action === 'rotate' ? 'Verify & rotate key' : 'Verify & show key')}</button>
                                <button type="button" onClick={() => { setKeyPrompt(null); setKeyPassword(''); }} className={`${btn} bg-white/[0.06] text-white hover:bg-white/[0.1]`}>Cancel</button>
                              </div>
                            </form>
                          )}

                          <div className="flex flex-wrap gap-2 overflow-x-auto pb-1">
                            <button disabled={busy === 'key-action'} onClick={() => requestRotateKey(String(selected.client.id), String(selectedClient.marketplaceIntegrationId))} className={`${btn} bg-white/[0.06] text-white hover:bg-white/[0.1]`}>Rotate / regenerate key</button>
                          </div>
                          <p className="text-[11px] text-faint">Keys are hidden by default. Viewing/rotating needs admin password. Older keys not stored in plain form must be rotated once.</p>
                      <div className="rounded-xl border border-white/[0.08] bg-black/20 p-3">
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <div className="text-xs text-faint uppercase tracking-wider">School website .env (only 3 keys)</div>
                          <button type="button" onClick={(e) => { const same = revealedKey && revealedKey.clientId===selected.client.id; const apiKeyVal = same ? revealedKey.value : '<paste-api-key>'; const ds = same && revealedKey.deliverySecret ? revealedKey.deliverySecret : '<delivery-secret>'; copy(`GTECH_MARKETPLACE_API_KEY=${apiKeyVal}\nGTECH_SCHOOL_ID=${selectedClient.marketplaceIntegrationId || ''}\nGTECH_DELIVERY_SECRET=${ds}`, 'keys', e); }} className="text-xs text-violet-200 hover:text-violet-100 inline-flex items-center gap-1"><Copy className="w-3.5 h-3.5" />Copy keys</button>
                        </div>
                        <pre className="text-[11px] leading-5 whitespace-pre-wrap break-all text-white/80 font-mono">{`GTECH_MARKETPLACE_API_KEY=${visibleKeys[String(selected.client.id)] && revealedKey?.clientId === selected.client.id && revealedKey ? revealedKey.value : '<view/copy API key first>'}
GTECH_SCHOOL_ID=${selectedClient.marketplaceIntegrationId || ''}
GTECH_DELIVERY_SECRET=${revealedKey?.clientId===selected.client.id && revealedKey?.deliverySecret ? revealedKey.deliverySecret : '<delivery-secret>'}`}</pre>
                        <p className="text-[11px] text-faint mt-2">Only these 3 values are needed. Gtech URL is already built into the school system.</p>
                      </div>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className={`${card} p-4 sm:p-5`}>
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div>
                        <h3 className="font-semibold">Onboarding details</h3>
                        <p className="text-xs text-muted mt-1">Full form submissions from the school owner. Use copy icons to move details into the website build.</p>
                      </div>
                      {selected.onboarding?.length ? <button type="button" onClick={(e) => copy(JSON.stringify(selected.onboarding.map((i:any)=>({section:i.section,status:i.status,data:sanitizeOnboardingData(i.data)})), null, 2), 'All onboarding details', e)} className={`${btn} bg-white/[0.06] text-white hover:bg-white/[0.1]`}><Copy className="w-3.5 h-3.5 inline mr-1" />Copy all</button> : null}
                    </div>
                    {selected.onboarding?.length ? (
                      <div className="space-y-4">
                        {selected.onboarding.map((item: any) => {
                          const entries = Object.entries(sanitizeOnboardingData(item.data));
                          return (
                          <div key={item.id || item.section} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-4">
                            <div className="flex items-center justify-between gap-2 mb-3">
                              <div>
                                <div className="text-sm font-medium capitalize">{String(item.section || 'section').replace(/_/g, ' ')}</div>
                                <div className="text-[11px] text-faint mt-0.5">Updated {dateLabel(item.updatedAt || item.createdAt)}</div>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-[10px] px-2 py-1 rounded-full bg-white/[0.06] text-muted">{item.status || 'draft'}</span>
                                <button type="button" onClick={(e) => copy(entries.map(([k,v]) => `${k.replace(/([A-Z])/g,' $1').replace(/_/g,' ').trim()}: ${Array.isArray(v)?v.join(', '): typeof v==='object'?JSON.stringify(v):String(v)}`).join('\n'), String(item.section || 'Section'), e)} className="p-1.5 rounded hover:bg-white/[0.08] text-muted hover:text-white" title="Copy section"><Copy className="w-3.5 h-3.5" /></button>
                              </div>
                            </div>
                            <div className="grid md:grid-cols-2 gap-x-6 gap-y-2 text-xs">
                              {entries.map(([k, v]) => {
                                const label = k.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').trim();
                                const value = Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? JSON.stringify(v, null, 2) : String(v);
                                const isLong = value.length > 80 || String(k).toLowerCase().includes('color') === false && (value.includes('\n') || value.length > 120);
                                return (
                                  <div key={k} className={`flex items-start justify-between gap-3 border-b border-white/[0.04] py-2 ${isLong ? 'md:col-span-2' : ''}`}>
                                    <span className="text-faint capitalize shrink-0">{label}</span>
                                    <span className="inline-flex items-start gap-2 min-w-0">
                                      <span className="text-right text-white/85 break-words whitespace-pre-wrap">{value}</span>
                                      <button type="button" onClick={(e) => copy(value, label, e)} className="shrink-0 p-1 rounded hover:bg-white/[0.08] text-muted hover:text-white" title={`Copy ${label}`}><Copy className="w-3.5 h-3.5" /></button>
                                    </span>
                                  </div>
                                );
                              })}
                              {!entries.length && <div className="text-muted md:col-span-2">No data submitted.</div>}
                            </div>
                          </div>
                        );})}
                      </div>
                    ) : <p className="text-sm text-muted">No onboarding submissions yet.</p>}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {tab === 'agreements' && (
          <div className="grid lg:grid-cols-[320px_minmax(0,1fr)] gap-4">
            <div className={`${card} p-3`}>
              <div className="px-2 py-2 text-xs font-semibold text-muted uppercase tracking-wider">School</div>
              <div className="space-y-2 max-h-[45vh] lg:max-h-[70vh] overflow-auto pr-1">
                {groups.map((g: any) => {
                  const id = String(g?.client?.id || '');
                  const active = id === (selected?.client?.id || '');
                  const count = agreements.filter((a) => a.clientId === id || a.applicationId === g?.client?.applicationId).length;
                  return (
                    <button key={id} onClick={() => setSelectedId(id)} className={`w-full text-left p-3 rounded-xl border transition-colors ${active ? 'bg-violet-500/10 border-violet-500/25' : 'bg-white/[0.02] border-white/[0.06] hover:bg-white/[0.04]'}`}>
                      <div className="text-sm font-medium truncate">{g?.client?.schoolName || 'Unnamed school'}</div>
                      <div className="text-[11px] text-faint mt-1">{count} agreement{count === 1 ? '' : 's'}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-4 min-w-0">
              {!selected ? <div className={`${card} p-4 sm:p-6 text-sm text-muted`}>Select a school.</div> : (
                <>
                  <div className={`${card} p-4 sm:p-5`}>
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div>
                        <h2 className="font-semibold">TOS / Agreement for {selected.client?.schoolName}</h2>
                        <p className="text-sm text-muted mt-1">Current agreement is shown as a document. Create a new version to edit and publish.</p>
                      </div>
                      <div className="flex gap-2">
                        <button disabled={!selectedAgreements[0]} onClick={() => downloadAgreementPdf(selectedAgreements[0], selected.client?.schoolName)} className={`${btn} bg-white/[0.06] text-white hover:bg-white/[0.1]`}>Download PDF</button>
                        <button disabled={busy === 'new-agreement'} onClick={() => setNewVersionDraft({ open: true, content: String(selectedAgreements[0]?.content || settings?.agreementTemplate || settings?.terms || ''), additionalTerms: String(selectedAgreements[0]?.additionalTerms || '') })} className={`${btn} bg-violet-500/15 text-violet-200 hover:bg-violet-500/25`}><Plus className="w-3.5 h-3.5 inline mr-1" />New version</button>
                      </div>
                    </div>

                    {newVersionDraft.open ? (
                      <div className="mt-4 space-y-3">
                        <div className="rounded-xl border border-violet-500/20 bg-violet-500/5 px-3 py-2 text-xs text-violet-200">New version draft (editable). Publish to create a new agreement version for this school.</div>
                        <label className="block"><span className="text-xs text-muted">Agreement content</span><textarea className={`${input} mt-1 min-h-[280px] font-mono text-xs leading-relaxed`} value={newVersionDraft.content} onChange={(e) => setNewVersionDraft((p) => ({ ...p, content: e.target.value }))} /></label>
                        <label className="block"><span className="text-xs text-muted">Additional terms (optional)</span><textarea className={`${input} mt-1 min-h-[100px]`} value={newVersionDraft.additionalTerms} onChange={(e) => setNewVersionDraft((p) => ({ ...p, additionalTerms: e.target.value }))} /></label>
                        <div className="flex gap-2">
                          <button disabled={busy === 'new-agreement'} onClick={publishNewAgreementVersion} className={`${btn} bg-violet-500/15 text-violet-200 hover:bg-violet-500/25`}>{busy === 'new-agreement' ? 'Publishing...' : 'Publish version'}</button>
                          <button onClick={() => setNewVersionDraft({ open: false, content: '', additionalTerms: '' })} className={`${btn} bg-white/[0.06] text-white hover:bg-white/[0.1]`}>Cancel</button>
                        </div>
                      </div>
                    ) : selectedAgreements[0] ? (
                      <div className="mt-4 space-y-3">
                        <div className="text-xs text-faint">Current: <span className="text-white/85">{selectedAgreements[0].reference}</span> · Version {selectedAgreements[0].version} · {stageLabel(selectedAgreements[0].status)} · {dateLabel(selectedAgreements[0].updatedAt || selectedAgreements[0].createdAt)}</div>
                        <div className="rounded-xl border border-white/[0.08] bg-white text-[#1a1a1a] p-4 sm:p-6 max-h-[520px] overflow-auto">
                          <div className="text-[11px] uppercase tracking-wider text-gray-500 mb-2">Gtech Global School Management</div>
                          <h3 className="text-lg font-bold mb-1">School Website and Management System Service Terms</h3>
                          <p className="text-xs text-gray-500 mb-4">{selected.client?.schoolName} · {selectedAgreements[0].reference} · v{selectedAgreements[0].version}</p>
                          <pre className="whitespace-pre-wrap font-sans text-[13px] leading-7 m-0">{String(selectedAgreements[0].content || 'No agreement content.')}</pre>
                          {selectedAgreements[0].additionalTerms ? <div className="mt-4 pt-4 border-t border-gray-200"><div className="text-xs font-semibold text-gray-600 mb-1">Additional terms</div><pre className="whitespace-pre-wrap font-sans text-[13px] leading-7 m-0">{String(selectedAgreements[0].additionalTerms)}</pre></div> : null}
                          {selectedAgreements[0].acceptance ? (
                            <div className="mt-5 pt-4 border-t border-gray-200">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <div>
                                  <div className="text-xs font-semibold text-gray-600">Signed document</div>
                                  <div className="text-[11px] text-gray-500">
                                    {selected.client?.schoolName} &middot; Signed on {new Date(selectedAgreements[0].acceptance.at).toLocaleString()}
                                    {selectedAgreements[0].acceptance.termsVersion ? ` · Terms ${selectedAgreements[0].acceptance.termsVersion}` : ''}
                                  </div>
                                </div>
                                <span className="text-[11px] px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">Signed</span>
                              </div>
                              <div className="grid sm:grid-cols-2 gap-6 mt-4">
                                {agreementSignatures(selectedAgreements[0]).map((sig: any, i: number) => (
                                  <div key={`${sig.role || sig.name}-${i}`} className="min-w-0">
                                    <div style={{ fontFamily: scriptFont }} className="text-2xl leading-tight text-[#12213c] break-words">{sig.signature || sig.name}</div>
                                    <div className="h-px bg-gray-300 my-2" />
                                    <div className="text-xs font-semibold text-[#12213c]">{sig.name}</div>
                                    <div className="text-[11px] text-gray-500">{[sig.title, sig.organisation].filter(Boolean).join(' · ')}</div>
                                    {sig.signedAt ? <div className="text-[11px] text-gray-500 mt-0.5">{dateLabel(sig.signedAt)}</div> : null}
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    ) : (
                      <div className="mt-4 text-sm text-muted">No agreement record found for this school yet.</div>
                    )}
                  </div>

                  <div className={`${card} p-4 sm:p-5`}>
                    <h3 className="font-semibold mb-3">Version history</h3>
                    <div className="space-y-2">
                      {selectedAgreements.map((a: any) => (
                        <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
                          <div>
                            <div className="text-sm font-medium">{a.reference} <span className="text-faint font-normal">· v{a.version}</span></div>
                            <div className="text-[11px] text-faint mt-0.5">{dateLabel(a.createdAt)} {a.acceptance?.at ? `· Signed ${dateLabel(a.acceptance.at)}` : ''}</div>
                          </div>
                          <span className={`text-[11px] px-2.5 py-1 rounded-full ${a.status === 'accepted' ? 'bg-emerald-500/10 text-emerald-300' : 'bg-amber-500/10 text-amber-300'}`}>{stageLabel(a.status)}</span>
                        </div>
                      ))}
                      {!selectedAgreements.length && <p className="text-sm text-muted">No versions yet.</p>}
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        )}
        {tab === 'pins' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[['Available', pinStats.available], ['Sold', pinStats.sold], ['Redeemed', pinStats.redeemed], ['Revoked', pinStats.revoked]].map(([label, value]) => (
                <div key={String(label)} className={`${card} p-4`}>
                  <div className="text-[11px] uppercase tracking-wider text-faint">{label}</div>
                  <div className="text-xl sm:text-2xl font-bold mt-1">{value as number}</div>
                </div>
              ))}
            </div>

            <div className="grid lg:grid-cols-[380px_minmax(0,1fr)] gap-4">
              <div className={`${card} p-4 sm:p-5`}>
                <h3 className="font-semibold mb-1">Generate PIN batch</h3>
                <p className="text-sm text-muted mb-4">Create new result-checking PINs. Codes are generated securely and not shown in bulk.</p>
                <form onSubmit={generatePins} className="space-y-3">
                  <label className="block"><span className="text-xs text-muted">Batch name</span><input className={`${input} mt-1`} value={batchForm.name} onChange={(e) => setBatchForm((p) => ({ ...p, name: e.target.value }))} placeholder="e.g. 2025/2026 First Term" /></label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block"><span className="text-xs text-muted">Count</span><input type="number" min={1} max={5000} className={`${input} mt-1`} value={batchForm.count} onChange={(e) => setBatchForm((p) => ({ ...p, count: e.target.value }))} /></label>
                    <label className="block"><span className="text-xs text-muted">Usage limit</span><input type="number" min={1} className={`${input} mt-1`} value={batchForm.usageLimit} onChange={(e) => setBatchForm((p) => ({ ...p, usageLimit: e.target.value }))} /></label>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="block"><span className="text-xs text-muted">Session (optional)</span><input className={`${input} mt-1`} value={batchForm.session} onChange={(e) => setBatchForm((p) => ({ ...p, session: e.target.value }))} placeholder="2025/2026" /></label>
                    <label className="block"><span className="text-xs text-muted">Validity days</span><input type="number" min={1} className={`${input} mt-1`} value={batchForm.validityDays} onChange={(e) => setBatchForm((p) => ({ ...p, validityDays: e.target.value }))} placeholder="Optional" /></label>
                  </div>
                  <button disabled={busy === 'generate-pins'} className="btn btn-primary w-full">{busy === 'generate-pins' ? 'Generating...' : 'Generate PINs'}</button>
                </form>
              </div>

              <div className={`${card} p-5 min-w-0`}>
                <h3 className="font-semibold mb-3">Recent batches</h3>
                <div className="space-y-2 max-h-[280px] overflow-auto pr-1">
                  {batches.map((b: any) => (
                    <div key={b.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
                      <div>
                        <div className="text-sm font-medium">{b.name}</div>
                        <div className="text-[11px] text-faint mt-0.5">{b.count} PINs · {b.session || 'Any session'} · {dateLabel(b.createdAt)}</div>
                      </div>
                      <span className="text-[11px] px-2 py-1 rounded-full bg-white/[0.06] text-muted">{b.usageLimit} uses</span>
                    </div>
                  ))}
                  {!batches.length && <p className="text-sm text-muted">No PIN batches yet.</p>}
                </div>
              </div>
            </div>

            <div className={`${card} p-4 sm:p-5`}>
              <div className="flex items-center justify-between gap-3 mb-3">
                <div>
                  <h3 className="font-semibold">PIN inventory</h3>
                  <p className="text-sm text-muted">Recent PIN records. Codes are masked.</p>
                </div>
              </div>
              <div className="overflow-auto">
                <table className="w-full text-sm min-w-[720px]">
                  <thead>
                    <tr className="text-left text-[11px] uppercase tracking-wider text-faint border-b border-white/[0.08]">
                      <th className="py-2 pr-3">PIN</th><th className="py-2 pr-3">Status</th><th className="py-2 pr-3">Session</th><th className="py-2 pr-3">Used</th><th className="py-2 pr-3">Created</th><th className="py-2">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pins.slice(0, 100).map((p: any) => (
                      <tr key={p.id} className="border-b border-white/[0.05] last:border-0">
                        <td className="py-2.5 pr-3 font-mono text-xs">****-****-{p.codeLast4 || '----'}</td>
                        <td className="py-2.5 pr-3"><span className={`text-[11px] px-2 py-1 rounded-full ${p.status === 'available' ? 'bg-emerald-500/10 text-emerald-300' : p.status === 'sold' ? 'bg-blue-500/10 text-blue-300' : p.status === 'redeemed' ? 'bg-violet-500/10 text-violet-300' : 'bg-red-500/10 text-red-300'}`}>{p.status}</span></td>
                        <td className="py-2.5 pr-3 text-muted">{p.session || '—'}</td>
                        <td className="py-2.5 pr-3 text-muted">{Number(p.usedCount || 0)}/{Number(p.usageLimit || 0)}</td>
                        <td className="py-2.5 pr-3 text-muted">{dateLabel(p.createdAt)}</td>
                        <td className="py-2.5">{p.status !== 'revoked' ? <button disabled={busy === `revoke-${p.id}`} onClick={() => revokePin(p.id)} className="text-xs text-red-300 hover:text-red-200 disabled:opacity-50">{busy === `revoke-${p.id}` ? '...' : 'Revoke'}</button> : <span className="text-xs text-faint">—</span>}</td>
                      </tr>
                    ))}
                    {!pins.length && <tr><td colSpan={6} className="py-6 text-sm text-muted">No PINs generated yet.</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
        {tab === 'settings' && (
          <form onSubmit={saveSettings} className="grid lg:grid-cols-2 gap-4">
            <div className={`${card} p-5 space-y-3`}>
              <div>
                <h3 className="font-semibold">Contact details</h3>
                <p className="text-sm text-muted mt-1">Shown on school-facing pages where configured.</p>
              </div>
              <label className="block"><span className="text-xs text-muted">Contact email</span><input className={`${input} mt-1`} value={settingsDraft.contactEmail || ''} onChange={(e) => setSettingsDraft((p: any) => ({ ...p, contactEmail: e.target.value }))} /></label>
              <label className="block"><span className="text-xs text-muted">WhatsApp number</span><input className={`${input} mt-1`} value={settingsDraft.contactWhatsapp || ''} onChange={(e) => setSettingsDraft((p: any) => ({ ...p, contactWhatsapp: e.target.value }))} /></label>
              <button disabled={busy === 'save-settings'} className="btn btn-primary">{busy === 'save-settings' ? 'Saving...' : 'Save settings'}</button>
            </div>

            <div className={`${card} p-5 space-y-3`}>
              <div>
                <h3 className="font-semibold">Default TOS / agreement template</h3>
                <p className="text-sm text-muted mt-1">Used as the base for new school agreements. Existing school agreements can be edited per school in the TOS tab.</p>
              </div>
              <label className="block"><span className="text-xs text-muted">Global terms</span><textarea className={`${input} mt-1 min-h-[140px]`} value={settingsDraft.terms || ''} onChange={(e) => setSettingsDraft((p: any) => ({ ...p, terms: e.target.value }))} /></label>
              <label className="block"><span className="text-xs text-muted">Agreement template</span><textarea className={`${input} mt-1 min-h-[180px]`} value={settingsDraft.agreementTemplate || ''} onChange={(e) => setSettingsDraft((p: any) => ({ ...p, agreementTemplate: e.target.value }))} /></label>
            </div>
          </form>
        )}
      </div>
      {toast && <div style={{ position: 'fixed', left: toast.x, top: toast.y, zIndex: 9999 }} className={`pointer-events-none px-3 py-2 rounded-lg text-white text-xs font-medium shadow-lg ${/^Error:|fail|could not|required|blocked|invalid/i.test(toast.msg) ? 'bg-red-500' : 'bg-emerald-500'}`}>{toast.msg.replace(/^Error: /,'')}</div>}
    </div>
  );
}





