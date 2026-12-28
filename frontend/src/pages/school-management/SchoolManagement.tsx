import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, Building2, Check, CheckCircle2, ChevronLeft, ChevronRight,
  Copy, Download, Eye, EyeOff, FileText, GraduationCap, Loader2, Mail, Phone,
  PlayCircle, RefreshCw, ShieldCheck, UploadCloud, UserRound, Video, X,
} from 'lucide-react';
import ChatBox from '../../components/ChatBox';
import PhoneField from '../../components/PhoneField';
import SchoolArmsEditor from '../../components/SchoolArmsEditor';
import SchoolLogos from '../../components/SchoolLogos';
import {
  acceptSchoolAgreement, clientApi, clearClientToken, getClientToken,
  getPublicConfig, schoolAgreement, schoolLogin, schoolMe, schoolRegister, setClientToken,
  schoolsApi, type PublicConfig,
} from '../../lib/schools';
import { optimizeLogoImage } from '../../lib/imageOptimize';
import { DEFAULT_PHONE_COUNTRY, PHONE_COUNTRIES, normalizePhoneInput, parseStoredPhone } from '../../lib/phone';
import { MAX_SCHOOL_LOGOS, normalizeSchoolLogos } from '../../lib/schoolLogos';
import { normalizeSchoolArms, pruneArmLogos, validateSchoolArms, type SchoolArm } from '../../lib/schoolArms';
import {
  DEFAULT_PROFILE_COUNTRY, NIGERIAN_STATES, getNigerianLGAs, isNigeria,
  normalizeNigerianLga, normalizeNigerianState,
} from '../../lib/nigeria';
import { customizeServiceTerms, resolveServiceTerms } from '../../lib/serviceTerms';

type Mode = 'signin' | 'signup';

const TITLE_OPTIONS = [
  'Mr.', 'Mrs.', 'Ms.', 'Miss', 'Dr.', 'Prof.', 'Rev.', 'Pastor', 'Bishop',
  'Engr.', 'Arc.', 'Barr.', 'Chief', 'Alhaji', 'Alhaja', 'Hajiya', 'Sir', 'Elder', 'Capt.', 'Col.',
];
const DEFAULT_TITLE = 'Mr.';
const emptyAuthForm = {
  title: DEFAULT_TITLE,
  customTitle: '',
  contactName: '',
  schoolName: '',
  email: '',
  password: '',
  confirmPassword: '',
  phone: '',
  phoneCountry: DEFAULT_PHONE_COUNTRY,
};

function composeTitledName(title: string, name: string): string {
  const cleanName = String(name || '').replace(/\s+/g, ' ').trim();
  const cleanTitle = String(title || '').replace(/\s+/g, ' ').trim();
  if (!cleanName) return '';
  if (!cleanTitle) return cleanName;
  const lowerName = cleanName.toLowerCase();
  const lowerTitle = cleanTitle.toLowerCase();
  const bareTitle = lowerTitle.replace(/[.\s]+$/g, '');
  const alreadyTitled = lowerName === lowerTitle
    || lowerName.startsWith(`${lowerTitle} `)
    || (bareTitle && (lowerName === bareTitle || lowerName.startsWith(`${bareTitle} `) || lowerName.startsWith(`${bareTitle}. `)));
  return alreadyTitled ? cleanName : `${cleanTitle} ${cleanName}`;
}

const COUNTRY_OPTIONS = Array.from(new Set([DEFAULT_PROFILE_COUNTRY, ...PHONE_COUNTRIES.map((country) => country.name)]))
  .sort((a, b) => (a === DEFAULT_PROFILE_COUNTRY ? -1 : b === DEFAULT_PROFILE_COUNTRY ? 1 : a.localeCompare(b)));

function normalizeProfileCountry(value: unknown): string {
  const raw = String(value || '').replace(/\s+/g, ' ').trim();
  if (!raw || raw.toLowerCase() === 'ng') return DEFAULT_PROFILE_COUNTRY;
  return COUNTRY_OPTIONS.find((country) => country.toLowerCase() === raw.toLowerCase()) || raw;
}

function profileFieldsFromData(profileData: any) {
  const clean = { ...(profileData || {}) } as Record<string, any>;
  const legacyAddress = clean.schoolAddress || clean.address || '';
  delete clean.address;
  delete clean.studentCount;
  delete clean.teacherCount;
  delete clean.challenges;
  const country = normalizeProfileCountry(clean.country);
  const rawState = String(clean.state || '').trim();
  const rawLga = String(clean.lga || '').trim();
  return {
    ...clean,
    country,
    state: isNigeria(country) ? normalizeNigerianState(rawState) : rawState,
    lga: isNigeria(country) ? normalizeNigerianLga(rawLga, rawState) : rawLga,
    schoolAddress: String(legacyAddress).trim(),
  };
}

const emptyProfile = {
  schoolName: '', contactName: '', phone: '', schoolEmail: '', schoolPhone: '', schoolPhoneCountry: DEFAULT_PHONE_COUNTRY,
  country: DEFAULT_PROFILE_COUNTRY, state: '', lga: '', schoolAddress: '',
  proprietorRemark: '', vision: '', mission: '', logos: [] as string[], schoolArms: [] as SchoolArm[],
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

function SelectField({ label, value, onChange, options, placeholder, disabled = false, error }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: readonly string[];
  placeholder?: string;
  disabled?: boolean;
  error?: string;
}) {
  const hasValue = options.includes(value);
  return (
    <label className="sm-field">
      <span className="sm-field-label">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        className={`sm-input sm-select${error ? ' sm-input-invalid' : ''}`}
      >
        {placeholder ? <option value="">{placeholder}</option> : null}
        {value && !hasValue ? <option value={value}>{value}</option> : null}
        {options.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
      {error ? <span className="sm-field-error" role="alert">{error}</span> : null}
    </label>
  );
}

function Field({ label, value, onChange, placeholder, type = 'text', required = false, textarea = false, rows = 4, error }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  type?: string;
  required?: boolean;
  textarea?: boolean;
  rows?: number;
  error?: string;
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
          aria-invalid={error ? true : undefined}
          className={`sm-input sm-textarea${error ? ' sm-input-invalid' : ''}`}
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          required={required}
          aria-invalid={error ? true : undefined}
          className={`sm-input${error ? ' sm-input-invalid' : ''}`}
        />
      )}
      {error ? <span className="sm-field-error" role="alert">{error}</span> : null}
    </label>
  );
}

