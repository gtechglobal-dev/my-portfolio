import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Building2, Check, CheckCircle2, ChevronLeft, ChevronRight,
  Copy, Download, Eye, EyeOff, FileText, GraduationCap, Loader2, Mail, Phone,
  PlayCircle, RefreshCw, ShieldCheck, UploadCloud, UserRound, Video, X,
} from 'lucide-react';
import ChatBox from '../../components/ChatBox';
import {
  acceptSchoolAgreement, clientApi, clearClientToken, fileToDataUrl, getClientToken,
  getPublicConfig, schoolAgreement, schoolLogin, schoolMe, schoolRegister, setClientToken,
  schoolsApi, type PublicConfig,
} from '../../lib/schools';

type Mode = 'signin' | 'signup';

const emptyProfile = {
  schoolName: '', contactName: '', phone: '', schoolEmail: '', schoolPhone: '',
  address: '', state: '', lga: '', studentCount: '', teacherCount: '', challenges: '',
  proprietorRemark: '', vision: '', mission: '', logo: '',
};
const emptySite = {
  siteType: 'School website with management system',
  brandColors: '',
  pages: ['Home', 'About', 'Results', 'News', 'Contact'],
  deliveryWebhookUrl: '',
  timeline: '',
  notes: '',
};

const tableCellStyle = { border: '1px solid #dce6f7', padding: '8px 10px', textAlign: 'left', whiteSpace: 'nowrap' } as const;

const DEFAULT_BUILD_TERMS = `These Service Terms set out the terms under which Gtech Global provides website development, school management system development, hosting, and related digital services to the School.

By accepting these terms electronically, the School confirms that it has read, understood, and accepted the terms stated below.

## 1. Development and Engagement Fee

The total development and engagement fee is **NGN 200,000 (Two Hundred Thousand Naira Only).**

This fee covers the development and initial setup of the School's website and management system, including:

- **Public School Website:** A professional homepage displaying the School's information, activities, announcements, admissions information, and other relevant content.
- **Administrative and Staff Dashboards:** Dedicated access for authorised administrators and staff to manage school operations.
- **Parent and Student Dashboards:** Dedicated portals through which parents and students can access relevant school information and services.
- **Student Enrolment and Management:** Student registration, admission records, and student information management.
- **Fees and Payments Management:** Tools for managing school fees, payment records, and related financial information.
- **Result Management:** Tools for entering, processing, managing, and publishing students' academic results.
- **Result-Checking PIN System:** A system through which parents can purchase and use PINs to access students' results, subject to the PIN usage rules in these terms.
- **Teacher Applications:** A platform for receiving and managing teacher applications.
- **Accounts Management:** Tools for managing relevant school financial records.
- **CBT Configuration:** Computer-Based Testing features, including an examination interface, question bank, examination setup, automatic marking, and a student examination dashboard.
- **Customised School Email Accounts:** Setup of institutional email accounts capable of sending and receiving emails, subject to the selected email provider's capacity and applicable service limits.

The fee also covers the domain name and hosting for the first twelve (12) months, as well as the initial website and system configuration.

Any feature, service, or modification outside the scope listed above may attract an additional charge. Gtech Global will communicate the applicable cost and obtain the School's approval before carrying out such additional work.

## 2. Ownership and Use

- The School is authorised to use the website and management system for its official educational and administrative activities for as long as the service remains active under these terms.
- The system is developed and provided by Gtech Global. The School may not resell, redistribute, sublicense, or commercially exploit the system or its underlying software without written authorisation from Gtech Global.
- The School is responsible for ensuring that its administrators, staff, parents, and other authorised users use the platform appropriately.

## 3. Result-Checking PIN System and Usage Rules

The result-checking PIN system allows parents or authorised users to access students' academic results through the School's website.

The following rules apply:

- Result-checking PINs are obtained through Gtech Global's authorised purchasing channels while the School's PIN service remains active with Gtech Global.
- Each PIN permits a maximum of **four (4) successful result checks**.
- A PIN may be used by up to four (4) children belonging to the same verified parent or family.
- For example, a parent with four children in the School may use one PIN to check the results of all four children, provided the children are verified as belonging to the same family.
- Once a PIN is successfully used for the first time, it becomes associated with that family and the applicable academic term. It cannot be transferred to another family or used for a different academic term.
- Each successful result check consumes one of the four permitted uses.
- Unsuccessful attempts do not consume a PIN usage.
- The School is responsible for maintaining accurate student and parent records and verifying family relationships where required. The system will apply the available PIN restrictions and usage limits.

The four-use allowance is a maximum limit and does not mean that a PIN must be used by four different children.

## 4. PIN Pricing and Sales

- Gtech Global will communicate the applicable purchase price for result-checking PINs supplied through its authorised purchasing channels.
- The School may determine the amount at which it sells or makes PINs available to parents, subject to its own administrative and financial policies.
- The School is responsible for communicating its PIN prices to parents and ensuring that parents understand the applicable usage rules.
- PIN purchasing, payment processing, and distribution must follow the procedures provided through the authorised purchasing arrangement while the School remains on Gtech Global's PIN management service.
- The PIN purchasing arrangement described in this section will permanently end upon completion of a full project handover under Section 7.

## 5. Domain, Hosting, and Maintenance

- The development fee includes domain registration and hosting for the first twelve (12) months, calculated from the applicable domain registration or hosting activation date.
- After the initial twelve-month period, domain renewal, hosting renewal, and routine maintenance costs are intended to be supported through the agreed result-checking PIN revenue arrangement while the School continues to use Gtech Global's PIN management service.
- The School acknowledges that this arrangement depends on the continued operation and revenue generated by the PIN service.
- Where the School requests a full project handover under Section 7, the PIN revenue arrangement will end. The School will thereafter be responsible for its own domain renewal, hosting, maintenance, and other recurring service costs.
- Additional services, upgrades, or third-party subscriptions not covered by the original engagement may attract separate charges.

## 6. School Responsibilities

The School agrees to:

- Provide accurate school information, branding materials, contact details, and other required content.
- Provide accurate student, parent, teacher, and administrative records required for system configuration.
- Appoint authorised personnel to manage the platform.
- Ensure that only authorised persons have access to administrative accounts.
- Protect login credentials and promptly report suspected unauthorised access.
- Ensure that information uploaded to the platform is accurate, lawful, and appropriate.
- Make payments for approved additional services and applicable renewals when due.
- Use the platform responsibly and in accordance with these terms.

The School remains responsible for the accuracy of its records and the decisions made using information stored or processed through the system.

## 7. Full Project Handover

The School may request a full project handover if it wishes to take independent control of the website and management system, including the underlying project files and relevant technical resources.

A full project handover attracts a separate fee of **NGN 2,000,000 (Two Million Naira Only).**

Upon payment and completion of the handover process, Gtech Global will provide the agreed project materials, which may include:

- The project's source code and relevant application files.
- The School's applicable database and data export.
- Relevant technical documentation.
- Website design and project-specific assets.
- Deployment and configuration information reasonably required to operate the handed-over system.

The handover will be subject to a separate handover and intellectual property agreement specifying the exact materials, access credentials, responsibilities, and transfer arrangements.

### Permanent Discontinuation of Gtech Global PIN Services

- Upon completion of the full project handover, Gtech Global will permanently discontinue its management and administration of the School's result-checking PIN system.
- The School's access to purchase result-checking PINs through Gtech Global's platform and authorised purchasing channels will be permanently deactivated. This is a permanent closure of the School's PIN purchasing arrangement with Gtech Global, not a temporary suspension.
- After the handover, Gtech Global will no longer generate, supply, sell, manage, monitor, or provide operational support for the School's result-checking PINs.

The School will assume full responsibility for its PIN management operations, including:

- Generating or creating result-checking PINs.
- Setting PIN prices and managing sales.
- Distributing PINs to parents and authorised users.
- Monitoring PIN usage and enforcing usage limits.
- Managing parent and family verification.
- Handling PIN-related enquiries and complaints.
- Maintaining and supporting the PIN management functionality within its handed-over system.

Following handover, the School becomes responsible for its own hosting, domain renewals, system maintenance, security, backups, updates, and technical administration.

Any further technical assistance requested from Gtech Global after handover will be treated as a separate service and may attract additional charges.

## 8. Data Privacy and Security

- Gtech Global will take reasonable measures to protect the School's information and the personal data processed through the platform.
- The School is responsible for ensuring that it has the necessary authority to collect and upload student, parent, teacher, and staff information to the system.
- The School must ensure that access to personal and administrative information is restricted to authorised users.
- Both parties are expected to handle personal information responsibly and comply with applicable data protection requirements.

## 9. Service Availability and Support

- Gtech Global will make reasonable efforts to keep the website and management system operational and provide support for issues relating to the services covered by these terms.
- The School acknowledges that temporary interruptions may occur due to hosting issues, internet connectivity, third-party service failures, scheduled maintenance, security incidents, or other circumstances beyond Gtech Global's reasonable control.
- Support does not automatically include new features, major redesigns, additional integrations, or changes outside the original project scope. Such requests may attract additional charges.

## 10. Suspension and Termination

Gtech Global reserves the right to suspend or restrict access to the platform where:

- The School breaches these terms.
- There is suspected misuse, unauthorised access, or activity that threatens the platform.
- Required payments or renewals remain unpaid after applicable notices.
- Continued operation would create a security, legal, or operational risk.

Where reasonably possible, the School will be notified before suspension.

Termination of the service does not automatically amount to a full project handover. The School must complete the separate handover process and pay the applicable handover fee if it wishes to obtain the project materials described in Section 7.

## 11. General Terms

- These terms represent the standard terms governing the School's use of the website and management system services provided by Gtech Global.
- Any amendment to the original project scope, additional service, or special arrangement must be communicated and approved by the relevant parties.
- If any provision of these terms is found to be unenforceable, the remaining provisions will continue to apply to the extent permitted by law.
- Gtech Global may update its service procedures where necessary, provided that material changes affecting the School's existing obligations are communicated appropriately.

By selecting the Agree option and submitting these terms, the representative confirms that they are authorised to accept these terms on behalf of the School.

The electronically recorded acceptance will serve as the School's confirmation of acceptance of these Service Terms.

Gtech Global
School Website and Management System Services`;