function PasswordField({ label, value, onChange, placeholder, required = false, error }: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  error?: string;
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
          aria-invalid={error ? true : undefined}
          className={`sm-input sm-password-input${error ? ' sm-input-invalid' : ''}`}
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
      {error ? <span className="sm-field-error" role="alert">{error}</span> : null}
    </label>
  );
}

function clearFieldError(
  setErrors: (updater: (current: Record<string, string>) => Record<string, string>) => void,
  field: string,
) {
  setErrors((current) => {
    if (!current[field]) return current;
    const next = { ...current };
    delete next[field];
    return next;
  });
}

function LogoUploadField({ logos, busy, error, onFiles, onRemove, onRemoveAll }: {
  logos: string[];
  busy: boolean;
  error?: string;
  onFiles: (files: File[]) => void;
  onRemove: (index: number) => void;
  onRemoveAll: () => void;
}) {
  const [dragging, setDragging] = useState(false);
  const atLimit = logos.length >= MAX_SCHOOL_LOGOS;
  const takeFiles = (fileList?: FileList | null) => {
    const files = Array.from(fileList || []);
    if (files.length) onFiles(files);
  };
  return (
    <div className="sm-field sm-field-wide">
      <span className="sm-field-label">School logos</span>
      <div
        className={`sm-logo-field${dragging ? ' sm-logo-field-dragging' : ''}${error ? ' sm-logo-field-invalid' : ''}${logos.length ? ' sm-logo-field-ready' : ''}`}
        onDragEnter={(event) => { event.preventDefault(); setDragging(true); }}
        onDragOver={(event) => { event.preventDefault(); }}
        onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragging(false); }}
        onDrop={(event) => { event.preventDefault(); setDragging(false); takeFiles(event.dataTransfer.files); }}
      >
        <div className="sm-logo-preview">
          {busy
            ? <Loader2 className="h-6 w-6 animate-spin" />
            : logos.length
              ? <SchoolLogos logos={logos} size="md" alt="School logo" removable={!busy} onRemove={onRemove} />
              : <UploadCloud className="h-6 w-6" />}
        </div>
        <div className="sm-logo-upload-copy">
          <span className="sm-logo-upload-title">
            {busy
              ? 'Optimizing logos...'
              : logos.length
                ? `${logos.length} ${logos.length === 1 ? 'logo' : 'logos'} ready to use`
                : 'Upload your school logos'}
          </span>
          <span className="sm-logo-upload-hint">
            {busy
              ? 'Resizing and compressing each image to keep it sharp under 100 KB.'
              : logos.length
                ? `${logos.length} of ${MAX_SCHOOL_LOGOS} logos added · each optimized under 100 KB`
                : `PNG, JPG or WEBP. Add up to ${MAX_SCHOOL_LOGOS} logos; each is resized and compressed under 100 KB.`}
          </span>
          <div className="sm-logo-upload-actions">
            <label className={`sm-logo-upload-btn${busy || atLimit ? ' sm-logo-upload-btn-busy' : ''}`}>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                multiple
                disabled={busy || atLimit}
                onChange={(event) => {
                  takeFiles(event.target.files);
                  event.target.value = '';
                }}
              />
              {atLimit ? `Maximum ${MAX_SCHOOL_LOGOS} logos` : logos.length ? 'Add more logos' : 'Choose images'}
            </label>
            {logos.length && !busy ? (
              <button type="button" onClick={onRemoveAll} className="sm-logo-remove-btn">
                {logos.length > 1 ? 'Remove all' : 'Remove'}
              </button>
            ) : null}
          </div>
        </div>
      </div>
      {error ? <span className="sm-field-error" role="alert">{error}</span> : null}
    </div>
  );
}

function BrandMark({ logos, small = false }: { logos?: unknown; small?: boolean }) {
  return <SchoolLogos logos={logos} size={small ? 'sm' : 'lg'} />;
}