function progressFor(session: any): number {
  const docs: any[] = session?.onboarding || [];
  const profile = docs.find((d) => d.section === 'school_profile' && d.status === 'submitted');
  const site = docs.find((d) => d.section === 'site_request' && d.status === 'submitted');
  const agreement = session?.agreement;
  if (!profile) return 0;
  if (!site) return 1;
  if (agreement?.status !== 'accepted') return 2;
  return 3;
}

function youtubeEmbedUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.replace(/^www\./, '');
    let id = '';
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (parsed.pathname === '/watch') id = parsed.searchParams.get('v') || '';
      else if (parsed.pathname.startsWith('/embed/') || parsed.pathname.startsWith('/shorts/')) id = parsed.pathname.split('/')[2] || '';
    } else if (host === 'youtu.be') {
      id = parsed.pathname.slice(1);
    }
    if (!/^[A-Za-z0-9_-]{11}$/.test(id)) return '';
    return `https://www.youtube-nocookie.com/embed/${id}`;
  } catch {
    return '';
  }
}

function Field({ label, value, onChange, placeholder, type = 'text', required = false, textarea = false, rows = 4 }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  required?: boolean;
  textarea?: boolean;
  rows?: number;
}) {
  return (
    <label className="sm-field">
      <span className="sm-field-label">{label}{required ? ' *' : ''}</span>
      {textarea ? (
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          rows={rows}
          className="sm-input sm-textarea"
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          required={required}
          className="sm-input"
        />
      )}
    </label>
  );
}

function PasswordField({ label, value, onChange, placeholder, required = false }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="sm-field">
      <span className="sm-field-label">{label}{required ? ' *' : ''}</span>
      <span className="sm-password-wrap">
        <input
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          required={required}
          autoComplete={label.toLowerCase().includes('confirm') ? 'new-password' : 'current-password'}
          className="sm-input sm-password-input"
        />
        <button
          type="button"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          className="sm-password-toggle"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </span>
    </label>
  );
}

function BrandMark({ logo, small = false }: { logo?: string; small?: boolean }) {
  if (logo) return <img src={logo} alt="School logo" className={small ? 'sm-logo sm-logo-small' : 'sm-logo'} />;
  return (
    <span className={small ? 'sm-logo sm-logo-small sm-logo-fallback' : 'sm-logo sm-logo-fallback'}>
      <Building2 className={small ? 'h-4 w-4' : 'h-5 w-5'} />
    </span>
  );
}

function AccountBar({ name, logo, onSignOut }: { name?: string; logo?: string; onSignOut?: () => void }) {
  return (
    <header className="sm-app-header">
      <div className="sm-app-header-inner">
        <div className="sm-brand">
          <BrandMark logo={logo} small />
          <div>
            <p className="sm-brand-title">{name || 'Your school'}</p>
            <p className="sm-brand-subtitle">School Management</p>
          </div>
        </div>
        {onSignOut && <button type="button" onClick={onSignOut} className="sm-btn-outline sm-btn-sm sm-logout-btn">Logout</button>}
      </div>
    </header>
  );
}

export default function SchoolManagement({ initialMode }: { initialMode?: Mode }) {
  const navigate = useNavigate();
  const [config, setConfig] = useState<PublicConfig | null>(null);
  const [mode, setMode] = useState<Mode>(initialMode || 'signup');
  const [launching, setLaunching] = useState<'onboard' | 'login' | null>(null);
  const [form, setForm] = useState({ contactName: '', schoolName: '', email: '', password: '', confirmPassword: '', phone: '' });
  const [logo, setLogo] = useState('');
  const [logoName, setLogoName] = useState('');
  const [session, setSession] = useState<any>(null);
  const [welcome, setWelcome] = useState<'signup' | 'signin' | null>(null);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [profile, setProfile] = useState(emptyProfile);
  const [site, setSite] = useState(emptySite);
  const [agreement, setAgreement] = useState<any>(null);
  const [integration, setIntegration] = useState<any>(null);
  const [accept, setAccept] = useState({ legalName: '', position: '', confirmed: false });
  const [authChecking, setAuthChecking] = useState(Boolean(getClientToken()));
  const [showTerms, setShowTerms] = useState(false);
  const [termsRead, setTermsRead] = useState(false);
  const termsBodyRef = useRef<HTMLDivElement | null>(null);
  const [classes, setClasses] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [className, setClassName] = useState('');
  const [arm, setArm] = useState('');
  const [level, setLevel] = useState('');
  const [headTeacherName, setHeadTeacherName] = useState('');
  const [headTeacherEmail, setHeadTeacherEmail] = useState('');
  const [subjects, setSubjects] = useState('');

  const loadWorkspace = useCallback(async () => {
    if (!getClientToken()) return;
    const [classData, submissionData, paymentData] = await Promise.all([
      schoolsApi.getClientClasses().catch(() => ({ classes: [] as any[] })),
      schoolsApi.getClientSubmissions().catch(() => ({ submissions: [] as any[] })),
      clientApi.payments().catch(() => ({ payments: [] as any[] })),
    ]);
    setClasses(Array.isArray(classData?.classes) ? classData.classes : []);
    setSubmissions(Array.isArray(submissionData?.submissions) ? submissionData.submissions : []);
    setPayments(Array.isArray(paymentData?.payments) ? paymentData.payments : []);
  }, []);

  const refresh = useCallback(async (showWelcome = false) => {
    const token = getClientToken();
    if (!token) {
      setAuthChecking(false);
      return null;
    }
    try {
      const data = await schoolMe();
      setSession(data);
      void loadWorkspace();
      setWelcome(showWelcome ? 'signin' : null);
      const next = progressFor(data);
      setStep(next);
      const profileDoc = (data.onboarding || []).find((d: any) => d.section === 'school_profile');
      const siteDoc = (data.onboarding || []).find((d: any) => d.section === 'site_request');
      setProfile((current) => ({
        ...current,
        schoolName: data.client?.schoolName || current.schoolName,
        contactName: data.client?.contactName || current.contactName,
        logo: data.client?.logo || current.logo,
        ...(profileDoc?.data || {}),
      }));
      if (siteDoc?.data) setSite((current) => ({ ...current, ...siteDoc.data }));
      return data;
    } catch {
      clearClientToken();
      setSession(null);
      setError('Your session expired. Sign in again.');
      return null;
    } finally {
      setAuthChecking(false);
    }
  }, [loadWorkspace]);

  useEffect(() => {
    getPublicConfig().then(setConfig).catch(() => setConfig({} as PublicConfig));
  }, []);

  useEffect(() => {
    if (initialMode) setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    if (session) return;
    const nodes = Array.from(document.querySelectorAll<HTMLElement>('[data-sm-reveal]'));
    if (!('IntersectionObserver' in window)) {
      nodes.forEach((n) => n.classList.add('is-visible'));
      return;
    }
    const obs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          (entry.target as HTMLElement).classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    nodes.forEach((n) => obs.observe(n));
    return () => obs.disconnect();
  }, [session, initialMode, config]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const auth = params.get('auth');
    const authError = params.get('authError');
    let showWelcome = false;
    if (authError) setError(authError);
    if (auth) {
      setClientToken(auth);
      window.dispatchEvent(new Event('school-auth-changed'));
      window.history.replaceState({}, '', window.location.pathname);
      showWelcome = true;
    } else if (getClientToken()) {
      showWelcome = true;
    }
    refresh(showWelcome);
  }, [refresh]);

  useEffect(() => {
    if (step === 2 && !agreement) loadAgreement();
  }, [step, agreement]);

  useEffect(() => {
    if (step === 3 && !integration) {
      clientApi.integration().then(setIntegration).catch(() => {});
    }
  }, [step, integration]);

  async function readLogoFile(file?: File) {
    if (!file) return '';
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      throw new Error('Choose a PNG, JPG or WEBP image for your school logo.');
    }
    if (file.size > 2 * 1024 * 1024) {
      throw new Error('School logo must be 2MB or smaller.');
    }
    return fileToDataUrl(file);
  }

  async function handleLogo(file?: File) {
    if (!file) return;
    setError('');
    try {
      setLogo(await readLogoFile(file));
      setLogoName(file.name);
    } catch (err: any) {
      setError(err.message || 'Could not read the selected logo.');
    }
  }

  async function handleProfileLogo(file?: File) {
    if (!file) return;
    setError('');
    try {
      const data = await readLogoFile(file);
      setProfile((current) => ({ ...current, logo: data, schoolName: current.schoolName || file.name.replace(/\.[^.]+$/, '') }));
    } catch (err: any) {
      setError(err.message || 'Could not read the selected logo.');
    }
  }

  async function submitAuth(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    if (mode === 'signup') {
      if (!form.phone.trim() || form.phone.replace(/\D/g, '').length < 7) {
        setError('Enter a valid phone number. WhatsApp is preferred.');
        return;
      }
      if (form.password !== form.confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }
    setBusy(true);
    try {
      const data = mode === 'signup'
        ? await schoolRegister({
          contactName: form.contactName,
          schoolName: form.schoolName,
          email: form.email,
          password: form.password,
          phone: form.phone,
          logo,
        })
        : await schoolLogin(form.email, form.password);
      setClientToken(data.token);
      window.dispatchEvent(new Event('school-auth-changed'));
      setSession(data);
      setWelcome(mode);
      navigate('/school-management');
      const profileDoc = (data.onboarding || []).find((d: any) => d.section === 'school_profile');
      setProfile((current) => ({
        ...current,
        schoolName: data.client?.schoolName || form.schoolName,
        contactName: data.client?.contactName || form.contactName,
        logo: data.client?.logo || logo,
        ...(profileDoc?.data || {}),
      }));
      setStep(progressFor(data));
      setForm({ contactName: '', schoolName: '', email: '', password: '', confirmPassword: '', phone: '' });
      setLogo('');
      setLogoName('');
    } catch (err: any) {
      setError(err.message || 'Unable to continue.');
    } finally {
      setBusy(false);
    }
  }

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await clientApi.saveOnboarding('school_profile', profile, true);
      await clientApi.updateSchoolName(profile.schoolName);
      const data = await refresh();
      setStep(Math.max(1, progressFor(data || session)));
    } catch (err: any) {
      setError(err.message || 'Could not save school profile.');
    } finally {
      setBusy(false);
    }
  }

  async function saveSite(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await clientApi.saveOnboarding('site_request', site, true);
      const data = await refresh();
      setStep(Math.max(2, progressFor(data || session)));
    } catch (err: any) {
      setError(err.message || 'Could not save website details.');
    } finally {
      setBusy(false);
    }
  }

  async function loadAgreement() {
    setBusy(true);
    setError('');
    try {
      const data = await schoolAgreement();
      setAgreement(data.agreement);
    } catch (err: any) {
      setError(err.message || 'Could not load agreement.');
    } finally {
      setBusy(false);
    }
  }

  async function submitAgreement(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await acceptSchoolAgreement(accept);
      await loadWorkspace();
      const data = await refresh();
      setStep(progressFor(data || session));
    } catch (err: any) {
      setError(err.message || 'Could not accept agreement.');
    } finally {
      setBusy(false);
    }
  }

  async function deleteAccount() {
    if (!window.confirm('Delete this school account and all submitted school data? This cannot be undone.')) return;
    setBusy(true);
    setError('');
    try {
      await schoolsApi.deleteAccount();
      clearClientToken();
      signOut();
    } catch (err: any) {
      setError(err.message || 'Could not delete the school account.');
    } finally {
      setBusy(false);
    }
  }

  async function createClass(event: React.FormEvent) {
    event.preventDefault();
    if (!className.trim() || !arm.trim()) {
      setError('Class name and arm are required.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await schoolsApi.createClass({
        name: className.trim(),
        arm: arm.trim(),
        level: level.trim(),
        headTeacherName: headTeacherName.trim(),
        headTeacherEmail: headTeacherEmail.trim(),
        subjects,
      });
      setClassName('');
      setArm('');
      setLevel('');
      setHeadTeacherName('');
      setHeadTeacherEmail('');
      setSubjects('');
      await loadWorkspace();
    } catch (err: any) {
      setError(err.message || 'Could not create the class.');
    } finally {
      setBusy(false);
    }
  }

  async function regenerateLink(id: string) {
    setBusy(true);
    setError('');
    try {
      await schoolsApi.createClassLink(id);
      await loadWorkspace();
    } catch (err: any) {
      setError(err.message || 'Could not regenerate the invite link.');
    } finally {
      setBusy(false);
    }
  }

  async function copyInvite(url?: string) {
    if (!url) return;
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard access is unavailable in this browser.');
      await navigator.clipboard.writeText(url);
    } catch (err: any) {
      setError(err.message || 'Could not copy the invite link.');
    }
  }

  async function downloadPaymentReceipt(payment: any) {
    setError('');
    try {
      await schoolsApi.downloadReceipt(payment.id || payment.reference, `receipt-${payment.reference || payment.id}.pdf`);
    } catch (err: any) {
      setError(err.message || 'Could not download the receipt.');
    }
  }

  function signOut() {
    clearClientToken();
    window.dispatchEvent(new Event('school-auth-changed'));
    setSession(null);
    setWelcome(null);
    setStep(0);
    setError('');
    setClasses([]);
    setSubmissions([]);
    setPayments([]);
    setClassName('');
    setArm('');
    setLevel('');
    setHeadTeacherName('');
    setHeadTeacherEmail('');
    setSubjects('');
  }

  function openAuth(target: 'onboard' | 'login') {
    setError('');
    if (target === 'onboard') {
      setTermsRead(false);
      setShowTerms(true);
      return;
    }
    setLaunching(target);
    window.setTimeout(() => navigate(`/school-management/${target}`), 400);
  }

  function proceedFromTerms() {
    if (!termsRead) return;
    setShowTerms(false);
    setLaunching('onboard');
    window.setTimeout(() => navigate('/school-management/onboard'), 350);
  }

  function onTermsScroll(event: React.UIEvent<HTMLDivElement>) {
    const el = event.currentTarget;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24) setTermsRead(true);
  }

  useEffect(() => {
    if (!showTerms) return;
    const el = termsBodyRef.current;
    if (el && el.scrollHeight <= el.clientHeight + 24) setTermsRead(true);
  }, [showTerms]);

  function getTermsText() {
    const rawTos = (config?.terms || '').trim();
    const isPlaceholderTos = !rawTos || rawTos.length < 120 || /managed by gtech global administrators/i.test(rawTos);
    return isPlaceholderTos ? DEFAULT_BUILD_TERMS : rawTos;
  }

  function renderInlineTerms(text: string) {
    return text.split(/(\*\*.+?\*\*)/g).map((part, i) => {
      if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
      return <span key={i}>{part}</span>;
    });
  }

  function renderTermsBlocks(text: string) {
    const blocks: ReactNode[] = [];
    let list: { type: 'ul' | 'ol'; items: string[] } | null = null;
    const flushList = (key: string) => {
      if (!list) return;
      if (list.type === 'ul') {
        blocks.push(<ul key={key} className="sm-terms-list">{list.items.map((it, i) => <li key={i}>{renderInlineTerms(it)}</li>)}</ul>);
      } else {
        blocks.push(<ol key={key} className="sm-terms-list sm-terms-list-ol">{list.items.map((it, i) => <li key={i}>{renderInlineTerms(it)}</li>)}</ol>);
      }
      list = null;
    };
    const lines = text.split(/\r?\n/);
    lines.forEach((raw, idx) => {
      const line = raw.trim();
      if (!line) { flushList(`l-${idx}`); return; }
      if (line.startsWith('### ')) {
        flushList(`l-${idx}`);
        blocks.push(<h4 key={`h3-${idx}`} className="sm-terms-subheading">{line.replace(/^###\s+/, '').replace(/\*\*/g, '')}</h4>);
        return;
      }
      if (line.startsWith('## ')) {
        flushList(`l-${idx}`);
        blocks.push(<h3 key={`h-${idx}`} className="sm-terms-heading">{line.replace(/^##\s+/, '').replace(/\*\*/g, '')}</h3>);
        return;
      }
      if (line.startsWith('- ')) {
        if (!list || list.type !== 'ul') { flushList(`l-${idx}`); list = { type: 'ul', items: [] }; }
        list.items.push(line.slice(2).trim());
        return;
      }
      if (/^\d+\.\s/.test(line)) {
        const item = line.replace(/^\d+\.\s+/, '').trim();
        if (!list || list.type !== 'ul') { flushList(`l-${idx}`); list = { type: 'ul', items: [] }; }
        list.items.push(item);
        return;
      }
      flushList(`l-${idx}`);
      if (line === 'Gtech Global') { blocks.push(<p key={`p-${idx}`} className="sm-terms-sig">{line}</p>); return; }
      if (line === 'School Website and Management System Services') { blocks.push(<p key={`p-${idx}`} className="sm-terms-sig-sub">{line}</p>); return; }
      blocks.push(<p key={`p-${idx}`} className="sm-terms-p">{renderInlineTerms(line)}</p>);
    });
    flushList('l-end');
    return blocks;
  }

  function downloadTermsPdf() {
    const termsText = getTermsText();
    const issuedAt = new Date().toLocaleString();
    const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const inline = (s: string) => escape(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    const body = termsText.split(/\r?\n/).map((raw) => {
      const line = raw.trim();
      if (!line) return '<div class="sp"></div>';
      if (line.startsWith('## ')) return `<h2>${escape(line.replace(/^##\s+/, '').replace(/\*\*/g, ''))}</h2>`;
      if (line.startsWith('### ')) return `<h3>${escape(line.replace(/^###\s+/, '').replace(/\*\*/g, ''))}</h3>`;
      if (/^\d+\.\s/.test(line)) return `<p class="li bullet"><span>&bull;</span><span>${inline(line.replace(/^\d+\.\s+/, '').trim())}</span></p>`;
      if (line.startsWith('- ')) return `<p class="li bullet"><span>&bull;</span><span>${inline(line.slice(2))}</span></p>`;
      if (line === 'Gtech Global') return `<p class="sig-name">${escape(line)}</p>`;
      if (line === 'School Website and Management System Services') return `<p class="sig-sub">${escape(line)}</p>`;
      return `<p>${inline(line)}</p>`;
    }).join('');
    const html = `<!doctype html><html><head><meta charset="utf-8"/><title>Gtech Global School Service Terms</title>
<style>
  @page{size:A4;margin:16mm 14mm;}
  body{font-family:Arial,Helvetica,sans-serif;color:#1f2f45;line-height:1.7;margin:0;font-size:11pt;}
  .head h1{margin:0;font-size:20pt;color:#12213c;letter-spacing:-.3px}.head h1.accent{color:#2563eb;margin-top:2px}
  .meta{margin:10px 0 0;color:#5c6f8f;font-size:9.5pt}.issued{margin:6px 0 0;color:#344766;font-size:9.5pt;font-weight:700}
  .rule{height:1px;background:#dce6f7;margin:14px 0 18px}
  h2{font-size:12.5pt;color:#12213c;margin:18px 0 8px;page-break-after:avoid}
  h3{font-size:10.8pt;color:#1d4ed8;margin:10px 0 6px;page-break-after:avoid}
  p{margin:0 0 8px} .sp{height:6px}
  .li{margin:0 0 7px 20px} .bullet{display:flex;gap:8px;margin-left:14px}.bullet span:first-child{flex:0 0 auto;color:#2563eb}
  .sig-name{margin-top:18px;font-weight:700;color:#12213c}.sig-sub{color:#5c6f8f}
  .foot{margin-top:18px;padding-top:10px;border-top:1px solid #dce6f7;color:#7b8aa3;font-size:9pt}
  strong{color:#12213c}
</style></head><body>
  <div class="head"><h1>SCHOOL WEBSITE &amp; MANAGEMENT SYSTEM</h1><h1 class="accent">SERVICE TERMS</h1>
  <p class="meta">Gtech Global &nbsp;|&nbsp; gtechglobal.dev@gmail.com &nbsp;|&nbsp; +2347054867749</p>
  <p class="issued">Date &amp; time: ${escape(issuedAt)}</p></div>
  <div class="rule"></div>
  ${body}
  <div class="foot">Gtech Global - School Website and Management System Services</div>
</body></html>`;

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.setAttribute('aria-hidden', 'true');
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (!doc || !iframe.contentWindow) { iframe.remove(); return; }
    let done = false;
    const triggerPrint = () => {
      const win = iframe.contentWindow;
      if (!win || done) return;
      done = true;
      win.focus();
      win.print();
      setTimeout(() => iframe.remove(), 1000);
    };
    iframe.onload = triggerPrint;
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => { if (!done) triggerPrint(); }, 700);
  }

  if (authChecking) {
    return (
      <div className="sm-root sm-loading">
        <Loader2 className="h-7 w-7 animate-spin" />
      </div>
    );
  }

  const onboardingVideo = config?.onboardingVideo;
  const landscapeUrl = onboardingVideo?.landscapeUrl || '';
  const portraitUrl = onboardingVideo?.portraitUrl || '';
  const downloads = onboardingVideo?.downloads || [];

  if (!session) {
    const authCard = (
      <section className="sm-card sm-auth">
        <div className="sm-section-heading">
          <div>
            <span className="sm-eyebrow sm-eyebrow-blue">Get started</span>
            <h2 className="sm-section-title">{mode === 'signup' ? 'Create your school account' : 'Sign in to your account'}</h2>
            <p className="sm-muted">
              {mode === 'signup'
                ? 'Your logo and school name will be used on your customized agreement.'
                : 'Welcome back. Sign in to continue your onboarding.'}
            </p>
          </div>
        </div>

        <form onSubmit={submitAuth} className="sm-form-grid">
          {mode === 'signup' && (
            <>
              <Field label="Your full name" value={form.contactName} onChange={(v) => setForm({ ...form, contactName: v })} placeholder="Administrator name" required />
              <Field label="School name" value={form.schoolName} onChange={(v) => setForm({ ...form, schoolName: v })} placeholder="Greatpath Academy" required />
              <Field label="Phone number (WhatsApp preferred)" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} placeholder="+234 801 234 5678" required />
              <div className="sm-field sm-field-wide">
                <span className="sm-field-label">School logo *</span>
                <label className="sm-logo-upload">
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => handleLogo(event.target.files?.[0])} />
                  <BrandMark logo={logo} small />
                  <span>
                    <span className="sm-semibold">{logoName || 'Upload school logo'}</span>
                    <span className="sm-small">PNG, JPG or WEBP · Max 2MB</span>
                  </span>
                  <UploadCloud className="h-4 w-4" />
                </label>
              </div>
            </>
          )}
          <Field label="Email address" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} placeholder="admin@school.edu.ng" required />
          <PasswordField label="Password" value={form.password} onChange={(v) => setForm({ ...form, password: v })} placeholder="At least 8 characters" required />
          {mode === 'signup' && <PasswordField label="Confirm password" value={form.confirmPassword} onChange={(v) => setForm({ ...form, confirmPassword: v })} placeholder="Re-enter password" required />}
          {error && <p className="sm-error sm-field-wide">{error}</p>}
          <div className="sm-field-wide sm-form-actions">
            <button type="submit" disabled={busy} className="sm-btn">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
              {mode === 'signup' ? 'Create account and continue' : 'Sign in to dashboard'}
            </button>
          </div>
        </form>
      </section>
    );

    if (initialMode) {
      return (
        <div className="sm-root">
          <main className="sm-shell sm-auth-page">
            <button type="button" onClick={() => navigate('/school-management')} className="sm-back-link">
              <ArrowLeft className="h-4 w-4" /> Back to onboarding
            </button>
            {authCard}
          </main>
        </div>
      );
    }

    const tos = getTermsText();

    return (
      <div className="sm-root">
        <main className="sm-shell">
          <section className="sm-hero sm-reveal" data-sm-reveal style={{ ['--sm-delay' as any]: '0ms' }}>
            <div className="sm-welcome sm-welcome--hero">
              <span className="sm-hero-badge">
                <GraduationCap className="h-3.5 w-3.5" /> School platform setup
              </span>
              <p className="sm-welcome-kicker">Welcome to</p>
              <h1 className="sm-welcome-title">
                School Management
                <span className="sm-welcome-title-accent">Onboarding</span>
              </h1>
              <p className="sm-lead">
                Set up your school&apos;s customized management platform in a few guided steps, from profile to launch.
              </p>
              <div className="sm-hero-meta">
                <span className="sm-welcome-powered">
                  <span className="sm-powered-mark" aria-hidden="true">G</span>
                  Powered by <strong>Gtech Global</strong>
                </span>
                <span className="sm-hero-meta-dot" aria-hidden="true" />
                <span className="sm-hero-meta-note">Secure setup &bull; Guided onboarding</span>
              </div>
            </div>
          </section>

          <section className="sm-card sm-video-card sm-reveal" data-sm-reveal style={{ ['--sm-delay' as any]: '120ms' }}>
            <p className="sm-video-instruction">
              A quick overview of the school management system being built by Gtech Global. Watch before proceeding with onboarding.
            </p>

            <div className={portraitUrl ? 'sm-video-grid' : ''}>
              <div className="sm-video-panel">
                {landscapeUrl ? (
                  <video
                    className="sm-video"
                    controls
                    playsInline
                    preload="metadata"
                    poster={onboardingVideo?.posterUrl || undefined}
                  >
                    <source src={landscapeUrl} type="video/mp4" />
                  </video>
                ) : (
                  <div className="sm-video-placeholder">
                    <PlayCircle className="h-10 w-10" />
                    <p>Landscape demo video will appear here.</p>
                  </div>
                )}
              </div>
              {portraitUrl && (
                <div className="sm-video-panel sm-video-panel-portrait">
                  <video
                    className="sm-video sm-video-short"
                    controls
                    playsInline
                    preload="metadata"
                    poster={onboardingVideo?.posterUrl || undefined}
                  >
                    <source src={portraitUrl} type="video/mp4" />
                  </video>
                </div>
              )}
            </div>

            {downloads.length > 0 && (
              <div className="sm-downloads">
                <span className="sm-small sm-semibold">Download demo</span>
                <div className="sm-download-buttons">
                  {downloads.map((item, index) => (
                    <a key={`${item.url}-${index}`} href={item.url} download className="sm-download-btn" target="_blank" rel="noreferrer">
                      <Download className="h-3.5 w-3.5" /> {item.label || item.quality || `Quality ${index + 1}`}
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div className="sm-video-actions">
              <button
                type="button"
                onClick={() => openAuth('onboard')}
                disabled={launching !== null}
                className="sm-btn sm-btn-sm"
              >
                {launching === 'onboard' ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                {launching === 'onboard' ? 'Opening...' : 'Get onboard'}
              </button>
              <button
                type="button"
                onClick={() => openAuth('login')}
                disabled={launching !== null}
                className="sm-btn-outline sm-btn-sm"
              >
                {launching === 'login' && <Loader2 className="h-4 w-4 animate-spin" />}
                {launching === 'login' ? 'Opening...' : 'Login'}
              </button>
            </div>
          </section>
        </main>

        {showTerms && (
          <div className="sm-modal" role="dialog" aria-modal="true" aria-label="Terms of service">
            <button type="button" className="sm-modal-backdrop" aria-label="Close" onClick={() => setShowTerms(false)} />
            <div className="sm-modal-card">
              <div className="sm-modal-head">
                <div className="sm-modal-head-copy">
                  <span className="sm-eyebrow sm-eyebrow-blue">Before you continue</span>
                  <h2 className="sm-modal-title">School Website &amp; Management System Service Terms</h2>
                  <p className="sm-modal-sub">Read the terms below, then scroll to the end to enable <strong>Agree</strong>.</p>
                </div>
                <button type="button" className="sm-modal-close" onClick={() => setShowTerms(false)} aria-label="Close"><X className="h-4 w-4" /></button>
              </div>
              <div className="sm-terms-body" ref={termsBodyRef} onScroll={onTermsScroll}>
                <div className="sm-terms-doc">
                  <p className="sm-terms-meta">Date &amp; time: {new Date().toLocaleString()}</p>
                  {renderTermsBlocks(tos)}
                </div>
              </div>
              <div className="sm-modal-actions">
                <div className="sm-modal-btn-row">
                  <button type="button" className="sm-btn-outline sm-btn-sm sm-modal-btn" onClick={downloadTermsPdf}><Download className="h-4 w-4" /> Download PDF</button>
                  <button type="button" className="sm-btn-outline sm-btn-sm sm-modal-btn" onClick={() => setShowTerms(false)}>Decline</button>
                  <button type="button" className="sm-btn sm-btn-sm sm-modal-btn" disabled={!termsRead} onClick={proceedFromTerms}>
                    <ArrowRight className="h-4 w-4" /> Agree
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (welcome) {
    const contactName = session.client?.contactName || session.client?.email || 'there';
    const schoolName = session.client?.schoolName || 'your school';
    return (
      <div className="sm-root">
        <AccountBar name={session.client?.schoolName} logo={session.client?.logo} onSignOut={signOut} />
        <main className="sm-shell sm-dashboard sm-shell-with-header">
          <section className="sm-card sm-dashboard-hero">
            <div className="sm-dashboard-brand">
              <BrandMark logo={session.client?.logo} />
              <div className="sm-welcome-copy">
                <span className="sm-eyebrow sm-eyebrow-blue">Welcome</span>
                <h1 className="sm-section-title sm-welcome-system-title">Gtech Global School Management Onboarding System</h1>
                <div className="sm-welcome-meta">
                  <p className="sm-welcome-meta-row"><span className="sm-welcome-meta-label">Client</span><span className="sm-welcome-meta-value">{contactName}</span></p>
                  <p className="sm-welcome-meta-row"><span className="sm-welcome-meta-label">School</span><span className="sm-welcome-meta-value">{schoolName}</span></p>
                </div>
                <p className="sm-lead sm-welcome-note">
                  We will guide you step by step. Please review the service terms when you continue.
                </p>
              </div>
            </div>
            <div className="sm-dashboard-card">
              <span className="sm-small">Your onboarding status</span>
              <p className="sm-dashboard-progress">{progressFor(session)} of 3</p>
              <p className="sm-small">School profile, website request and agreement.</p>
            </div>
          </section>

          <section className="sm-grid sm-grid-three">
            {[
              { icon: Building2, title: 'School profile', text: 'Confirm your school name, logo, address, vision and mission.' },
              { icon: GraduationCap, title: 'Platform request', text: 'Tell us about pages, branding and delivery preferences.' },
              { icon: FileText, title: 'TOS agreement', text: 'Review and accept your customized development agreement.' },
            ].map((item, index) => (
              <div key={item.title} className="sm-card-soft">
                <span className="sm-step-number">{index + 1}</span>
                <item.icon className="h-5 w-5" />
                <p className="sm-card-title">{item.title}</p>
                <p className="sm-small">{item.text}</p>
              </div>
            ))}
          </section>

          {error && <p className="sm-error">{error}</p>}
          <button type="button" onClick={() => { setWelcome(null); setStep(progressFor(session)); }} className="sm-btn sm-btn-lg">
            Continue to onboarding <ArrowRight className="h-4 w-4" />
          </button>
        </main>
        <ChatBox projectId={session?.project?.id || session?.client?.projectId || session?.projectId} />
      </div>
    );
  }

  const steps = ['School profile', 'Website request', 'Agreement', 'Setup / complete'];

  return (
    <div className="sm-root">
      <AccountBar name={session.client?.schoolName} logo={session.client?.logo} onSignOut={signOut} />
      <main className="sm-shell sm-shell-with-header">
        <div className="sm-steps">
          {steps.map((label, index) => (
            <div key={label} className={index === step ? 'sm-step sm-step-active' : index < step ? 'sm-step sm-step-done' : 'sm-step'}>
              <span className="sm-step-dot">{index < step ? <Check className="h-4 w-4" /> : index + 1}</span>
              <span>{label}</span>
            </div>
          ))}
        </div>

        {error && <p className="sm-error">{error}</p>}

        {step === 0 && (
          <form onSubmit={saveProfile} className="sm-card sm-form-card">
            <div className="sm-section-heading">
              <div>
                <span className="sm-eyebrow sm-eyebrow-blue">Step 1</span>
                <h2 className="sm-section-title">School profile</h2>
                <p className="sm-muted">These details customize your agreement and platform.</p>
              </div>
              <Building2 className="h-6 w-6" />
            </div>
            <div className="sm-form-grid">
              <div className="sm-field sm-field-wide">
                <span className="sm-field-label">School logo</span>
                <label className="sm-logo-upload">
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => handleProfileLogo(event.target.files?.[0])} />
                  <BrandMark logo={profile.logo || session.client?.logo} small />
                  <span>
                    <span className="sm-semibold">{profile.logo || session.client?.logo ? 'School logo selected' : 'Upload school logo'}</span>
                    <span className="sm-small">PNG, JPG or WEBP · Max 2MB</span>
                  </span>
                  <UploadCloud className="h-4 w-4" />
                </label>
              </div>
              <Field label="School name" value={profile.schoolName} onChange={(v) => setProfile({ ...profile, schoolName: v })} required />
              <Field label="Administrator name" value={profile.contactName} onChange={(v) => setProfile({ ...profile, contactName: v })} required />
              <Field label="School email" type="email" value={profile.schoolEmail} onChange={(v) => setProfile({ ...profile, schoolEmail: v })} />
              <Field label="School phone" value={profile.schoolPhone} onChange={(v) => setProfile({ ...profile, schoolPhone: v })} />
              <Field label="Address" value={profile.address} onChange={(v) => setProfile({ ...profile, address: v })} />
              <Field label="State" value={profile.state} onChange={(v) => setProfile({ ...profile, state: v })} />
              <Field label="LGA" value={profile.lga} onChange={(v) => setProfile({ ...profile, lga: v })} />
              <Field label="Student count" value={profile.studentCount} onChange={(v) => setProfile({ ...profile, studentCount: v })} />
              <Field label="Teacher count" value={profile.teacherCount} onChange={(v) => setProfile({ ...profile, teacherCount: v })} />
              <Field label="Proprietor welcome remark" value={profile.proprietorRemark} onChange={(v) => setProfile({ ...profile, proprietorRemark: v })} placeholder="Optional welcome message for your school community" textarea rows={3} />
              <Field label="School vision" value={profile.vision} onChange={(v) => setProfile({ ...profile, vision: v })} textarea rows={3} />
              <Field label="School mission" value={profile.mission} onChange={(v) => setProfile({ ...profile, mission: v })} textarea rows={3} />
              <Field label="Main challenge" value={profile.challenges} onChange={(v) => setProfile({ ...profile, challenges: v })} placeholder="What should the platform solve first?" textarea rows={3} />
            </div>
            <div className="sm-form-actions sm-actions-end">
              <button type="submit" disabled={busy} className="sm-btn">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChevronRight className="h-4 w-4" />} Save and continue
              </button>
            </div>
          </form>
        )}

        {step === 1 && (
          <form onSubmit={saveSite} className="sm-card sm-form-card">
            <div className="sm-section-heading">
              <div>
                <span className="sm-eyebrow sm-eyebrow-blue">Step 2</span>
                <h2 className="sm-section-title">Website & customization request</h2>
                <p className="sm-muted">Tell us how your school platform should look and work.</p>
              </div>
              <GraduationCap className="h-6 w-6" />
            </div>
            <div className="sm-form-grid">
              <Field label="Platform type" value={site.siteType} onChange={(v) => setSite({ ...site, siteType: v })} />
              <Field label="Brand colors" value={site.brandColors} onChange={(v) => setSite({ ...site, brandColors: v })} placeholder="Green and gold" />
              <Field label="Preferred timeline" value={site.timeline} onChange={(v) => setSite({ ...site, timeline: v })} placeholder="Before next term" />
              <Field label="PIN delivery webhook" value={site.deliveryWebhookUrl} onChange={(v) => setSite({ ...site, deliveryWebhookUrl: v })} placeholder="https://school.example.com/api/result-pins/gtech-delivery" />
              <div className="sm-field sm-field-wide">
                <span className="sm-field-label">Requested pages</span>
                <div className="sm-chips">
                  {['Home', 'About', 'Results', 'News', 'Events', 'Staff', 'Contact', 'Parent portal'].map((page) => {
                    const active = site.pages.includes(page);
                    return (
                      <button
                        key={page}
                        type="button"
                        onClick={() => setSite({ ...site, pages: active ? site.pages.filter((p) => p !== page) : [...site.pages, page] })}
                        className={active ? 'sm-chip sm-chip-active' : 'sm-chip'}
                      >
                        {page}
                      </button>
                    );
                  })}
                </div>
              </div>
              <Field label="Additional notes" value={site.notes} onChange={(v) => setSite({ ...site, notes: v })} placeholder="Any modules, pages or changes you want..." textarea rows={4} />
            </div>
            <div className="sm-form-actions sm-actions-between">
              <button type="button" onClick={() => setStep(0)} className="sm-btn-outline"><ChevronLeft className="h-4 w-4" /> Back</button>
              <button type="submit" disabled={busy} className="sm-btn">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChevronRight className="h-4 w-4" />} Save and continue
              </button>
            </div>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={submitAgreement} className="sm-card sm-form-card">
            <div className="sm-section-heading">
              <div>
                <span className="sm-eyebrow sm-eyebrow-blue">Step 3</span>
                <h2 className="sm-section-title">School development agreement</h2>
                <p className="sm-muted">Please go through the agreement before accepting.</p>
              </div>
              <FileText className="h-6 w-6" />
            </div>
            <div className="sm-agreement">
              <div className="sm-agreement-sheet a4-sheet">
                <div className="sm-agreement-brand">
                  <BrandMark logo={profile.logo || session.client?.logo} small />
                  <div>
                    <p className="sm-semibold">{profile.schoolName || session.client?.schoolName}</p>
                    <p className="sm-small">School-specific development agreement</p>
                  </div>
                </div>
                <h3 className="sm-agreement-title">{agreement?.reference || 'GTECH Global School Management Agreement'}</h3>
                <p className="sm-agreement-text">{agreement?.content || 'Gtech Global will build, configure and deploy your customized school platform.'}</p>
                <div className="sm-agreement-list">
                  {(agreement?.scopeIncluded || []).map((item: string) => <p key={item}>• {item}</p>)}
                </div>
                <p className="sm-agreement-text">{agreement?.dataOwnership}</p>
              </div>
              <div className="sm-form-actions sm-actions-end no-print">
                <button type="button" onClick={() => window.print()} className="sm-btn-outline no-print"><FileText className="h-4 w-4" /> Print agreement</button>
              </div>
            </div>
            <div className="sm-form-grid">
              <Field label="Legal name" value={accept.legalName} onChange={(v) => setAccept({ ...accept, legalName: v })} required />
              <Field label="Position" value={accept.position} onChange={(v) => setAccept({ ...accept, position: v })} required />
            </div>
            <label className="sm-checkbox">
              <input type="checkbox" checked={accept.confirmed} onChange={(event) => setAccept({ ...accept, confirmed: event.target.checked })} />
              I confirm that I am authorized to accept this agreement on behalf of the school.
            </label>
            <div className="sm-form-actions sm-actions-between">
              <button type="button" onClick={deleteAccount} disabled={busy} className="sm-btn-ghost">Cancel and delete account</button>
              <button type="submit" disabled={busy} className="sm-btn">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />} Accept agreement
              </button>
            </div>
          </form>
        )}

        {step === 3 && (
          <>
            <section className="sm-card sm-complete">
              <span className="sm-success-icon"><CheckCircle2 className="h-7 w-7" /></span>
              <h2 className="sm-section-title">School Management setup complete</h2>
              <p className="sm-lead">
                Your school profile, website request and agreement have been submitted. Gtech Global will now
                build and deploy your customized school platform.
              </p>
              <div className="sm-grid sm-grid-three sm-credential-grid">
                {[
                  { label: 'School ID', value: integration?.schoolId || session.credentials?.schoolId || session.client?.marketplaceIntegrationId || '' },
                  { label: 'Marketplace API key', value: integration?.apiKey || session.credentials?.apiKey || '' },
                  { label: 'Delivery secret', value: integration?.deliverySecret || session.credentials?.deliverySecret || '' },
                ].map((item) => (
                  <div key={item.label} className="sm-credential">
                    <p className="sm-small">{item.label}</p>
                    <p className="sm-code">{item.value || 'Provisioned'}</p>
                  </div>
                ))}
              </div>
              <p className="sm-small">
                Copy these values into the school backend as GTECH_SCHOOL_ID, GTECH_MARKETPLACE_API_KEY and GTECH_DELIVERY_SECRET.
              </p>
              <div className="sm-form-actions sm-actions-center">
                <Link to="/client-portal" className="sm-btn"><UserRound className="h-4 w-4" /> Open client portal</Link>
                <button onClick={() => refresh()} className="sm-btn-outline"><ShieldCheck className="h-4 w-4" /> Refresh status</button>
              </div>
            </section>

            <section className="sm-card sm-form-card a4-sheet">
              <div className="sm-section-heading">
                <div>
                  <span className="sm-eyebrow sm-eyebrow-blue"><Video className="h-3.5 w-3.5" /> Guideline videos</span>
                  <h2 className="sm-section-title">Setup guides</h2>
                  <p className="sm-muted">Short guides to help your team complete the school setup.</p>
                </div>
              </div>
              <div className="sm-grid sm-grid-three">
                {(config?.guidelineVideos || []).map((video) => {
                  const embedUrl = youtubeEmbedUrl(video.url || '');
                  return (
                    <div key={video.id} className="sm-card-soft">
                      <p className="sm-card-title">{video.title}</p>
                      {video.description && <p className="sm-small">{video.description}</p>}
                      {embedUrl ? (
                        <iframe
                          className="sm-video"
                          style={{ height: 220 }}
                          src={embedUrl}
                          title={video.title}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      ) : video.type === 'file' && video.url ? (
                        <video className="sm-video" controls playsInline preload="metadata" poster={video.posterUrl || undefined}>
                          <source src={video.url} type="video/mp4" />
                        </video>
                      ) : null}
                      {video.url && <a href={video.url} target="_blank" rel="noreferrer" className="sm-btn-outline">Open guideline</a>}
                    </div>
                  );
                })}
              </div>
              {!(config?.guidelineVideos || []).length && <p className="sm-small">No guideline videos have been added yet.</p>}
            </section>

            <section className="sm-card sm-form-card a4-sheet">
              <div className="sm-section-heading">
                <div>
                  <span className="sm-eyebrow sm-eyebrow-blue"><GraduationCap className="h-3.5 w-3.5" /> Class management</span>
                  <h2 className="sm-section-title">Create classes and invite teachers</h2>
                  <p className="sm-muted">Each class gets its own invite link for the head teacher.</p>
                </div>
              </div>
              <form onSubmit={createClass} className="sm-form-grid no-print">
                <Field label="Class name" value={className} onChange={setClassName} placeholder="Primary 1" required />
                <Field label="Arm" value={arm} onChange={setArm} placeholder="A" required />
                <Field label="Level" value={level} onChange={setLevel} placeholder="Primary" />
                <Field label="Head teacher name" value={headTeacherName} onChange={setHeadTeacherName} placeholder="Teacher name" />
                <Field label="Head teacher email" type="email" value={headTeacherEmail} onChange={setHeadTeacherEmail} placeholder="teacher@school.edu.ng" />
                <Field label="Subjects" value={subjects} onChange={setSubjects} placeholder="English, Maths, Science" />
                <div className="sm-field-wide sm-form-actions sm-actions-end">
                  <button type="submit" disabled={busy} className="sm-btn">
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Create class and link
                  </button>
                </div>
              </form>
              <div className="sm-grid sm-grid-three" style={{ marginTop: 24 }}>
                {classes.map((item) => (
                  <section key={item.id} className="sm-credential">
                    <p className="sm-semibold">{item.name}{item.arm ? ` · ${item.arm}` : ''}</p>
                    <p className="sm-small">Head teacher: {item.headTeacherName || 'Not assigned'}{item.headTeacherEmail ? ` · ${item.headTeacherEmail}` : ''}</p>
                    {item.level && <p className="sm-small">Level: {item.level}</p>}
                    {Array.isArray(item.subjects) && item.subjects.length > 0 && <p className="sm-small">Subjects: {item.subjects.join(', ')}</p>}
                    <p className="sm-code">{item.inviteUrl || 'Invite link pending'}</p>
                    <div className="sm-form-actions no-print">
                      <button type="button" onClick={() => copyInvite(item.inviteUrl)} className="sm-btn-outline"><Copy className="h-4 w-4" /> Copy link</button>
                      <button type="button" onClick={() => regenerateLink(item.id)} disabled={busy} className="sm-btn-ghost"><RefreshCw className="h-4 w-4" /> Regenerate link</button>
                    </div>
                  </section>
                ))}
              </div>
              {!classes.length && <p className="sm-small">No classes have been created yet.</p>}
            </section>

            <section className="sm-card sm-form-card a4-sheet">
              <div className="sm-section-heading">
                <div>
                  <span className="sm-eyebrow sm-eyebrow-blue"><UserRound className="h-3.5 w-3.5" /> Parent/student submissions</span>
                  <h2 className="sm-section-title">Submitted class information</h2>
                  <p className="sm-muted">Head teacher and student details received through your invite links.</p>
                </div>
                <button type="button" onClick={() => window.print()} className="sm-btn-outline no-print"><FileText className="h-4 w-4" /> Print form</button>
              </div>
              <div className="sm-grid">
                {submissions.map((submission) => (
                  <section key={submission.id} className="sm-card-soft">
                    <p className="sm-semibold">
                      {submission.schoolName || profile.schoolName || session.client?.schoolName || 'School'} · {submission.className}{submission.arm ? ` ${submission.arm}` : ''}
                    </p>
                    <p className="sm-small">
                      Head teacher: {submission.headTeacher?.fullName || '—'}{submission.headTeacher?.email ? ` · ${submission.headTeacher.email}` : ''}
                    </p>
                    <div style={{ overflowX: 'auto', marginTop: 12 }}>
                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.76rem' }}>
                        <thead>
                          <tr>
                            {['Student', 'Class', 'Arm', 'Gender', 'Date of birth', 'Parent', 'Relationship', 'Parent phone', 'Parent email', 'Address'].map((heading) => (
                              <th key={heading} style={tableCellStyle}>{heading}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {(submission.students || []).map((student: any, index: number) => (
                            <tr key={`${submission.id}-${student.studentName || index}`}>
                              <td style={tableCellStyle}>{student.studentName || '—'}</td>
                              <td style={tableCellStyle}>{student.className || submission.className || '—'}</td>
                              <td style={tableCellStyle}>{student.arm || '—'}</td>
                              <td style={tableCellStyle}>{student.gender || '—'}</td>
                              <td style={tableCellStyle}>{student.dateOfBirth || '—'}</td>
                              <td style={tableCellStyle}>{student.parentName || '—'}</td>
                              <td style={tableCellStyle}>{student.relationship || '—'}</td>
                              <td style={tableCellStyle}>{student.parentPhone || '—'}</td>
                              <td style={tableCellStyle}>{student.parentEmail || '—'}</td>
                              <td style={tableCellStyle}>{student.address || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                ))}
              </div>
              {!submissions.length && <p className="sm-small">No submissions have been received yet.</p>}
            </section>

            <section className="sm-card sm-form-card a4-sheet">
              <div className="sm-section-heading">
                <div>
                  <span className="sm-eyebrow sm-eyebrow-blue"><FileText className="h-3.5 w-3.5" /> Payments/receipts</span>
                  <h2 className="sm-section-title">Payment history</h2>
                  <p className="sm-muted">Download receipts for completed school payments.</p>
                </div>
              </div>
              <div className="sm-grid sm-grid-three">
                {payments.map((payment) => {
                  const paid = ['success', 'paid', 'completed'].includes(String(payment.status || '').toLowerCase());
                  return (
                    <section key={payment.id || payment.reference} className="sm-credential">
                      <p className="sm-semibold">{payment.description || payment.type || 'Payment'}</p>
                      <p className="sm-small">{payment.reference || 'No reference'}</p>
                      <p className="sm-code">₦{Number(payment.amount || 0).toLocaleString('en-NG')}</p>
                      <p className="sm-small">Status: {payment.status || '—'}</p>
                      {paid && (
                        <div className="sm-form-actions no-print">
                          <button type="button" onClick={() => downloadPaymentReceipt(payment)} className="sm-btn-outline"><Download className="h-4 w-4" /> Download receipt</button>
                        </div>
                      )}
                    </section>
                  );
                })}
              </div>
              {!payments.length && <p className="sm-small">No payments have been recorded yet.</p>}
            </section>
          </>
        )}
      </main>
      <ChatBox projectId={session?.project?.id || session?.client?.projectId || session?.projectId} />
    </div>
  );
}