function AccountBar({ name, logos, onSignOut }: { name?: string; logos?: unknown; onSignOut?: () => void }) {
  return (
    <header className="sm-app-header">
      <div className="sm-app-header-inner">
        <div className="sm-brand">
          <BrandMark logos={logos} small />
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
  const [form, setForm] = useState({ ...emptyAuthForm });
  const [authErrors, setAuthErrors] = useState<Record<string, string>>({});
  const [logos, setLogos] = useState<string[]>([]);
  const [logoBusy, setLogoBusy] = useState(false);
  const [session, setSession] = useState<any>(null);
  const [welcome, setWelcome] = useState<'signup' | 'signin' | null>(null);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [profile, setProfile] = useState(emptyProfile);
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [profileLogoBusy, setProfileLogoBusy] = useState(false);
  const [site, setSite] = useState(emptySite);
  const [siteErrors, setSiteErrors] = useState<Record<string, string>>({});
  const [agreementErrors, setAgreementErrors] = useState<Record<string, string>>({});
  const [agreement, setAgreement] = useState<any>(null);
  const [integration, setIntegration] = useState<any>(null);
  const [accept, setAccept] = useState({ legalName: '', position: '', confirmed: false });
  const [authChecking, setAuthChecking] = useState(Boolean(getClientToken()));
  const [showTerms, setShowTerms] = useState(false);
  const [termsRead, setTermsRead] = useState(false);
  const [termsParties, setTermsParties] = useState({ schoolName: '', ownerName: '' });
  const termsBodyRef = useRef<HTMLDivElement | null>(null);
  const [classes, setClasses] = useState<any[]>([]);
  const [submissions, setSubmissions] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [className, setClassName] = useState('');
  const [arm, setArm] = useState('');
  const [level, setLevel] = useState('');
  const [classSchoolArmId, setClassSchoolArmId] = useState('');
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
      const profileData = profileDoc?.data || {};
      const profileLogos = normalizeSchoolLogos(profileData.logos, profileData.logo);
      const clientLogos = normalizeSchoolLogos(data.client?.logos, data.client?.logo);
      const profileArms = normalizeSchoolArms(Array.isArray(profileData.schoolArms) ? profileData.schoolArms : data.client?.schoolArms);
      const storedSchoolPhone = parseStoredPhone(profileData.schoolPhone, profileData.schoolPhoneCountry || DEFAULT_PHONE_COUNTRY);
      setProfile((current) => ({
        ...current,
        ...profileFieldsFromData(profileData),
        schoolName: data.client?.schoolName || current.schoolName,
        contactName: data.client?.contactName || current.contactName,
        schoolPhone: storedSchoolPhone.local,
        schoolPhoneCountry: storedSchoolPhone.countryCode,
        logos: profileLogos.length ? profileLogos : clientLogos.length ? clientLogos : current.logos,
        schoolArms: profileArms,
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

  function setAuthField(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    clearFieldError(setAuthErrors, key);
  }

  function signupTitle(): string {
    return form.title === 'Other' ? form.customTitle : form.title;
  }

  function signupFullName(): string {
    return composeTitledName(signupTitle(), form.contactName);
  }

  function setProfileField(key: keyof typeof profile, value: string) {
    setProfile((current) => ({ ...current, [key]: value }));
    clearFieldError(setProfileErrors, key);
  }

  function setAuthPhone(value: string, countryCode: string) {
    setForm((current) => ({ ...current, phone: value, phoneCountry: countryCode }));
    clearFieldError(setAuthErrors, 'phone');
  }

  function setProfilePhone(value: string, countryCode: string) {
    setProfile((current) => ({ ...current, schoolPhone: value, schoolPhoneCountry: countryCode }));
    clearFieldError(setProfileErrors, 'schoolPhone');
  }

  function setProfileCountry(value: string) {
    const country = normalizeProfileCountry(value);
    setProfile((current) => ({
      ...current,
      country,
      state: country === current.country ? current.state : '',
      lga: country === current.country ? current.lga : '',
    }));
    clearFieldError(setProfileErrors, 'country');
    if (country !== profile.country) {
      clearFieldError(setProfileErrors, 'state');
      clearFieldError(setProfileErrors, 'lga');
    }
  }

  function setProfileState(value: string) {
    const state = normalizeNigerianState(value);
    setProfile((current) => {
      const lgas = getNigerianLGAs(state);
      return {
        ...current,
        state,
        lga: lgas.includes(current.lga) ? current.lga : '',
      };
    });
    clearFieldError(setProfileErrors, 'state');
    clearFieldError(setProfileErrors, 'lga');
  }

  function setSiteField(key: 'siteType' | 'brandColors' | 'deliveryWebhookUrl' | 'timeline' | 'notes', value: string) {
    setSite((current) => ({ ...current, [key]: value }));
    clearFieldError(setSiteErrors, key);
  }

  function setAcceptField(key: 'legalName' | 'position', value: string) {
    setAccept((current) => ({ ...current, [key]: value }));
    clearFieldError(setAgreementErrors, key);
  }

  function setAcceptConfirmed(confirmed: boolean) {
    setAccept((current) => ({ ...current, confirmed }));
    clearFieldError(setAgreementErrors, 'confirmed');
  }

  async function optimizeLogoBatch(files: File[]): Promise<string[]> {
    const optimized = await Promise.all(files.map((file) => optimizeLogoImage(file)));
    return optimized.map((item) => item.dataUrl);
  }

  async function handleLogos(files?: File[]) {
    const batch = Array.from(files || []);
    if (!batch.length || logoBusy) return;
    clearFieldError(setAuthErrors, 'logo');
    if (logos.length >= MAX_SCHOOL_LOGOS || logos.length + batch.length > MAX_SCHOOL_LOGOS) {
      setAuthErrors((current) => ({ ...current, logo: `You can upload up to ${MAX_SCHOOL_LOGOS} school logos.` }));
      return;
    }
    setLogoBusy(true);
    try {
      const added = await optimizeLogoBatch(batch);
      setLogos((current) => normalizeSchoolLogos(current, added));
    } catch (err: any) {
      setAuthErrors((current) => ({ ...current, logo: err?.message || 'Could not process the selected logo image.' }));
    } finally {
      setLogoBusy(false);
    }
  }

  function removeLogo(index: number) {
    setLogos((current) => current.filter((_, itemIndex) => itemIndex !== index));
    clearFieldError(setAuthErrors, 'logo');
  }

  function removeAllLogos() {
    setLogos([]);
    clearFieldError(setAuthErrors, 'logo');
  }

  async function handleProfileLogos(files?: File[]) {
    const batch = Array.from(files || []);
    if (!batch.length || profileLogoBusy) return;
    clearFieldError(setProfileErrors, 'logo');
    if (profile.logos.length >= MAX_SCHOOL_LOGOS || profile.logos.length + batch.length > MAX_SCHOOL_LOGOS) {
      setProfileErrors((current) => ({ ...current, logo: `You can upload up to ${MAX_SCHOOL_LOGOS} school logos.` }));
      return;
    }
    setProfileLogoBusy(true);
    try {
      const added = await optimizeLogoBatch(batch);
      setProfile((current) => ({ ...current, logos: normalizeSchoolLogos(current.logos, added) }));
    } catch (err: any) {
      setProfileErrors((current) => ({ ...current, logo: err?.message || 'Could not process the selected logo image.' }));
    } finally {
      setProfileLogoBusy(false);
    }
  }

  function removeProfileLogo(index: number) {
    setProfile((current) => {
      const removed = current.logos[index];
      const logos = current.logos.filter((_, itemIndex) => itemIndex !== index);
      return {
        ...current,
        logos,
        schoolArms: removed ? pruneArmLogos(current.schoolArms, [removed], logos) : current.schoolArms,
      };
    });
    clearFieldError(setProfileErrors, 'logo');
  }

  function removeAllProfileLogos() {
    setProfile((current) => ({
      ...current,
      logos: [],
      schoolArms: pruneArmLogos(current.schoolArms, current.logos, []),
    }));
    clearFieldError(setProfileErrors, 'logo');
  }

  function setProfileArms(next: SchoolArm[]) {
    setProfile((current) => ({ ...current, schoolArms: next }));
    setProfileErrors((current) => {
      const updated = { ...current };
      delete updated.arms;
      for (const key of Object.keys(updated)) {
        if (key.startsWith('arm:')) delete updated[key];
      }
      return updated;
    });
  }

  function applyAuthServerError(message: string, closeTermsModal = false) {
    const trimmed = message.trim() || 'Unable to continue.';
    let mapped: Record<string, string> = {};
    if (/invalid email or password/i.test(trimmed)) mapped = { password: 'Incorrect email or password.' };
    else if (/valid email|already exists/i.test(trimmed)) mapped = { email: trimmed };
    else if (/password/i.test(trimmed)) mapped = { password: trimmed };
    else if (/phone|whatsapp/i.test(trimmed)) mapped = { phone: trimmed };
    else if (/logo|image/i.test(trimmed)) mapped = { logo: trimmed };
    else if (/full name|administrator/i.test(trimmed)) mapped = { contactName: trimmed };
    else if (/school name/i.test(trimmed)) mapped = { schoolName: trimmed };
    if (Object.keys(mapped).length) {
      setAuthErrors((current) => ({ ...current, ...mapped }));
      if (closeTermsModal) {
        setShowTerms(false);
        setTermsRead(false);
      }
      return;
    }
    setError(trimmed);
  }

  function validateAuth(): Record<string, string> {
    const next: Record<string, string> = {};
    const email = form.email.trim();
    if (!email) next.email = 'Enter your email address.';
    else if (!/^\S+@\S+\.\S+$/.test(email)) next.email = 'Enter a valid email address.';
    if (!form.password) next.password = 'Enter your password.';
    else if (mode === 'signup' && form.password.length < 8) next.password = 'Password less than 8 characters minimum.';
    else if (mode === 'signup' && !/\d/.test(form.password)) next.password = 'Password must have at least a number.';
    if (mode === 'signup') {
      if (!form.title.trim()) next.title = 'Select your title.';
      else if (form.title === 'Other' && !form.customTitle.trim()) next.title = 'Enter your title.';
      if (!form.contactName.trim()) next.contactName = "Enter the administrator's full name.";
      if (!form.schoolName.trim()) next.schoolName = 'Enter the school name.';
      const authPhone = normalizePhoneInput(form.phone, form.phoneCountry);
      if (!form.phone.trim()) next.phone = 'Enter a phone number.';
      else if (!authPhone.valid) next.phone = 'Enter a valid phone number. WhatsApp is preferred.';
      if (!form.confirmPassword) next.confirmPassword = 'Confirm your password.';
      else if (form.password !== form.confirmPassword) next.confirmPassword = 'Passwords do not match.';
      if (logoBusy) next.logo = 'Wait for the logo to finish optimizing.';
    }
    return next;
  }

  function applySession(data: any, options: { welcome: 'signup' | 'signin'; contactName?: string; schoolName?: string; logos?: string[] }) {
    setClientToken(data.token);
    window.dispatchEvent(new Event('school-auth-changed'));
    setSession(data);
    setAgreement(data.agreement || null);
    setWelcome(options.welcome);
    navigate('/school-management');
    const profileDoc = (data.onboarding || []).find((d: any) => d.section === 'school_profile');
    const profileData = profileDoc?.data || {};
    const profileLogos = normalizeSchoolLogos(profileData.logos, profileData.logo);
    const clientLogos = normalizeSchoolLogos(data.client?.logos, data.client?.logo, options.logos);
    const profileArms = normalizeSchoolArms(Array.isArray(profileData.schoolArms) ? profileData.schoolArms : data.client?.schoolArms);
    const storedSchoolPhone = parseStoredPhone(profileData.schoolPhone, profileData.schoolPhoneCountry || DEFAULT_PHONE_COUNTRY);
    setProfile((current) => ({
      ...current,
      ...profileFieldsFromData(profileData),
      schoolName: data.client?.schoolName || options.schoolName || current.schoolName,
      contactName: data.client?.contactName || options.contactName || current.contactName,
      schoolPhone: storedSchoolPhone.local,
      schoolPhoneCountry: storedSchoolPhone.countryCode,
      logos: profileLogos.length ? profileLogos : clientLogos.length ? clientLogos : current.logos,
      schoolArms: profileArms,
    }));
    setStep(progressFor(data));
    setForm({ ...emptyAuthForm });
    setAuthErrors({});
    setTermsParties({ schoolName: '', ownerName: '' });
    setLogos([]);
    setLogoBusy(false);
    setProfileErrors({});
    setProfileLogoBusy(false);
    setShowTerms(false);
    setTermsRead(false);
  }

  async function submitAuth(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    const next = validateAuth();
    setAuthErrors(next);
    if (Object.keys(next).length) return;
    if (mode === 'signup') {
      setTermsParties({ schoolName: form.schoolName.trim(), ownerName: signupFullName() });
      setTermsRead(false);
      setShowTerms(true);
      return;
    }
    setBusy(true);
    try {
      const data = await schoolLogin(form.email.trim(), form.password);
      applySession(data, { welcome: 'signin' });
    } catch (err: any) {
      applyAuthServerError(err.message || 'Unable to continue.');
    } finally {
      setBusy(false);
    }
  }

  async function completeSignup() {
    if (!termsRead || busy) return;
    setBusy(true);
    setError('');
    try {
      const fullName = signupFullName();
      const schoolName = form.schoolName.trim();
      const selectedLogos = normalizeSchoolLogos(logos);
      const signupPhone = normalizePhoneInput(form.phone, form.phoneCountry);
      const data = await schoolRegister({
        contactName: fullName,
        schoolName,
        email: form.email,
        password: form.password,
        phone: signupPhone.e164,
        phoneCountry: signupPhone.countryCode,
        logos: selectedLogos,
        termsAccepted: true,
      });
      applySession(data, {
        welcome: 'signup',
        contactName: fullName,
        schoolName,
        logos: selectedLogos,
      });
    } catch (err: any) {
      applyAuthServerError(err.message || 'Unable to continue.', true);
    } finally {
      setBusy(false);
    }
  }

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault();
    const errors: Record<string, string> = {};
    const schoolName = profile.schoolName.trim();
    const contactName = profile.contactName.trim();
    const profileLogos = normalizeSchoolLogos(profile.logos);
    if (!schoolName) errors.schoolName = 'Enter the school name.';
    if (!contactName) errors.contactName = "Enter the administrator's name.";
    if (profile.schoolEmail.trim() && !/^\S+@\S+\.\S+$/.test(profile.schoolEmail.trim())) errors.schoolEmail = 'Enter a valid school email address.';
    const schoolPhone = normalizePhoneInput(profile.schoolPhone, profile.schoolPhoneCountry);
    if (profile.schoolPhone.trim() && !schoolPhone.valid) errors.schoolPhone = 'Enter a valid school phone number.';
    if (profileLogoBusy) errors.logo = 'Wait for the logo to finish optimizing.';
    const armValidation = validateSchoolArms(profile.schoolArms, schoolName, profileLogos);
    if (armValidation.general) errors.arms = armValidation.general;
    for (const [armId, message] of Object.entries(armValidation.byId)) errors[`arm:${armId}`] = message;
    setProfileErrors(errors);
    if (Object.keys(errors).length) return;
    setBusy(true);
    setError('');
    try {
      const profileArms = normalizeSchoolArms(profile.schoolArms);
      const country = normalizeProfileCountry(profile.country);
      const state = isNigeria(country) ? normalizeNigerianState(profile.state) : profile.state.trim();
      const lga = isNigeria(country) ? normalizeNigerianLga(profile.lga, state) : profile.lga.trim();
      await clientApi.saveOnboarding('school_profile', {
        ...profile,
        country,
        state,
        lga,
        schoolAddress: profile.schoolAddress.trim(),
        schoolName,
        contactName,
        schoolPhone: schoolPhone.valid ? schoolPhone.e164 : '',
        schoolPhoneCountry: schoolPhone.countryCode,
        logos: profileLogos,
        logo: profileLogos[0] || '',
        schoolArms: profileArms,
      }, true);
      await clientApi.updateSchoolName(schoolName);
      const data = await refresh();
      setStep(Math.max(1, progressFor(data || session)));
    } catch (err: any) {
      const message = err.message || 'Could not save school profile.';
      if (/arm|this school's uploaded logos/i.test(message)) {
        setProfileErrors((current) => ({ ...current, arms: message }));
      } else {
        setError(message);
      }
    } finally {
      setBusy(false);
    }
  }

  async function saveSite(event: React.FormEvent) {
    event.preventDefault();
    const errors: Record<string, string> = {};
    const webhook = site.deliveryWebhookUrl.trim();
    if (webhook) {
      try {
        const parsed = new URL(webhook);
        if (!['http:', 'https:'].includes(parsed.protocol)) throw new Error('Unsupported protocol');
      } catch {
        errors.deliveryWebhookUrl = 'Enter a full URL starting with http:// or https://';
      }
    }
    setSiteErrors(errors);
    if (Object.keys(errors).length) return;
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
    const errors: Record<string, string> = {};
    if (!accept.legalName.trim()) errors.legalName = 'Enter the legal name of the person accepting.';
    if (!accept.position.trim()) errors.position = 'Enter your position in the school.';
    if (!accept.confirmed) errors.confirmed = 'Confirm that you are authorized to accept this agreement.';
    setAgreementErrors(errors);
    if (Object.keys(errors).length) return;
    setBusy(true);
    setError('');
    try {
      await acceptSchoolAgreement({ ...accept, legalName: accept.legalName.trim(), position: accept.position.trim() });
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

  function selectClassSchoolArm(id: string) {
    setClassSchoolArmId(id);
    const selectedArm = profile.schoolArms.find((item) => item.id === id);
    if (selectedArm) setLevel(selectedArm.level);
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
      const selectedSchoolArm = profile.schoolArms.find((item) => item.id === classSchoolArmId);
      await schoolsApi.createClass({
        name: className.trim(),
        arm: arm.trim(),
        level: level.trim() || selectedSchoolArm?.level || '',
        schoolArmId: selectedSchoolArm?.id || undefined,
        headTeacherName: headTeacherName.trim(),
        headTeacherEmail: headTeacherEmail.trim(),
        subjects,
      });
      setClassName('');
      setArm('');
      setLevel('');
      setClassSchoolArmId('');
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
    setAuthErrors({});
    setProfileErrors({});
    setSiteErrors({});
    setAgreementErrors({});
    setLogos([]);
    setProfile((current) => ({ ...current, logos: [], schoolArms: [] }));
    setLogoBusy(false);
    setProfileLogoBusy(false);
    setShowTerms(false);
    setClasses([]);
    setSubmissions([]);
    setPayments([]);
    setClassName('');
    setArm('');
    setLevel('');
    setClassSchoolArmId('');
    setHeadTeacherName('');
    setHeadTeacherEmail('');
    setSubjects('');
  }

  function openAuth(target: 'onboard' | 'login') {
    setError('');
    setAuthErrors({});
    setLaunching(target);
    window.setTimeout(() => navigate(`/school-management/${target}`), 300);
  }

  function closeTerms() {
    if (busy) return;
    setShowTerms(false);
    setTermsRead(false);
    setTermsParties({ schoolName: '', ownerName: '' });
    setError('');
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
    return resolveServiceTerms(config?.terms || '');
  }

  function termsSchoolName() {
    return termsParties.schoolName || form.schoolName.trim() || 'The School';
  }

  function termsOwnerName() {
    return termsParties.ownerName || signupFullName() || 'School Administrator';
  }

  function getCustomizedTerms() {
    return customizeServiceTerms(getTermsText(), termsSchoolName(), termsOwnerName());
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
      if (line === 'ACCEPTANCE AND ACKNOWLEDGEMENT') {
        flushList(`l-${idx}`);
        blocks.push(<h3 key={`h-${idx}`} className="sm-terms-heading">{line}</h3>);
        return;
      }
      if (/^\d+\.\s+[A-Z0-9]/.test(line) && line === line.toUpperCase()) {
        flushList(`l-${idx}`);
        blocks.push(<h3 key={`h-${idx}`} className="sm-terms-heading">{line}</h3>);
        return;
      }
      if (/^\d+\.\d+\s+/.test(line)) {
        flushList(`l-${idx}`);
        blocks.push(<h4 key={`h3-${idx}`} className="sm-terms-subheading">{line}</h4>);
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
    const termsText = getCustomizedTerms();
    const issuedAt = new Date().toLocaleString();
    const adminName = termsOwnerName();
    const schoolName = termsSchoolName();
    const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const inline = (s: string) => escape(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    const body = termsText.split(/\r?\n/).map((raw) => {
      const line = raw.trim();
      if (!line) return '<div class="sp"></div>';
      if (line.startsWith('## ')) return `<h2>${escape(line.replace(/^##\s+/, '').replace(/\*\*/g, ''))}</h2>`;
      if (line.startsWith('### ')) return `<h3>${escape(line.replace(/^###\s+/, '').replace(/\*\*/g, ''))}</h3>`;
      if (line === 'ACCEPTANCE AND ACKNOWLEDGEMENT') return `<h2>${escape(line)}</h2>`;
      if (/^\d+\.\s+[A-Z0-9]/.test(line) && line === line.toUpperCase()) return `<h2>${escape(line)}</h2>`;
      if (/^\d+\.\d+\s+/.test(line)) return `<h3>${escape(line)}</h3>`;
      if (/^\d+\.\s/.test(line)) return `<p class="li bullet"><span>&bull;</span><span>${inline(line.replace(/^\d+\.\s+/, '').trim())}</span></p>`;
      if (line.startsWith('- ')) return `<p class="li bullet"><span>&bull;</span><span>${inline(line.slice(2))}</span></p>`;
      if (line === 'Gtech Global') return `<p class="sig-name">${escape(line)}</p>`;
      if (line === 'School Website and Management System Services') return `<p class="sig-sub">${escape(line)}</p>`;
      return `<p>${inline(line)}</p>`;
    }).join('');
    const signatures = `<div class="signatories">
      <div class="signatory"><div class="sig-script">${escape(adminName)}</div><div class="sig-line"></div><div class="sig-name2">${escape(adminName)}</div><div class="sig-meta">Owner / Administrator · ${escape(schoolName)}</div></div>
      <div class="signatory"><div class="sig-script">Gtech Global</div><div class="sig-line"></div><div class="sig-name2">Gtech Global</div><div class="sig-meta">Gtech Global</div></div>
    </div>
    <p class="sig-date">Date signed: ${escape(issuedAt)}</p>`;
    const html = `<!doctype html><html><head><meta charset="utf-8"/><title>Gtech Global School Service Terms</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Great+Vibes&display=swap" rel="stylesheet">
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
  .signatories{display:flex;gap:36px;margin-top:26px;padding-top:16px;border-top:1px solid #dce6f7}
  .signatory{flex:1}
  .sig-script{font-family:'Great Vibes','Edwardian Script ITC','Palace Script MT','Brush Script MT',cursive;font-size:25pt;font-weight:400;color:#12213c;line-height:1.2;min-height:38px}
  .sig-line{height:1px;background:#9fb3d1;margin:6px 0 5px}
  .sig-name2{font-weight:700;color:#12213c;font-size:10.5pt}
  .sig-meta{color:#5c6f8f;font-size:9pt}
  .sig-date{margin-top:12px;color:#344766;font-size:9.5pt;font-weight:700}
  .foot{margin-top:18px;padding-top:10px;border-top:1px solid #dce6f7;color:#7b8aa3;font-size:9pt}
  strong{color:#12213c}
</style></head><body>
  <div class="head"><h1>SCHOOL WEBSITE &amp; MANAGEMENT SYSTEM</h1><h1 class="accent">SERVICE TERMS</h1>
  <p class="meta">Gtech Global &nbsp;|&nbsp; gtechglobal.dev@gmail.com &nbsp;|&nbsp; +2347054867749</p>
  <p class="issued">Prepared for: ${escape(schoolName)} &middot; Owner/Administrator: ${escape(adminName)}</p>
  <p class="issued">Date &amp; time: ${escape(issuedAt)}</p></div>
  <div class="rule"></div>
  ${body}
  ${signatures}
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
    const printWhenReady = () => {
      const win = iframe.contentWindow;
      if (!win || done) return;
      const fonts = win.document.fonts;
      if (fonts?.ready) fonts.ready.then(triggerPrint).catch(triggerPrint);
      else triggerPrint();
    };
    iframe.onload = printWhenReady;
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => { if (!done) printWhenReady(); }, 700);
  }

  const schoolLogos = normalizeSchoolLogos(session?.client?.logos, session?.client?.logo);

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
                ? 'Your title, name, logos and school name will be used on your customized agreement.'
                : 'Welcome back. Sign in to continue your onboarding.'}
            </p>
          </div>
        </div>

        <form onSubmit={submitAuth} noValidate className="sm-form-grid">
          {mode === 'signup' ? (
            <>
              <div className="sm-field-wide">
                <div className={`sm-name-grid${form.title === 'Other' ? ' sm-name-grid-custom' : ''}`}>
                  <label className="sm-field">
                    <span className="sm-field-label">Title *</span>
                    <select
                      value={form.title}
                      onChange={(event) => setAuthField('title', event.target.value)}
                      className="sm-input sm-select"
                      aria-label="Title"
                    >
                      {TITLE_OPTIONS.map((title) => <option key={title} value={title}>{title}</option>)}
                      <option value="Other">Other</option>
                    </select>
                  </label>
                  {form.title === 'Other' ? (
                    <Field
                      label="Your title"
                      value={form.customTitle}
                      onChange={(v) => setAuthField('customTitle', v)}
                      placeholder="Enter title"
                      required
                      error={authErrors.title}
                    />
                  ) : null}
                  <Field
                    label="Your full name"
                    value={form.contactName}
                    onChange={(v) => setAuthField('contactName', v)}
                    placeholder="Administrator name"
                    required
                    error={authErrors.contactName}
                  />
                </div>
              </div>
              <Field label="School name" value={form.schoolName} onChange={(v) => setAuthField('schoolName', v)} placeholder="Your school's name" required error={authErrors.schoolName} />
              <PhoneField
                label="Phone number (WhatsApp preferred)"
                value={form.phone}
                country={form.phoneCountry}
                onChange={setAuthPhone}
                required
                error={authErrors.phone}
              />
              <div className="sm-field-wide">
                <Field label="Email address" type="email" value={form.email} onChange={(v) => setAuthField('email', v)} placeholder="admin@school.edu.ng" required error={authErrors.email} />
              </div>
            </>
          ) : (
            <Field label="Email address" type="email" value={form.email} onChange={(v) => setAuthField('email', v)} placeholder="admin@school.edu.ng" required error={authErrors.email} />
          )}
          {mode === 'signup' && (
            <LogoUploadField logos={logos} busy={logoBusy} error={authErrors.logo} onFiles={handleLogos} onRemove={removeLogo} onRemoveAll={removeAllLogos} />
          )}
          <PasswordField
            label="Password"
            value={form.password}
            onChange={(v) => {
              setAuthField('password', v);
              if (authErrors.confirmPassword) clearFieldError(setAuthErrors, 'confirmPassword');
            }}
            placeholder="8+ characters with a number"
            required
            error={authErrors.password}
          />
          {mode === 'signup' && <PasswordField label="Confirm password" value={form.confirmPassword} onChange={(v) => setAuthField('confirmPassword', v)} placeholder="Re-enter password" required error={authErrors.confirmPassword} />}
          {error && <p className="sm-error sm-field-wide" role="alert">{error}</p>}
          <div className="sm-field-wide sm-form-actions">
            <button type="submit" disabled={busy || logoBusy} className="sm-btn">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
              {mode === 'signup' ? 'Create account and continue' : 'Sign in to dashboard'}
            </button>
          </div>
        </form>
      </section>
    );

    const tos = getCustomizedTerms();
    const termsSchool = termsSchoolName();
    const termsOwner = termsOwnerName();
    const signDate = new Date().toLocaleDateString();
    const termsModal = showTerms ? (
      <div className="sm-modal" role="dialog" aria-modal="true" aria-label="Terms of service">
        <button type="button" className="sm-modal-backdrop" aria-label="Close" onClick={closeTerms} />
        <div className="sm-modal-card">
          <div className="sm-modal-head">
            <div className="sm-modal-head-copy">
              <span className="sm-eyebrow sm-eyebrow-blue">Before creating your account</span>
              <h2 className="sm-modal-title">School Website &amp; Management System Service Terms</h2>
              <p className="sm-modal-sub">
                Read the terms prepared for {termsSchool}, then scroll to the end to review and sign your acceptance.
              </p>
            </div>
            <button type="button" className="sm-modal-close" onClick={closeTerms} aria-label="Close" disabled={busy}><X className="h-4 w-4" /></button>
          </div>
          <div className="sm-terms-body" ref={termsBodyRef} onScroll={onTermsScroll}>
            <div className="sm-terms-doc">
              <p className="sm-terms-meta">Prepared for: {termsSchool} &middot; Owner/Administrator: {termsOwner}</p>
              <p className="sm-terms-meta">Date &amp; time: {new Date().toLocaleString()}</p>
              {renderTermsBlocks(tos)}
              <div className="sm-signatories">
                <div className="sm-signatory">
                  <span className="sm-signatory-label">For and on behalf of {termsSchool}</span>
                  <span className="sm-signatory-script">{termsOwner}</span>
                  <span className="sm-signatory-line" />
                  <span className="sm-signatory-name">{termsOwner}</span>
                  <span className="sm-signatory-meta">Owner / Administrator &middot; {termsSchool}</span>
                </div>
                <div className="sm-signatory">
                  <span className="sm-signatory-label">For Gtech Global</span>
                  <span className="sm-signatory-script">Gtech Global</span>
                  <span className="sm-signatory-line" />
                  <span className="sm-signatory-name">Gtech Global</span>
                  <span className="sm-signatory-meta">Gtech Global</span>
                </div>
              </div>
              <p className="sm-signatory-date">Date signed: {signDate} &middot; Your electronic signature and this signed document will be recorded with your account.</p>
            </div>
          </div>
          {error && <p className="sm-error sm-modal-error">{error}</p>}
          <div className="sm-modal-actions">
            <p className="sm-modal-status sm-small">{termsRead ? 'You have reached the end. Sign to create your account.' : 'Scroll through the terms and signatures to continue.'}</p>
            <div className="sm-modal-btn-row">
              <button type="button" className="sm-btn-outline sm-btn-sm sm-modal-btn" onClick={downloadTermsPdf}><Download className="h-4 w-4" /> Download PDF</button>
              <button type="button" className="sm-btn-outline sm-btn-sm sm-modal-btn" onClick={closeTerms} disabled={busy}>Decline</button>
              <button type="button" className="sm-btn sm-btn-sm sm-modal-btn" disabled={!termsRead || busy} onClick={completeSignup}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                {busy ? 'Creating account...' : 'Sign & create account'}
              </button>
            </div>
          </div>
        </div>
      </div>
    ) : null;

    if (initialMode) {
      return (
        <div className="sm-root">
          <main className="sm-shell sm-auth-page">
            <button type="button" onClick={() => navigate('/school-management')} className="sm-back-link">
              <ArrowLeft className="h-4 w-4" /> Back to onboarding
            </button>
            {authCard}
          </main>
          {termsModal}
        </div>
      );
    }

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
              {onboardingVideo?.description || 'A quick demo of our school management System'}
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

        {termsModal}
      </div>
    );
  }

  if (welcome) {
    const contactName = session.client?.contactName || session.client?.email || 'there';
    const schoolName = session.client?.schoolName || 'your school';
    return (
      <div className="sm-root">
        <AccountBar name={session.client?.schoolName} logos={schoolLogos} onSignOut={signOut} />
        <main className="sm-shell sm-dashboard sm-shell-with-header">
          <section className="sm-card sm-dashboard-hero">
            <div className="sm-dashboard-brand">
              <BrandMark logos={schoolLogos} />
              <div className="sm-welcome-copy">
                <span className="sm-eyebrow sm-eyebrow-blue">Welcome</span>
                <h1 className="sm-section-title sm-welcome-system-title">Gtech Global School Management Onboarding System</h1>
                <div className="sm-welcome-meta">
                  <p className="sm-welcome-meta-row"><span className="sm-welcome-meta-label">Client</span><span className="sm-welcome-meta-value">{contactName}</span></p>
                  <p className="sm-welcome-meta-row"><span className="sm-welcome-meta-label">School</span><span className="sm-welcome-meta-value">{schoolName}</span></p>
                </div>
                <p className="sm-lead sm-welcome-note">
                  {session.agreement?.status === 'accepted'
                    ? 'Your service terms are signed. We will guide you through the rest step by step.'
                    : 'We will guide you step by step. Please review the service terms when you continue.'}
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
              { icon: Building2, title: 'School profile', text: 'Confirm your school name, logos, address, vision and mission.' },
              { icon: GraduationCap, title: 'Platform request', text: 'Tell us about pages, branding and delivery preferences.' },
              { icon: FileText, title: 'TOS agreement', text: session.agreement?.status === 'accepted' ? 'Reviewed and signed when you created your account.' : 'Review and accept your customized development agreement.' },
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
      <AccountBar name={session.client?.schoolName} logos={schoolLogos} onSignOut={signOut} />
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
          <form onSubmit={saveProfile} noValidate className="sm-card sm-form-card">
            <div className="sm-section-heading">
              <div>
                <span className="sm-eyebrow sm-eyebrow-blue">Step 1</span>
                <h2 className="sm-section-title">School profile</h2>
                <p className="sm-muted">These details customize your agreement and platform.</p>
              </div>
              <Building2 className="h-6 w-6" />
            </div>
            <div className="sm-form-grid">
              <LogoUploadField
                logos={profile.logos}
                busy={profileLogoBusy}
                error={profileErrors.logo}
                onFiles={handleProfileLogos}
                onRemove={removeProfileLogo}
                onRemoveAll={removeAllProfileLogos}
              />
              <SchoolArmsEditor
                arms={profile.schoolArms}
                logos={profile.logos}
                busy={busy || profileLogoBusy}
                error={profileErrors.arms}
                errors={Object.fromEntries(
                  Object.entries(profileErrors)
                    .filter(([key]) => key.startsWith('arm:'))
                    .map(([key, value]) => [key.slice(4), value]),
                )}
                onChange={setProfileArms}
              />
              <Field label="School name" value={profile.schoolName} onChange={(v) => setProfileField('schoolName', v)} required error={profileErrors.schoolName} />
              <Field label="Administrator name" value={profile.contactName} onChange={(v) => setProfileField('contactName', v)} required error={profileErrors.contactName} />
              <Field label="School email" type="email" value={profile.schoolEmail} onChange={(v) => setProfileField('schoolEmail', v)} error={profileErrors.schoolEmail} />
              <PhoneField label="School phone" value={profile.schoolPhone} country={profile.schoolPhoneCountry} onChange={setProfilePhone} error={profileErrors.schoolPhone} />
              <SelectField label="Country of Residence" value={profile.country} onChange={setProfileCountry} options={COUNTRY_OPTIONS} error={profileErrors.country} />
              {isNigeria(profile.country) ? (
                <>
                  <SelectField label="State" value={profile.state} onChange={setProfileState} options={NIGERIAN_STATES} placeholder="Select state" error={profileErrors.state} />
                  <SelectField label="LGA" value={profile.lga} onChange={(v) => setProfileField('lga', v)} options={getNigerianLGAs(profile.state)} placeholder={profile.state ? 'Select LGA' : 'Select state first'} disabled={!profile.state} error={profileErrors.lga} />
                </>
              ) : (
                <>
                  <Field label="State / Province" value={profile.state} onChange={(v) => setProfileField('state', v)} error={profileErrors.state} />
                  <Field label="LGA / Local Government" value={profile.lga} onChange={(v) => setProfileField('lga', v)} error={profileErrors.lga} />
                </>
              )}
              <Field label="School Address" value={profile.schoolAddress} onChange={(v) => setProfileField('schoolAddress', v)} error={profileErrors.schoolAddress} />
              <Field label="Proprietor welcome remark" value={profile.proprietorRemark} onChange={(v) => setProfileField('proprietorRemark', v)} placeholder="Optional welcome message for your school community" textarea rows={3} />
              <Field label="School vision" value={profile.vision} onChange={(v) => setProfileField('vision', v)} textarea rows={3} />
              <Field label="School mission" value={profile.mission} onChange={(v) => setProfileField('mission', v)} textarea rows={3} />
            </div>
            <div className="sm-form-actions sm-actions-end">
              <button type="submit" disabled={busy || profileLogoBusy} className="sm-btn">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChevronRight className="h-4 w-4" />} Save and continue
              </button>
            </div>
          </form>
        )}

        {step === 1 && (
          <form onSubmit={saveSite} noValidate className="sm-card sm-form-card">
            <div className="sm-section-heading">
              <div>
                <span className="sm-eyebrow sm-eyebrow-blue">Step 2</span>
                <h2 className="sm-section-title">Website & customization request</h2>
                <p className="sm-muted">Tell us how your school platform should look and work.</p>
              </div>
              <GraduationCap className="h-6 w-6" />
            </div>
            <div className="sm-form-grid">
              <Field label="Platform type" value={site.siteType} onChange={(v) => setSiteField('siteType', v)} />
              <Field label="Brand colors" value={site.brandColors} onChange={(v) => setSiteField('brandColors', v)} placeholder="Green and gold" />
              <Field label="Preferred timeline" value={site.timeline} onChange={(v) => setSiteField('timeline', v)} placeholder="Before next term" />
              <Field label="PIN delivery webhook" value={site.deliveryWebhookUrl} onChange={(v) => setSiteField('deliveryWebhookUrl', v)} placeholder="https://school.example.com/api/result-pins/gtech-delivery" error={siteErrors.deliveryWebhookUrl} />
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
              <Field label="Additional notes" value={site.notes} onChange={(v) => setSiteField('notes', v)} placeholder="Any modules, pages or changes you want..." textarea rows={4} />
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
          <form onSubmit={submitAgreement} noValidate className="sm-card sm-form-card">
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
                  <BrandMark logos={profile.logos.length ? profile.logos : schoolLogos} small />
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
              <Field label="Legal name" value={accept.legalName} onChange={(v) => setAcceptField('legalName', v)} required error={agreementErrors.legalName} />
              <Field label="Position" value={accept.position} onChange={(v) => setAcceptField('position', v)} required error={agreementErrors.position} />
            </div>
            <label className="sm-checkbox">
              <input type="checkbox" checked={accept.confirmed} onChange={(event) => setAcceptConfirmed(event.target.checked)} />
              I confirm that I am authorized to accept this agreement on behalf of the school.
            </label>
            {agreementErrors.confirmed ? <p className="sm-field-error sm-checkbox-error" role="alert">{agreementErrors.confirmed}</p> : null}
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
                <label className="sm-field">
                  <span className="sm-field-label">School arm</span>
                  <select className="sm-input sm-select" value={classSchoolArmId} onChange={(event) => selectClassSchoolArm(event.target.value)}>
                    <option value="">Not arm-specific</option>
                    {profile.schoolArms.map((item) => (
                      <option key={item.id} value={item.id}>{item.name} - {item.level}</option>
                    ))}
                  </select>
                </label>
                <Field label="Section (arm)" value={arm} onChange={setArm} placeholder="A" required />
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
                    <p className="sm-semibold">{item.name}{item.arm ? ` A� ${item.arm}` : ''}</p>
                    {item.schoolArm ? (
                      <div className="sm-arm-inline">
                        <SchoolLogos logos={item.schoolArm.logos} size="sm" alt={`${item.schoolArm.name} logo`} />
                        <span>{item.schoolArm.name} ({item.schoolArm.level})</span>
                      </div>
                    ) : null}
                    <p className="sm-small">Head teacher: {item.headTeacherName || 'Not assigned'}{item.headTeacherEmail ? ` A� ${item.headTeacherEmail}` : ''}</p>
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
                    {submission.schoolArm ? (
                      <div className="sm-arm-badge">
                        <SchoolLogos logos={submission.schoolArm.logos} size="sm" alt={`${submission.schoolArm.name} logo`} />
                        <span>{submission.schoolArm.name} ({submission.schoolArm.level})</span>
                      </div>
                    ) : null}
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
