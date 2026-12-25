import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import './index.css';
import './extra.css';
import { S, SINDHI_TAGS } from './sindhi';
import { showAlert, askConfirm, askText } from './dialog';
import { tr, lang, LANGS, setLang } from './lang';
import { buildDetails } from './details';
import { orderISO } from './report';
import { syncReminders } from './notifications';
import { shareMeasurementImage } from './shareImage';
import { exportBackupFile, readBackupFile, saveAutomaticBackup } from './fileBackup';
import { loadCustomers, syncCustomers } from './db';
import {
  loadProfile,
  saveProfile,
  normalizeProfile,
  validateProfile,
  DEFAULT_TAGLINE,
  LEGACY_SHOP_NAME,
} from './profile';
import { TRIAL_LIMIT, LOCK_EDITS_AT_LIMIT, getLicense, tryUnlock } from './license';
import {
  num,
  rs,
  calcAccount,
  sumAccounts,
  latestPayment,
  receivedOnDate,
  receivedInMonth,
  buildPhoneUrl,
  reminderText,
  PAY_METHODS,
} from './accounts';
import { customersOfMonth, downloadMonthlyCsv, printReport } from './report';
import { shareReceiptImage } from './receiptImage';
import { monthLabel, currentMonthKey, fmtDate } from './dates';

const TAGS_KEY = 'tailor_register_custom_tags_v1';

const loadTags = () => {
  try {
    const v = JSON.parse(localStorage.getItem(TAGS_KEY));
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
};

const splitLine = (line) => line.split('،').map((t) => t.trim()).filter(Boolean);
const hasTag = (notes, tag) => String(notes || '').split('\n').some((l) => splitLine(l).includes(tag));

const COMMON_TAGS = ['ڊبل پٽي', 'فوري آرڊر', 'سادو سوٽ', 'لوز فٽ', 'سلم فٽ', 'ڪپڙو گراهڪ جو', 'شادي جو سوٽ', 'عيد آرڊر', 'ٻيهر چيڪ ڪريو'];

function QuickTags({ notes, onChange }) {
  const [custom, setCustom] = useState(loadTags);
  const [all, setAll] = useState(false);
  const timer = useRef(null);
  const longPressed = useRef(false);

  const store = (list) => {
    setCustom(list);
    try {
      localStorage.setItem(TAGS_KEY, JSON.stringify(list));
    } catch {
      /* ignore */
    }
  };

  const toggle = (tag) => {
    const text = String(notes || '');
    if (!hasTag(text, tag)) {
      onChange(text.trim() ? `${text.trim()}، ${tag}` : tag);
      return;
    }
    onChange(
      text
        .split('\n')
        .map((l) => splitLine(l).filter((t) => t !== tag).join('، '))
        .filter(Boolean)
        .join('\n')
    );
  };

  const addTag = async () => {
    const tag = ((await askText(S.newTag)) || '').replace(/[،\n]/g, ' ').trim().slice(0, 40);
    if (tag && !SINDHI_TAGS.includes(tag) && !custom.includes(tag)) store([...custom, tag]);
  };

  const stopPress = () => clearTimeout(timer.current);
  const startPress = (tag) => {
    stopPress();
    longPressed.current = false;
    if (!custom.includes(tag)) return;
    timer.current = setTimeout(async () => {
      longPressed.current = true;
      if (await askConfirm(`"${tag}" ✕ ؟`)) store(custom.filter((t) => t !== tag));
    }, 600);
  };

  return (
    <>
      <div className="quick-tags sd" lang="sd">
        {[...SINDHI_TAGS.filter((t) => all || COMMON_TAGS.includes(t) || hasTag(notes, t)), ...custom].map((tag) => (
          <span key={tag}>
          <button
            type="button"
            className={`tag-chip ${hasTag(notes, tag) ? 'on' : ''}`}
            onPointerDown={() => startPress(tag)}
            onPointerUp={stopPress}
            onPointerLeave={stopPress}
            onPointerCancel={stopPress}
            onContextMenu={(e) => e.preventDefault()}
            onClick={() => {
              if (longPressed.current) longPressed.current = false;
              else toggle(tag);
            }}
          >
            {tag}
          </button>
          {custom.includes(tag) && (
            <button type="button" className="frac" onClick={async () => (await askConfirm(`"${tag}" ✕ ؟`)) && store(custom.filter((t) => t !== tag))}>✕</button>
          )}
          </span>
        ))}
        <button type="button" className="tag-chip new" onClick={() => setAll(!all)}>{all ? '−' : S.more}</button>
        <button type="button" className="tag-chip new" onClick={addTag}>
          {S.newTag}
        </button>
      </div>
      <div className="tag-hint sd" lang="sd" dir="rtl">{S.tagHint}</div>
    </>
  );
}

const BACKUP_META_KEY = 'ustad_paral_fogi_backup_meta_v1';

const MEASURE_PRESETS = {
  adult: [
    { label: '5′4″', values: { kameezLength: '38', sleeves: '22.5', collar: '15', shalwarLength: '38', chest: '36', wekar: '22', patti: '12', mundo: '17', cuff: '8.5', pancha: '7.5' } },
    { label: '5′7″', values: { kameezLength: '40', sleeves: '23.5', collar: '15.5', shalwarLength: '39.5', chest: '38', wekar: '23', patti: '13', mundo: '17.5', cuff: '9', pancha: '8' } },
    { label: '5′10″', values: { kameezLength: '42', sleeves: '24.5', collar: '16', shalwarLength: '41', chest: '40', wekar: '24', patti: '14', mundo: '18', cuff: '9.5', pancha: '8.5' } },
    { label: '6′1″', values: { kameezLength: '44', sleeves: '25', collar: '16.5', shalwarLength: '43', chest: '42', wekar: '25', patti: '15', mundo: '19', cuff: '10', pancha: '9' } },
  ],
  child: [
    { label: '4–5', values: { kameezLength: '24', sleeves: '15', collar: '11', shalwarLength: '24', chest: '22', wekar: '14', patti: '8', mundo: '11', cuff: '6', pancha: '5' } },
    { label: '7–8', values: { kameezLength: '28', sleeves: '18', collar: '12', shalwarLength: '29', chest: '26', wekar: '16', patti: '9', mundo: '12.5', cuff: '6.5', pancha: '5.5' } },
    { label: '10–11', values: { kameezLength: '32', sleeves: '20', collar: '13', shalwarLength: '33', chest: '29', wekar: '18', patti: '10', mundo: '13.5', cuff: '7', pancha: '6' } },
    { label: '13–14', values: { kameezLength: '36', sleeves: '22', collar: '14', shalwarLength: '37', chest: '32', wekar: '20', patti: '11', mundo: '14.5', cuff: '8', pancha: '7' } },
  ],
};

function MeasureGuide({ screen, onScreen, onPick, onSkip }) {
  return (
    <div className="guide">
      {screen !== 'audience' && (
        <button type="button" className="guide-back" onClick={() => onScreen('audience')}>
          {lang === 'sd' ? '→' : '←'} {S.back}
        </button>
      )}
      <h4 className="guide-title">
        {screen === 'audience' ? tr('Choose measurement type') : screen === 'adult' ? tr('Adult height') : tr('Child age')}
      </h4>
      <p className="guide-intro">
        {screen === 'audience' ? tr('Select adult or child to see suitable sizes.') : tr('Choose one option to fill empty measurements.')}
      </p>

      {screen === 'audience' ? (
        <div className="guide-audience">
          <button type="button" className="guide-audience-btn" onClick={() => onScreen('adult')}>
            <span className="guide-icon" aria-hidden="true">👔</span>
            <strong>{tr('Adult')}</strong>
            <small>{tr('For grown-ups')}</small>
          </button>
          <button type="button" className="guide-audience-btn" onClick={() => onScreen('child')}>
            <span className="guide-icon" aria-hidden="true">🧒</span>
            <strong>{tr('Child')}</strong>
            <small>{tr('For children')}</small>
          </button>
        </div>
      ) : (
        <div className="guide-options">
          {MEASURE_PRESETS[screen].map((p) => (
            <button type="button" key={p.label} className="guide-option-btn" onClick={() => onPick(p.values)}>
              <bdi dir="ltr">{p.label}</bdi>
              {screen === 'child' && <small>{tr('years')}</small>}
            </button>
          ))}
        </div>
      )}

      <div className="guide-warning">
        <strong>{tr('Andaza, feete se check karein')}</strong>
        <span>{tr('Sirf khaali fields andaze se bharti hain. Silai se pehle har naap check karein.')}</span>
      </div>
      <button type="button" className="guide-skip" onClick={onSkip}>
        {tr('Khud naap likhein')}
      </button>
    </div>
  );
}

const emptyForm = {
  id: '',
  name: '',
  phone: '',
  suitCount: '1',
  deliveryDate: '',
  status: 'Pending',
  totalAmount: '',
  discount: '',
  advance: '',
  advanceMethod: 'Cash',
  kameezLength: '',
  sleeves: '',
  patti: '',
  buttonType: '',
  chest: '',
  wekar: '',
  collar: '',
  plate: '',
  mundo: '',
  mori: '',
  cuff: '',
  design: '',
  kanto: '',
  collarType: '',
  damanType: '',
  pocketType: '',
  shalwarLength: '',
  pancha: '',
  shalwarType: '',
  silai: '',
  notes: '',
};

const listVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.045 } },
};

const cardVariants = {
  hidden: { opacity: 0, y: 14, scale: 0.985 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: 'spring', stiffness: 340, damping: 28 },
  },
};

const STATUS_OPTIONS = [
  { value: 'Pending', label: tr('⏳ Pending') },
  { value: 'Ready', label: tr('✅ Ready') },
];

// Default tagline zaban ke mutabiq; apni likhi hui waisi hi.
const showTag = (t) => (!t || t === DEFAULT_TAGLINE ? tr(DEFAULT_TAGLINE) : t);

const FILTERS = ['All', 'Pending', 'Ready', 'Baaki'];

const loadMeta = () => {
  try {
    return JSON.parse(localStorage.getItem(BACKUP_META_KEY)) || { lastFileBackupAt: null };
  } catch {
    return { lastFileBackupAt: null };
  }
};

// Dono taraf ka data jodta hai; jis record ka updatedAt naya ho wo jeet-ta hai.
const mergeCustomers = (local, remote) => {
  const map = new Map();
  [...remote, ...local].forEach((c) => {
    const ex = map.get(c.id);
    if (!ex || (c.updatedAt || 0) >= (ex.updatedAt || 0)) map.set(c.id, c);
  });
  return [...map.values()].sort((a, b) => Number(b.id) - Number(a.id));
};

const daysLeft = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((target - today) / 86400000);
};

const dueLabel = (n) => {
  if (n < 0) return tr('Late ({n} din)', { n: Math.abs(n) });
  if (n === 0) return tr('Aaj');
  if (n === 1) return tr('Kal');
  return tr('{n} din baqi', { n });
};

// ---------- Paise ka hisaab ----------
// Saari calculation accounts.js me hai: total - chhoot = net, baaki = net - mila.
const todayISO = () => {
  const d = new Date();
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const paidOf = (c) => calcAccount(c).received;
const hasTotal = (c) => calcAccount(c).gross > 0;
const balanceOf = (c) => calcAccount(c).pending;
const PAY_LABEL = { Unpaid: tr('Unpaid'), Partial: tr('Partial'), Paid: tr('Paid ✓') };

// ---------- Dukaan ka profile form (setup aur edit dono ke liye) ----------
function ProfileForm({ initial, submitLabel, onSubmit }) {
  const [f, setF] = useState({
    shopName: '',
    ownerName: '',
    phone: '',
    city: '',
    tagline: DEFAULT_TAGLINE,
    ...initial,
  });
  const [errors, setErrors] = useState({});

  const change = (e) => {
    const { name, value } = e.target;
    setF((p) => ({ ...p, [name]: value }));
  };

  const submit = (e) => {
    e.preventDefault();
    const errs = validateProfile(f);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    onSubmit(f);
  };

  return (
    <form onSubmit={submit}>
      <div className="form-group">
        <label>{tr('Dukaan Ka Naam *')}</label>
        <input type="text" name="shopName" placeholder={tr('Maslan: Al-Madina Tailors')} value={f.shopName} onChange={change} />
        {errors.shopName && <div className="field-error">{errors.shopName}</div>}
      </div>
      <div className="form-group">
        <label>{tr('Maalik Ka Naam *')}</label>
        <input type="text" name="ownerName" placeholder={tr('Maslan: Ustad Ali')} value={f.ownerName} onChange={change} />
        {errors.ownerName && <div className="field-error">{errors.ownerName}</div>}
      </div>
      <div className="form-group">
        <label>{tr('Mobile Number *')}</label>
        <input type="tel" name="phone" placeholder="0300-1234567" value={f.phone} onChange={change} />
        {errors.phone && <div className="field-error">{errors.phone}</div>}
      </div>
      <div className="form-group">
        <label>{tr('Shehar / Address')}</label>
        <input type="text" name="city" placeholder={tr('Maslan: Larkana')} value={f.city} onChange={change} />
      </div>
      <div className="form-group">
        <label>{tr('Tagline (optional)')}</label>
        <input type="text" name="tagline" value={f.tagline} onChange={change} />
      </div>
      <button type="submit" className="btn btn-primary">
        {submitLabel}
      </button>
    </form>
  );
}

export default function App() {
  const [customers, setCustomers] = useState([]);
  const [loaded, setLoaded] = useState(false);

  const [profile, setProfile] = useState(loadProfile);
  const [license, setLicense] = useState(getLicense);

  const [step, setStep] = useState(1);
  const [tab, setTabRaw] = useState('home'); // home | customers | form | details | backup | settings
  const depthRef = useRef(0);
  const pendingRef = useRef(null);
  const [highlightId, setHighlightId] = useState(null);
  const [showSplash, setShowSplash] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [formData, setFormData] = useState(emptyForm);
  const [guide, setGuide] = useState(null);
  const [newHisaab, setNewHisaab] = useState({});
  const [selectedId, setSelectedId] = useState(null);

  // sheet: null | 'status:<id>' | 'pay:<id>'
  const [sheet, setSheet] = useState(null);
  const [lockOpen, setLockOpen] = useState(false);
  const [payForm, setPayForm] = useState({ amount: '', date: '', note: '', method: 'Cash' });
  const [payEditId, setPayEditId] = useState(null);
  const [payErr, setPayErr] = useState('');
  const [reportMonth, setReportMonth] = useState(currentMonthKey);

  const [backupMeta, setBackupMeta] = useState(loadMeta);
  const fileInputRef = useRef(null);
  const setupFileRef = useRef(null);
  const [fileMsg, setFileMsg] = useState({ msg: '', error: false });
  const [setupMsg, setSetupMsg] = useState({ msg: '', error: false });
  const [settingsMsg, setSettingsMsg] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [unlockMsg, setUnlockMsg] = useState({ msg: '', error: false });

  const selectedCustomer = customers.find((c) => c.id === selectedId) || null;
  const pickerCustomer = sheet?.startsWith('status:')
    ? customers.find((c) => c.id === sheet.slice(7)) || null
    : null;
  const payCustomer = sheet?.startsWith('pay:')
    ? customers.find((c) => c.id === sheet.slice(4)) || null
    : null;

  // ---------- Trial limit ----------
  const locked = !license.unlocked && customers.length >= TRIAL_LIMIT;
  const addLocked = locked;
  const editsLocked = locked && LOCK_EDITS_AT_LIMIT;

  // ---------- Splash: max 2.5 second, CSS bhi khud chhupa deti hai (JS fail ho to bhi block nahi) ----------
  useEffect(() => {
    const t1 = setTimeout(() => setShowSplash(false), 2000);
    const t2 = setTimeout(() => setShowSplash(false), 2500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  // Page badalne par lock wali sheet band
  useEffect(() => {
    setLockOpen(false);
  }, [tab]);

  // ---------- Navigation (Android back button + upar wala wapas button) ----------
  // Home = root. Customers / Hisaab / Backup / Settings = Home ke upar ek level. Form / Details = unke upar.
  useEffect(() => {
    window.history.replaceState({ tab: 'home', depth: 0 }, '');
    const onPop = (e) => {
      const st = e.state || { tab: 'home', depth: 0 };
      const pending = pendingRef.current;
      if (pending) {
        pendingRef.current = null;
        if (st.tab === 'home') window.history.pushState({ tab: pending, depth: 1 }, '');
        else window.history.replaceState({ tab: pending, depth: 1 }, '');
        depthRef.current = 1;
        setTabRaw(pending);
        setSheet(null);
        return;
      }
      depthRef.current = st.depth || 0;
      setTabRaw(st.tab || 'home');
      setSheet(st.sheet || null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const isLevelOne = (t) => t === 'customers' || t === 'hisaab' || t === 'backup' || t === 'settings';

  const setTab = (next) => {
    if (next === 'home') {
      if (depthRef.current > 0) window.history.go(-depthRef.current);
      else setTabRaw('home');
      return;
    }
    if (isLevelOne(next)) {
      if (next === tab) return;
      if (tab === 'home') {
        depthRef.current = 1;
        window.history.pushState({ tab: next, depth: 1 }, '');
        setTabRaw(next);
      } else if (isLevelOne(tab)) {
        depthRef.current = 1;
        window.history.replaceState({ tab: next, depth: 1 }, '');
        setTabRaw(next);
      } else {
        // form ya details se aaye hain: pehle unki history saaf karo
        const n = depthRef.current > 1 ? depthRef.current - 1 : 1;
        pendingRef.current = next;
        window.history.go(-n);
      }
      return;
    }
    if (next === tab) return;
    depthRef.current += 1;
    window.history.pushState({ tab: next, depth: depthRef.current }, '');
    setTabRaw(next);
  };

  const goBack = () => {
    if (depthRef.current > 0) window.history.back();
    else setTabRaw('home');
  };

  const openSheet = (name) => {
    depthRef.current += 1;
    window.history.pushState({ tab, depth: depthRef.current, sheet: name }, '');
    setSheet(name);
  };

  const closeSheet = () => {
    if (window.history.state?.sheet) window.history.back();
    else setSheet(null);
  };

  const openCustomerFromHome = (id) => {
    setFilterStatus('All');
    setSearch('');
    setHighlightId(id);
    setTab('customers');
  };

  const openCustomersFiltered = (status) => {
    setFilterStatus(status);
    setSearch('');
    setTab('customers');
  };

  useEffect(() => {
    if (tab !== 'customers' || !highlightId) return;
    const t1 = setTimeout(() => {
      document.getElementById(`cust-${highlightId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 500);
    const t2 = setTimeout(() => setHighlightId(null), 3200);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [tab, highlightId]);

  const updateMeta = (patch) => {
    setBackupMeta((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem(BACKUP_META_KEY, JSON.stringify(next));
      return next;
    });
  };

  // Data load
  useEffect(() => {
    let alive = true;
    // Android se kehte hain ke is app ka data apne aap saaf na kare.
    navigator.storage?.persist?.().catch(() => {});
    loadCustomers().then((list) => {
      if (!alive) return;
      setCustomers(list);
      setLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Save locally + reminders
  useEffect(() => {
    // Load hone se pehle kuch save nahi karte, warna khali list data mita degi.
    if (!loaded) return;
    syncCustomers(customers)
      .then(() => saveAutomaticBackup(customers, { profile }))
      .catch((err) => console.warn('Save / auto backup fail', err));
    syncReminders(customers);
  }, [customers, loaded, profile]);

  useEffect(() => setStep(1), [tab]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const openAdd = () => {
    if (addLocked) {
      setLockOpen(true);
      return;
    }
    setFormData(emptyForm);
    setGuide('audience');
    setTab('form');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const sizes = ['kameezLength', 'sleeves', 'patti', 'chest', 'wekar', 'collar', 'shalwarLength', 'pancha'];
    if (sizes.some((k) => parseFloat(formData[k]) > 80) && !(await askConfirm(tr('Ye naap bohat bara lag raha hai. Phir bhi save karein?')))) return;
    if (!formData.name.trim()) return showAlert(tr('Customer ka naam likhna zaroori hai.'));
    const isEdit = Boolean(formData.id);
    if ((isEdit && editsLocked) || (!isEdit && addLocked)) { setLockOpen(true); return; }
    const now = Date.now();
    if (isEdit) {
      setCustomers((prev) => prev.map((c) => c.id === formData.id
        ? { ...formData, totalAmount: c.totalAmount || '', discount: c.discount || '', payments: c.payments || [], updatedAt: now }
        : c));
    } else {
      const { totalAmount, discount, advance, advanceMethod, ...fields } = formData;
      setCustomers((prev) => [{
        ...fields, totalAmount: '', discount: '', id: String(now), orderDate: todayISO(),
        createdAt: new Date().toLocaleDateString('en-PK'), updatedAt: now, payments: [],
      }, ...prev]);
    }
    setFormData(emptyForm); setGuide(null); setTab('customers');
  };

  const showGuide = (screen) => {
    setGuide(screen);
    window.scrollTo(0, 0);
  };

  const applyPreset = (values) => {
    setFormData((prev) => {
      const next = { ...prev };
      Object.entries(values).forEach(([key, val]) => {
        if (!String(next[key] ?? '').trim()) next[key] = val;
      });
      return next;
    });
    showGuide(null);
  };

  const handleEdit = (customer) => {
    if (editsLocked) {
      setLockOpen(true);
      return;
    }
    setGuide(null);
    setFormData({
      ...emptyForm,
      ...customer,
      // Purane record me pocket khud-ba-khud bhari hui thi, is liye khali rakhte hain.
      pocketType: customer.formVersion >= 2 ? customer.pocketType : '',
      advance: '',
    });
    setTab('form');
  };

  const handleDelete = async (id) => {
    if (editsLocked) { setLockOpen(true); return; }
    if (await askConfirm(tr('Kya aap waqai is customer ka record delete karna chahte hain?'))) {
      setCustomers((prev) => prev.filter((c) => c.id !== id));
      if (selectedId === id) { setSelectedId(null); setTab('customers'); }
    }
  };

  const openStatus = (id) => {
    if (editsLocked) {
      setLockOpen(true);
      return;
    }
    openSheet(`status:${id}`);
  };

  const applyStatus = (id, status) => {
    setCustomers((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status, updatedAt: Date.now() } : c))
    );
    closeSheet();
  };

  // ---------- Payments ----------
  const openPay = (id) => {
    if (editsLocked) {
      setLockOpen(true);
      return;
    }
    setPayEditId(null);
    setPayForm({ amount: '', date: todayISO(), note: '', method: 'Cash' });
    setPayErr('');
    openSheet(`pay:${id}`);
  };

  const openEditPay = (customerId, p) => {
    if (editsLocked) {
      setLockOpen(true);
      return;
    }
    setPayEditId(p.id);
    setPayForm({
      amount: String(num(p.amount)),
      date: p.date || todayISO(),
      note: p.note || '',
      method: p.method || 'Cash',
    });
    setPayErr('');
    openSheet(`pay:${customerId}`);
  };

  const savePayment = async (id) => {
    const c = customers.find((x) => x.id === id);
    if (!c) return;
    const amt = Math.round(num(payForm.amount));
    if (amt <= 0) {
      setPayErr(tr('Raqam sahi likhein (0 se zyada).'));
      return;
    }
    const editing = payEditId ? (c.payments || []).find((p) => p.id === payEditId) : null;
    // Edit me is payment ki apni purani raqam wapas gin lete hain.
    const bal = balanceOf(c) + (editing ? num(editing.amount) : 0);
    if (
      hasTotal(c) &&
      amt > bal &&
      !(await askConfirm(tr('Baaki sirf {bal} hai, aap {amt} likh rahe hain. Phir bhi save karein?', { bal: rs(bal), amt: rs(amt) })))
    ) {
      return;
    }
    const now = Date.now();
    setCustomers((prev) =>
      prev.map((x) => {
        if (x.id !== id) return x;
        const entry = {
          id: editing ? editing.id : String(now),
          date: payForm.date || todayISO(),
          amount: amt,
          method: payForm.method || 'Cash',
          note: payForm.note.trim(),
        };
        const payments = editing
          ? (x.payments || []).map((p) => (p.id === editing.id ? { ...p, ...entry } : p))
          : [...(x.payments || []), entry];
        return { ...x, payments, updatedAt: now };
      })
    );
    closeSheet();
  };

  const deletePayment = async (customerId, paymentId) => {
    if (editsLocked) {
      setLockOpen(true);
      return;
    }
    if (!(await askConfirm(tr('Ye payment delete karein?')))) return;
    setCustomers((prev) =>
      prev.map((x) =>
        x.id === customerId
          ? { ...x, payments: (x.payments || []).filter((p) => p.id !== paymentId), updatedAt: Date.now() }
          : x
      )
    );
  };

  const shopName = profile?.shopName || 'Tailor Register';

  const shareAsText = (c) => {
    const text =
      `*${shopName}*\n` +
      `Customer: ${c.name}\n` +
      `Suits: ${c.suitCount || 1} | Status: ${c.status}\n` +
      (c.deliveryDate ? `Delivery: ${c.deliveryDate}\n` : '') +
      `${S.date}: ${fmtDate(c.orderDate || orderISO(c)) || '-'}\n\n` +
      buildDetails(c).map(([label, v]) => `${label}: ${v || '-'}`).join('\n') +
      (c.notes ? `\n\n${S.notes}: ${c.notes}` : '');

    const cleanPhone = (c.phone || '').replace(/[^0-9]/g, '');
    const waPhone = cleanPhone.startsWith('03') ? '92' + cleanPhone.slice(1) : cleanPhone;
    const url = waPhone
      ? `https://wa.me/${waPhone}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  // Pehle design wali image share hoti hai; fail ho to purana text wa.me se jata hai.
  const shareOnWhatsApp = async (c) => {
    try {
      await shareMeasurementImage(c, profile);
    } catch (err) {
      if (err?.name === 'AbortError' || /cancel/i.test(err?.message || '')) return;
      shareAsText(c);
    }
  };

  // ---------- Rasid aur yaad dehani ----------
  const sendReceipt = async (c, p) => {
    if (!p) {
      showAlert(tr('Is customer ki abhi koi payment nahi hai.'));
      return;
    }
    try {
      await shareReceiptImage(c, p, profile);
    } catch (err) {
      if (err?.name === 'AbortError' || /cancel/i.test(err?.message || '')) return;
      showAlert(tr('Rasid nahi ban saki'));
    }
  };

  const sendReminder = (c) => {
    window.open(buildPhoneUrl(c.phone, reminderText(c, shopName)), '_blank');
  };

  const exportReportCsv = async (rows) => {
    if (!rows.length) {
      showAlert(tr('Is mahine ka koi customer nahi hai.'));
      return;
    }
    try {
      await downloadMonthlyCsv(rows, reportMonth);
    } catch (err) {
      showAlert(tr('CSV nahi ban saki'));
    }
  };

  // ---------- File backup ----------
  const exportFile = async () => {
    if (customers.length === 0) {
      setFileMsg({ msg: tr('Abhi koi customer nahi hai.'), error: true });
      return;
    }
    try {
      const how = await exportBackupFile(customers, { profile }); // 'downloaded' | 'shared'
      // Android share menu ye nahi batata ke file asal me save hui ya nahi, isliye user se pooch lete hain.
      const saved =
        how === 'downloaded' ||
        (await askConfirm(
          tr('Kya backup file Google Drive ya phone me save ho gayi?')
        ));
      if (saved) {
        updateMeta({ lastFileBackupAt: Date.now() });
        setFileMsg({ msg: tr('Backup file tayyar ho gayi.'), error: false });
      } else {
        setFileMsg({ msg: tr('Backup save nahi hua. Dobara try karein.'), error: true });
      }
    } catch (err) {
      setFileMsg({ msg: tr('Backup nahi ban saka'), error: true });
    }
  };

  const importFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const res = await readBackupFile(file);
      setCustomers((prev) => mergeCustomers(prev, res.customers));
      setFileMsg({ msg: `✅ ${tr('{n} customers ka data wapas aa gaya.', { n: res.customers.length })}`, error: false });
    } catch (err) {
      setFileMsg({ msg: err?.message || tr('Restore nahi ho saka'), error: true });
    }
  };

  // Pehli baar setup screen par hi purana backup restore (naye phone / reinstall ke liye)
  const importAtSetup = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const res = await readBackupFile(file);
      setCustomers((prev) => mergeCustomers(prev, res.customers));
      const p = normalizeProfile(res.profile);
      if (p) {
        setProfile(saveProfile(p));
      } else {
        setSetupMsg({
          msg: tr('Data wapas aa gayi, neeche profile bharein.'),
          error: false,
        });
      }
    } catch (err) {
      setSetupMsg({ msg: err?.message || tr('Restore nahi ho saka'), error: true });
    }
  };

  // ---------- Unlock ----------
  const doUnlock = () => {
    if (tryUnlock(codeInput)) {
      setLicense(getLicense());
      setCodeInput('');
      setUnlockMsg({ msg: tr('✅ Unlock ho gaya. Ab customers ki koi limit nahi.'), error: false });
    } else {
      setUnlockMsg({
        msg: tr('Code sahi nahi hai. Device ID dobara bhej kar naya code mangwayein.'),
        error: true,
      });
    }
  };

  const shareDeviceId = () => {
    const text = `${tr('Mera Device ID')}: ${license.installId}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank');
  };

  // ---------- Derived ----------
  const filteredCustomers = customers.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      (c.phone && c.phone.includes(search));
    const matchesStatus =
      filterStatus === 'All'
        ? true
        : filterStatus === 'Baaki'
          ? balanceOf(c) > 0
          : c.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const totalCount = customers.length;
  const pendingCount = customers.filter((c) => c.status === 'Pending').length;
  const readyCount = customers.filter((c) => c.status === 'Ready').length;

  const withTotal = customers.filter(hasTotal);
  const totals = sumAccounts(customers);
  const totalBaaki = totals.pending;
  const baakiSorted = withTotal.filter((c) => balanceOf(c) > 0).sort((a, b) => balanceOf(b) - balanceOf(a));
  const topBaaki = baakiSorted.slice(0, 5);
  const readyUnpaid = customers
    .filter((c) => c.status === 'Ready' && balanceOf(c) > 0)
    .sort((a, b) => balanceOf(b) - balanceOf(a));
  const receivedToday = receivedOnDate(customers, todayISO());
  const receivedThisMonth = receivedInMonth(customers, currentMonthKey());
  const recentPayments = customers
    .flatMap((c) => (c.payments || []).map((p) => ({ c, p })))
    .sort(
      (x, y) =>
        String(y.p.date || '').localeCompare(String(x.p.date || '')) || Number(y.p.id) - Number(x.p.id)
    )
    .slice(0, 8);

  // Monthly report
  const reportRows = customersOfMonth(customers, reportMonth);
  const reportTotals = sumAccounts(reportRows);
  const reportReceivedMonth = receivedInMonth(customers, reportMonth);

  const lastBackupTs = backupMeta.lastFileBackupAt || 0;
  const backupAgeMs = lastBackupTs ? Date.now() - lastBackupTs : Infinity;
  const backupAgeDays = lastBackupTs ? Math.floor(backupAgeMs / 86400000) : Infinity;
  const backupState = !lastBackupTs ? 'none' : backupAgeMs > 7 * 86400000 ? 'old' : 'ok';
  const lastBackupLabel = lastBackupTs
    ? new Date(lastBackupTs).toLocaleString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';

  const urgent = customers
    .filter((c) => c.status === 'Pending' && c.deliveryDate && daysLeft(c.deliveryDate) <= 2)
    .sort((a, b) => daysLeft(a.deliveryDate) - daysLeft(b.deliveryDate));

  const renderBadge = (c) => (
    <motion.span
      whileTap={{ scale: 0.92 }}
      className={`badge ${c.status === 'Ready' ? 'badge-ready' : 'badge-pending'}`}
      onClick={() => openStatus(c.id)}
      title={tr('Status chunne ke liye tap karein')}
    >
      {tr(c.status)} ▾
    </motion.span>
  );

  const renderMoney = (c) => {
    const a = calcAccount(c);
    if (a.gross <= 0 && a.received <= 0) return null;
    const st = a.status.toLowerCase();
    return (
      <div style={{ margin: '8px 0 2px' }}>
        <div className="money-line" style={{ margin: 0 }}>
          <span>
            {tr('Total')}: {rs(a.netTotal)}
            {a.discount > 0 && <span className="disc-line"> ({tr('chhoot')} {rs(a.discount)})</span>}
            {' | '}{tr('Mila')}: {rs(a.received)}
            {' | '}{tr('Baaki')}: {rs(a.pending)}
          </span>
          {a.gross > 0 && <span className={`pay-badge pay-${st}`}>{PAY_LABEL[a.status]}</span>}
        </div>
      </div>
    );
  };

  const renderHisaabItem = (c) => {
    const a = calcAccount(c);
    return (
      <div key={c.id} className="hisaab-item">
        <div className="hisaab-row" onClick={() => openCustomerFromHome(c.id)}>
          <span>
            <b>{c.name}</b>
            <small className="hisaab-sub">
              {tr(c.status)} • {tr('Net')} {rs(a.netTotal)} • {tr('Mila')} {rs(a.received)}
            </small>
          </span>
          <span className="amt">{rs(a.pending)}</span>
        </div>
        <div className="hisaab-actions">
          <button type="button" className="btn btn-outline" onClick={() => openPay(c.id)}>
            {tr('💰 Payment')}
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => sendReceipt(c, latestPayment(c))}
            disabled={!(c.payments || []).length}
          >
            {tr('🧾 Rasid')}
          </button>
          <button type="button" className="btn btn-whatsapp" onClick={() => sendReminder(c)}>
            {tr('🔔 Yaad dehani')}
          </button>
        </div>
      </div>
    );
  };

  const splash = showSplash ? (
    <div className="splash" aria-hidden="true">
      <div className="splash-content">
        <div className="splash-title">{profile?.shopName || 'Tailor Register'}</div>
        <div className="splash-sub">{showTag(profile?.tagline)}</div>
      </div>
    </div>
  ) : null;

  if (!loaded) {
    return (
      <>
        {splash}
        <div className="app-container">
          <div className="content" style={{ textAlign: 'center', padding: '80px 16px', color: '#64746C' }}>
            {tr('Data load ho raha hai...')}
          </div>
        </div>
      </>
    );
  }

  // ---------- Pehli baar: dukaan ka profile ----------
  if (!profile) {
    return (
      <>
        {splash}
        <div className="app-container">
          <header className="header">
            <div className="header-row">
              <div>
                <h1>Tailor Register</h1>
                <p>{tr('Pehli baar setup')}</p>
              </div>
            </div>
          </header>
          <div className="content">
            <div className="card">
              <h2 style={{ fontSize: '1.05rem', marginBottom: '6px' }}>{tr('🏪 Dukaan Ka Profile')}</h2>
              <p className="muted">{tr('Ye naam aur number app ke upar aur customers ko bheji gayi naap par nazar aayenge.')}</p>
              <ProfileForm
                initial={customers.length > 0 ? { shopName: LEGACY_SHOP_NAME } : {}}
                submitLabel={tr('Save Karke Shuru Karein')}
                onSubmit={(f) => setProfile(saveProfile(f))}
              />
            </div>
            <div className="card">
              <h2 style={{ fontSize: '1.05rem', marginBottom: '6px' }}>{tr('📥 Purana Backup Hai?')}</h2>
              <p className="muted">
                {tr('Naye phone par ya dobara install ke baad, backup file chunein. Profile aur customers sab wapas aa jayenge.')}
              </p>
              <button type="button" className="btn btn-outline" style={{ width: '100%' }} onClick={() => setupFileRef.current?.click()}>
                {tr('Backup File se Restore')}
              </button>
              <input
                ref={setupFileRef}
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={importAtSetup}
              />
              {setupMsg.msg && <div className={`notice ${setupMsg.error ? 'error' : 'ok'}`}>{setupMsg.msg}</div>}
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
    {splash}
    <div
      className="app-container"
      style={{
        paddingBottom:
          tab === 'form'
            ? 'calc(24px + env(safe-area-inset-bottom, 0px))'
            : 'calc(88px + env(safe-area-inset-bottom, 0px))',
      }}
    >
      <motion.header
        initial={{ opacity: 0, y: -12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: 'easeOut' }}
        className="header"
      >
        <div className="header-row">
          {tab !== 'home' && (
            <button type="button" className="back-btn" onClick={goBack} aria-label="Wapas">
              ‹
            </button>
          )}
          <div>
            <h1>{profile.shopName}</h1>
            <p>
              {tab === 'details' && selectedCustomer
                ? selectedCustomer.name
                : tab === 'form'
                  ? formData.id
                    ? tr('Customer Record Edit')
                    : tr('Naya Customer')
                  : tab === 'backup'
                    ? tr('Data Backup')
                    : tab === 'settings'
                      ? tr('Profile aur Unlock')
                      : tab === 'customers'
                        ? tr('Customers')
                        : tab === 'hisaab'
                          ? tr('Hisaab / Wasooli')
                          : tab === 'report'
                            ? tr('Monthly Report')
                            : showTag(profile.tagline)}
            </p>
            {tab === 'home' && (
              <div className="hdr-owner">
                {profile.ownerName} • {profile.phone}
              </div>
            )}
          </div>
          {tab === 'home' && (
            <button type="button" className="hdr-gear" onClick={() => setTab('settings')} aria-label="Settings">
              ⚙️
            </button>
          )}
        </div>
      </motion.header>

      <AnimatePresence mode="wait">
        {tab === 'home' && (
          <motion.div
            key="home"
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 12 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="content"
          >
            <div className="stats-grid">
              <motion.div whileTap={{ scale: 0.96 }} className="stat-card" onClick={() => openCustomersFiltered('All')}>
                <h3>{totalCount}</h3>
                <span>{tr('Total Customers')}</span>
              </motion.div>
              <motion.div whileTap={{ scale: 0.96 }} className="stat-card" onClick={() => openCustomersFiltered('Pending')}>
                <h3 style={{ color: '#d97706' }}>{pendingCount}</h3>
                <span>{tr('Pending Suits')}</span>
              </motion.div>
              <motion.div whileTap={{ scale: 0.96 }} className="stat-card" onClick={() => openCustomersFiltered('Ready')}>
                <h3>{readyCount}</h3>
                <span>{tr('Ready Suits')}</span>
              </motion.div>
            </div>

            {!license.unlocked && (
              <div className={`trial-card ${locked ? 'locked' : ''}`}>
                <div className="trial-title">{locked ? tr('🔒 Trial limit poori ho gayi') : tr('🧪 Trial version')}</div>
                <div className="trial-sub">
                  {tr('Customers')}: {customers.length}/{TRIAL_LIMIT}
                  {locked
                    ? LOCK_EDITS_AT_LIMIT
                      ? tr(' • ab sirf dekh sakte hain aur backup le sakte hain')
                      : tr(' • ab naye customer add nahi ho sakte')
                    : ''}
                </div>
                <button type="button" className="btn btn-outline" style={{ width: '100%' }} onClick={() => setTab('settings')}>
                  {tr('🔑 Unlock code daalein')}
                </button>
              </div>
            )}



            {urgent.length > 0 && (
              <div className="urgent-box">
                <div className="urgent-title">{tr('⏰ Jaldi Tayyar Karein')} ({urgent.length})</div>
                {urgent.map((c) => {
                  const n = daysLeft(c.deliveryDate);
                  return (
                    <div key={c.id} className="urgent-row" onClick={() => openCustomerFromHome(c.id)}>
                      <span>
                        {c.name} • {c.suitCount || 1} {tr('suit')}
                      </span>
                      <strong className={n <= 0 ? 'late' : ''}>{dueLabel(n)}</strong>
                    </div>
                  );
                })}
              </div>
            )}

            {customers.length === 0 && (
              <div className="card" style={{ textAlign: 'center', padding: '24px 14px' }}>
                <p style={{ color: '#64746C', marginBottom: '12px' }}>{tr('Abhi koi customer record nahi hai.')}</p>
                <button type="button" className="btn btn-primary" onClick={openAdd}>
                  {tr('+ Naya Customer Add Karein')}
                </button>
              </div>
            )}
          </motion.div>
        )}

        {tab === 'customers' && (
          <motion.div
            key="customers"
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 12 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="content"
          >
            <input
              type="text"
              className="search-box"
              placeholder={tr('Naam ya mobile number se search karein...')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />

            <div className="btn-row filter-row" style={{ marginBottom: '14px', marginTop: 0 }}>
              {FILTERS.map((st) => {
                const isActive = filterStatus === st;
                return (
                  <button
                    key={st}
                    type="button"
                    className={`btn filter-btn ${isActive ? 'active' : ''}`}
                    onClick={() => setFilterStatus(st)}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="statusPillBg"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="filter-pill-bg"
                      />
                    )}
                    <span className="filter-label">{tr(st)}</span>
                  </button>
                );
              })}
            </div>

            {filteredCustomers.length === 0 ? (
              <motion.div
                key="empty"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.22 }}
                className="card"
                style={{ textAlign: 'center', padding: '28px 14px' }}
              >
                <p style={{ color: '#64746C', marginBottom: '12px' }}>
                  {tr('Abhi koi customer record nahi mila.')}
                </p>
                <button type="button" className="btn btn-primary" onClick={openAdd}>
                  {tr('+ Naya Customer Add Karein')}
                </button>
                {totalCount === 0 && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ width: '100%', marginTop: '10px' }}
                    onClick={() => setTab('backup')}
                  >
                    {tr('📥 Purane backup se data wapas laayein')}
                  </button>
                )}
              </motion.div>
            ) : (
              <motion.div
                key={`${filterStatus}-${search}`}
                variants={listVariants}
                initial="hidden"
                animate="show"
              >
                {filteredCustomers.map((c) => (
                  <motion.div
                    variants={cardVariants}
                    whileTap={{ scale: 0.99 }}
                    className={`card ${highlightId === c.id ? 'card-highlight' : ''}`}
                    id={`cust-${c.id}`}
                    key={c.id}
                  >
                    <div className="card-header">
                      <div>
                        <div className="customer-name">{c.name}</div>
                        <div className="customer-meta">
                          {c.phone || tr('No phone')}
                        </div>
                      </div>
                      {renderBadge(c)}
                    </div>

                    <div className="card-naap sd" lang="sd" dir="rtl">
                      {[
                        [`${S.kameez} ${S.length}`, c.kameezLength],
                        [S.chest, c.chest],
                        [S.wekar, c.wekar],
                        [S.sleeves, c.sleeves],
                        [`${S.shalwar} ${S.length}`, c.shalwarLength],
                        [S.pancha, c.pancha],
                      ].map(([label, value]) => (
                        <div key={label}><strong>{label}:</strong> {value || '-'}</div>
                      ))}
                    </div>

                    <div className="customer-list-actions">
                      <button type="button" className="btn btn-outline" onClick={() => { setSelectedId(c.id); setTab('details'); }}>{tr('Full Naap')}</button>
                      <button type="button" className="btn btn-whatsapp small-whatsapp" onClick={() => shareOnWhatsApp(c)} aria-label="WhatsApp">WhatsApp</button>
                    </div>
                    <div className="card-manage">
                      <button type="button" className="btn btn-outline" onClick={() => handleEdit(c)}>✏️ {tr('Edit')}</button>
                      <button type="button" className="btn btn-danger" onClick={() => handleDelete(c.id)}>🗑️ {tr('Delete')}</button>
                    </div>
                  </motion.div>
                ))}
              </motion.div>
            )}
          </motion.div>
        )}

        {tab === 'form' && (
          <motion.form
            key="form"
            initial={{ opacity: 0, x: 14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="content slip"
            onSubmit={handleSave}
            onKeyDown={(e) => e.key === 'Enter' && e.target.tagName === 'INPUT' && e.preventDefault()}
          >
            {(() => {
              const input = (name, label, props = {}) => (
                <label className="slip-row" key={name}>
                  <b className="sd">{label}</b>
                  <input type="text" name={name} value={formData[name] ?? ''} onChange={handleChange} {...props} />
                </label>
              );
              const set = (name, value) => setFormData((prev) => ({ ...prev, [name]: value }));
              const measure = (name) => (
                <div className="slip-row" key={name}>
                  <b className="sd">{S[{ kameezLength: 'length', shalwarLength: 'shalwar' }[name] || name]}</b>
                  <input type="text" inputMode="decimal" name={name} value={formData[name] ?? ''} onChange={handleChange} />
                  {(name === 'cuff' ? [['¼', '.25'], ['½', '.5'], ['¾', '.75']] : [['½', '.5']]).map(([label, part]) => (
                    <button type="button" className="frac" key={part} onClick={() => {
                      const whole = String(formData[name] ?? '').split('.')[0];
                      if (/^\d+$/.test(whole)) set(name, whole + part);
                    }}>{label}</button>
                  ))}
                </div>
              );
              const text = (name) => input(name, S[name]);
              const select = (name, label, options, empty = true) => (
                <div className="slip-row" key={name}>
                  <b className="sd">{label}</b>
                  <div className="choices">
                    {Object.entries(options).map(([val, l]) => (
                      <button type="button" key={val} className={`method-chip ${formData[name] === val ? 'on' : ''}`}
                        onClick={() => set(name, empty && formData[name] === val ? '' : val)}>{{ Gol: '◡ ', Chorus: '⊔ ' }[val]}{l}</button>
                    ))}
                  </div>
                </div>
              );
              return (
                <>
                  <h2 className="slip-head sd" dir="rtl">{formData.id ? S.editCustomer : S.newCustomer}</h2>
                  <div className="steps">
                    {[S.name, S.slipTitle].map((label, i) => (
                      <button type="button" key={i} className={step === i + 1 ? 'on' : ''}
                        onClick={() => (i === 0 || String(formData.name).trim()) && setStep(i + 1)}>{i + 1}. {label}</button>
                    ))}
                  </div>
                  <div className="slip-box">
                    <h3 className="slip-title sd" lang="sd">{step === 1 ? tr('Customer') : S.slipTitle}</h3>
                    <div hidden={step !== 1}>
                    {input('name', S.name, { required: true })}
                    {input('phone', S.phone, { type: 'tel' })}
                    {(() => {
                      const phone = String(formData.phone || '').replace(/\D/g, '');
                      const old = !formData.id && phone.length >= 10 && customers.find((c) => String(c.phone || '').replace(/\D/g, '') === phone);
                      return old ? (
                        <button type="button" className="btn btn-outline" onClick={() => { setGuide(null); setFormData((p) => {
                          const next = { ...p };
                          ['kameezLength', 'sleeves', 'patti', 'chest', 'wekar', 'collar', 'buttonType', 'collarType', 'plate', 'mundo', 'mori', 'cuff', 'design', 'kanto', 'damanType', 'shalwarLength', 'pancha', 'shalwarType', 'silai'].forEach((k) => (next[k] = old[k] || ''));
                          next.pocketType = old.formVersion >= 2 ? old.pocketType || '' : '';
                          return next;
                        }); }}>{tr('📋 Purana naap lagayein')}: {old.name}</button>
                      ) : null;
                    })()}
                    <label className="slip-row">
                      <b className="sd">{S.date}</b>
                      <input type="text" readOnly value={fmtDate(formData.id ? formData.orderDate || orderISO(formData) : todayISO())} />
                    </label>
                    {!formData.id && <>
                      {input('deliveryDate', S.deliveryDate, { type: 'date' })}
                      {input('suitCount', S.suitCount, { type: 'number', min: '1' })}
                      {select('silai', S.silai, S.silaiTypes)}
                      {select('status', S.status, { Pending: S.pendingLabel, Ready: S.readyLabel }, false)}
                    </>}
                    </div>
                    <div hidden={step !== 2}>
                    {guide ? (
                      <MeasureGuide screen={guide} onScreen={showGuide} onPick={applyPreset} onSkip={() => showGuide(null)} />
                    ) : (
                    <>
                    <div className="guide-bar">
                      <span>{tr('Andaza, feete se check karein')}</span>
                      <button type="button" className="guide-change" onClick={() => showGuide('audience')}>
                        {tr('Change Measurement Guide')}
                      </button>
                    </div>
                    {['kameezLength', 'sleeves', 'patti'].map(measure)}
                    {select('buttonType', S.buttonType, S.buttonTypes)}
                    {['chest', 'wekar', 'collar'].map(measure)}
                    {select('collarType', S.collarStyle, S.collarTypes)}
                    {['plate', 'mundo', 'mori', 'cuff', 'kanto'].map(measure)}
                    {text('design')}
                    {select('damanType', S.damanType, S.damanTypes)}
                    {select('pocketType', S.pocket, S.pockets)}
                    {['shalwarLength', 'pancha'].map(measure)}
                    {select('shalwarType', S.shalwarType, S.shalwarTypes)}
                    </>
                    )}
                    </div>
                  </div>
                </>
              );
            })()}

            {!formData.id && <div hidden={step !== 2 || Boolean(guide)}>
            <div className="form-group">
              <label className="sd" lang="sd" dir="rtl">{S.notes}</label>
              <textarea
                className="sd"
                lang="sd"
                dir="rtl"
                name="notes"
                rows="2"
                placeholder={S.notesPlaceholder}
                value={formData.notes}
                onChange={handleChange}
              />
            </div>
            <QuickTags notes={formData.notes} onChange={(notes) => setFormData((prev) => ({ ...prev, notes }))} />
            </div>}

            <div className="step-bar" hidden={step === 2 && Boolean(guide)}>
              {step > 1 && <button type="button" key="back" className="btn btn-outline" onClick={() => setStep(step - 1)}>{S.back}</button>}
              {step < 2 && (
                <button type="button" key="next" className="btn btn-primary" onClick={() => {
                  if (!String(formData.name).trim()) return showAlert(S.name + ' ؟');
                  setStep(step + 1);
                  window.scrollTo(0, 0);
                }}>{S.next}</button>
              )}
              {step === 2 && <button type="submit" key="save" className="btn btn-primary">{S.save}</button>}
            </div>
          </motion.form>
        )}

        {tab === 'details' && selectedCustomer && (
          <motion.div
            key="details"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="content"
          >
            <div className="card">
              <div className="card-header">
                <div>
                  <div className="customer-name">{selectedCustomer.name}</div>
                  <div className="customer-meta">
                    {selectedCustomer.phone || 'No Phone'}
                  </div>
                </div>
                {renderBadge(selectedCustomer)}
              </div>
              <div className="section-title sd" lang="sd" dir="rtl">{S.slipTitle}</div>
              <div className="customer-meta sd" dir="rtl">
                {S.date}: {fmtDate(selectedCustomer.orderDate || orderISO(selectedCustomer)) || '-'}
              </div>
              <div className="slip-list sd" lang="sd" dir="rtl">
                {buildDetails(selectedCustomer).map(([label, value]) => (
                  <div key={label}><strong>{label}:</strong> {value || '-'}</div>
                ))}
              </div>

              {selectedCustomer.notes && (
                <div className="sd" lang="sd" dir="rtl" style={{ marginTop: '10px', fontSize: '0.9rem', color: '#26352E' }}>
                  <strong>{S.notes}:</strong> {selectedCustomer.notes}
                </div>
              )}


            </div>
          </motion.div>
        )}

        {tab === 'hisaab' && (
          <motion.div
            key="hisaab"
            initial={{ opacity: 0, x: -12 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 12 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="content"
          >
            <div className="hisaab-cards">
              <div className="hisaab-card recv">
                <b>{rs(receivedToday)}</b>
                <span>{tr('Aaj wasool')}</span>
              </div>
              <div className="hisaab-card recv">
                <b>{rs(totals.received)}</b>
                <span>{tr('Total Received')}</span>
              </div>
              <div className="hisaab-card pend">
                <b>{rs(totals.pending)}</b>
                <span>{tr('Total Pending')}</span>
              </div>
            </div>
            <div className="muted">
              {tr('Total Discount')}: {rs(totals.discount)} • {tr('Is mahine wasool')}: {rs(receivedThisMonth)}
            </div>

            {customers.filter((c) => !hasTotal(c)).length > 0 && (
              <div className="card">
                <div className="section-title" style={{ marginTop: 0 }}>{tr('Naye customer ka total aur advance')}</div>
                {customers.filter((c) => !hasTotal(c)).map((c) => (
                  <div className="new-hisaab-row" key={c.id}>
                    <strong>{c.name}</strong>
                    <div className="form-grid">
                      <input aria-label={tr('Total amount')} type="number" min="0" placeholder={tr('Total Rs')} value={newHisaab[c.id]?.total || ''} onChange={(e) => setNewHisaab((p) => ({ ...p, [c.id]: { ...p[c.id], total: e.target.value } }))} />
                      <input aria-label={tr('Advance')} type="number" min="0" placeholder={tr('Advance Rs')} value={newHisaab[c.id]?.advance || ''} onChange={(e) => setNewHisaab((p) => ({ ...p, [c.id]: { ...p[c.id], advance: e.target.value } }))} />
                    </div>
                    <button type="button" className="btn btn-primary" onClick={() => {
                      const total = Math.round(num(newHisaab[c.id]?.total)); const advance = Math.round(num(newHisaab[c.id]?.advance));
                      const alreadyReceived = calcAccount(c).received;
                      if (total <= 0 || advance + alreadyReceived > total) return showAlert(tr('Total sahi likhein; pehle se mila paisa aur advance total se zyada nahi ho sakta.'));
                      const now = Date.now();
                      setCustomers((prev) => prev.map((item) => item.id === c.id ? {
                        ...item, totalAmount: String(total), discount: '',
                        payments: advance > 0 ? [...(item.payments || []), { id: String(now), date: todayISO(), amount: advance, method: 'Cash', note: 'Advance' }] : (item.payments || []),
                        updatedAt: now,
                      } : item));
                      setNewHisaab((prev) => ({ ...prev, [c.id]: { total: '', advance: '' } }));
                    }}>{tr('Hisaab Save Karein')}</button>
                  </div>
                ))}
              </div>
            )}
            <div className="card">
              <div className="section-title" style={{ marginTop: 0 }}>
                {tr('Total Pending')} ({baakiSorted.length})
              </div>
              {baakiSorted.length === 0 ? (
                <div className="muted">{tr('Koi baaki raqam nahi.')}</div>
              ) : (
                [...baakiSorted]
                  .sort((x, y) => Number(y.status === 'Ready') - Number(x.status === 'Ready'))
                  .map(renderHisaabItem)
              )}
            </div>

            <div className="card">
              <div className="section-title" style={{ marginTop: 0 }}>
                {tr('Haal ki payments')}
              </div>
              {recentPayments.length === 0 ? (
                <div className="muted">{tr('Abhi koi payment nahi.')}</div>
              ) : (
                recentPayments.map(({ c, p }) => (
                  <div className="pay-row wrap" key={`${c.id}-${p.id}`}>
                    <span>
                      <strong>{c.name}</strong> • {rs(num(p.amount))}
                      <small className="hisaab-sub">
                        {[fmtDate(p.date), p.method && tr(p.method), p.note && tr(p.note)].filter(Boolean).join(' • ')}
                      </small>
                    </span>
                    <span className="pay-actions">
                      <button type="button" className="pay-btn" onClick={() => openEditPay(c.id, p)} aria-label="Edit payment">
                        ✏️ {tr('Edit payment')}
                      </button>
                      <button type="button" className="pay-btn" onClick={() => sendReceipt(c, p)} aria-label="Rasid">
                        {tr('🧾 Rasid')}
                      </button>
                    </span>
                  </div>
                ))
              )}
            </div>

            <button type="button" className="btn btn-primary" onClick={() => setTab('report')}>
              {tr('📊 Monthly Report')}
            </button>
          </motion.div>
        )}

        {tab === 'report' && (
          <motion.div
            key="report"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="content"
          >
            <div className="report-bar no-print">
              <input
                type="month"
                value={reportMonth}
                onChange={(e) => e.target.value && setReportMonth(e.target.value)}
              />
            </div>

            <div className="report-print">
              <h2 className="print-title">
                {shopName} — Monthly Report ({monthLabel(reportMonth)})
              </h2>

              <div className="hisaab-cards">
                <div className="hisaab-card">
                  <b>{reportRows.length}</b>
                  <span>{tr('Customers')}</span>
                </div>
                <div className="hisaab-card">
                  <b>{rs(reportTotals.netTotal)}</b>
                  <span>{tr('Net Total')}</span>
                </div>
                <div className="hisaab-card pend">
                  <b>{rs(reportTotals.pending)}</b>
                  <span>{tr('Baaki')}</span>
                </div>
              </div>
              <div className="muted">
                Is mahine ki wasooli (sab customers se): <strong>{rs(reportReceivedMonth)}</strong>
              </div>

              {reportRows.length === 0 ? (
                <div className="card" style={{ textAlign: 'center', color: '#64746C' }}>
                  {tr('Is mahine koi customer add nahi hua.')}
                </div>
              ) : (
                <div className="report-table-wrap">
                  <table className="report-table">
                    <thead>
                      <tr>
                        <th>{tr('Customer')}</th>
                        <th>{tr('Gross')}</th>
                        <th>{tr('Chhoot')}</th>
                        <th>{tr('Net')}</th>
                        <th>{tr('Mila')}</th>
                        <th>{tr('Baaki')}</th>
                        <th>{tr('Status')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {reportRows.map((c) => {
                        const a = calcAccount(c);
                        return (
                          <tr key={c.id}>
                            <td>{c.name}</td>
                            <td>{rs(a.gross)}</td>
                            <td>{rs(a.discount)}</td>
                            <td>{rs(a.netTotal)}</td>
                            <td>{rs(a.received)}</td>
                            <td>{rs(a.pending)}</td>
                            <td>{a.status}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr>
                        <td>{tr('Total')}</td>
                        <td>{rs(reportTotals.gross)}</td>
                        <td>{rs(reportTotals.discount)}</td>
                        <td>{rs(reportTotals.netTotal)}</td>
                        <td>{rs(reportTotals.received)}</td>
                        <td>{rs(reportTotals.pending)}</td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>

            <div className="btn-row no-print">
              <button type="button" className="btn btn-outline" onClick={() => exportReportCsv(reportRows)}>
                {tr('📥 Excel / CSV')}
              </button>
              <button type="button" className="btn btn-outline" onClick={printReport}>
                {tr('🖨️ Print / PDF')}
              </button>
            </div>
          </motion.div>
        )}

        {tab === 'backup' && (
          <motion.div
            key="backup"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="content"
          >
            <div className="card">
              <h2 style={{ fontSize: '1.05rem', marginBottom: '6px' }}>{tr('💾 Backup')}</h2>
              <p className="muted">{tr('Phone par automatic backup save hota rahega. Google Drive ke liye yahan se copy bhejein.')}</p>
              <button type="button" className="btn btn-primary" style={{ width: '100%' }} onClick={exportFile}>{tr('📤 Google Drive Backup Bhejein')}</button>
              <button type="button" className="btn btn-outline" style={{ width: '100%', marginTop: '10px' }} onClick={() => fileInputRef.current?.click()}>{tr('📥 Backup File se Restore')}</button>
              <input ref={fileInputRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={importFile} />
              {fileMsg.msg && <div className={`notice ${fileMsg.error ? 'error' : 'ok'}`}>{fileMsg.msg}</div>}
            </div>
          </motion.div>
        )}

        {tab === 'settings' && (
          <motion.div
            key="settings"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="content"
          >
            <div className="card">
            <div className="settings-language">
              <label>{tr('Language')}</label>
              <div className="lang-row">
                {Object.entries(LANGS).map(([k, v]) => (
                  <button type="button" key={k} className={`method-chip ${lang === k ? 'on' : ''}`} onClick={() => setLang(k)}>{v}</button>
                ))}
              </div>
            </div>
            <div className="settings-backup">
              <h2>{tr('💾 Backup')}</h2>
              <p>{tr('Phone par automatic backup save hota rahega. Google Drive ke liye yahan se copy bhejein.')}</p>
              <button type="button" className="btn btn-primary" onClick={exportFile}>{tr('📤 Google Drive Backup Bhejein')}</button>
              <button type="button" className="btn btn-outline" onClick={() => fileInputRef.current?.click()}>{tr('📥 Backup File se Restore')}</button>
              <input ref={fileInputRef} type="file" accept=".json,application/json" style={{ display: 'none' }} onChange={importFile} />
              {fileMsg.msg && <div className={`notice ${fileMsg.error ? 'error' : 'ok'}`}>{fileMsg.msg}</div>}
            </div>
              <h2 style={{ fontSize: '1.05rem', marginBottom: '10px' }}>{tr('🏪 Dukaan Ka Profile')}</h2>
              <ProfileForm
                initial={profile}
                submitLabel={tr('Profile Save Karein')}
                onSubmit={(f) => {
                  const saved = saveProfile(f);
                  if (saved) {
                    setProfile(saved);
                    setSettingsMsg(tr('✅ Profile save ho gaya.'));
                  }
                }}
              />
              {settingsMsg && <div className="notice ok">{settingsMsg}</div>}
            </div>

            <div className="card">
              <h2 style={{ fontSize: '1.05rem', marginBottom: '6px' }}>{tr('🔑 Trial / Unlock')}</h2>
              {license.unlocked ? (
                <div className="notice ok">{tr('✅ Full version unlock hai. Customers ki koi limit nahi.')}</div>
              ) : (
                <>
                  <p className="muted">
                    {tr('Trial me {n} customers tak add kar sakte hain.', { n: TRIAL_LIMIT })} {tr('Abhi')}: {customers.length}/{TRIAL_LIMIT}.
                    {tr('Unlock code ke liye neeche wala Device ID bhejein.')}
                  </p>
                  <div className="devid-box">
                    <span>{tr('Aap ka Device ID')}</span>
                    <strong>{license.installId}</strong>
                  </div>
                  <button type="button" className="btn btn-outline" style={{ width: '100%' }} onClick={shareDeviceId}>
                    {tr('📤 Device ID WhatsApp par bhejein')}
                  </button>
                  <div className="form-group" style={{ marginTop: '12px' }}>
                    <label>{tr('Unlock Code')}</label>
                    <input
                      type="text"
                      value={codeInput}
                      placeholder="XXXX-XXXX"
                      autoCapitalize="characters"
                      autoComplete="off"
                      onChange={(e) => setCodeInput(e.target.value)}
                    />
                  </div>
                  <button type="button" className="btn btn-primary" onClick={doUnlock}>
                    {tr('Unlock Karein')}
                  </button>
                  {unlockMsg.msg && <div className={`notice ${unlockMsg.error ? 'error' : 'ok'}`}>{unlockMsg.msg}</div>}
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>


      {tab !== 'form' && (
        <nav className="bottom-nav">
          <button
            type="button"
            className={`nav-btn ${tab === 'home' ? 'active' : ''}`}
            onClick={() => setTab('home')}
          >
            <span className="nav-ico">🏠</span>
            <span>{tr('Home')}</span>
          </button>
          <button
            type="button"
            className={`nav-btn ${tab === 'customers' || tab === 'details' ? 'active' : ''}`}
            onClick={() => setTab('customers')}
          >
            <span className="nav-ico">📋</span>
            <span>{tr('Customers')} ({totalCount})</span>
          </button>
          <button type="button" className="nav-btn" onClick={openAdd}>
            <span className="nav-ico">➕</span>
            <span>{tr('Add')}</span>
          </button>
          <button
            type="button"
            className={`nav-btn ${tab === 'hisaab' || tab === 'report' ? 'active' : ''}`}
            onClick={() => setTab('hisaab')}
          >
            <span className="nav-ico">📒</span>
            <span>{tr('Hisaab')}</span>
          </button>
          <button
            type="button"
            className={`nav-btn ${tab === 'backup' ? 'active' : ''}`}
            onClick={() => setTab('backup')}
          >
            <span className="nav-ico">☁️</span>
            <span>{tr('Backup')}</span>
          </button>
        </nav>
      )}

      <AnimatePresence>
        {pickerCustomer && (
          <motion.div
            className="sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => closeSheet()}
          >
            <motion.div
              className="sheet"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sheet-title">{tr('Status chunein')}</div>
              <div className="sheet-sub">{pickerCustomer.name}</div>
              {STATUS_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`sheet-option ${pickerCustomer.status === opt.value ? 'current' : ''}`}
                  onClick={() => applyStatus(pickerCustomer.id, opt.value)}
                >
                  <span>{opt.label}</span>
                  {pickerCustomer.status === opt.value && <span>✓</span>}
                </button>
              ))}
              <button type="button" className="sheet-cancel" onClick={() => closeSheet()}>
                {tr('Cancel')}
              </button>
            </motion.div>
          </motion.div>
        )}

        {payCustomer && (
          <motion.div
            className="sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => closeSheet()}
          >
            <motion.div
              className="sheet"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sheet-title">{payEditId ? tr('✏️ Payment edit karein') : tr('💰 Payment add karein')}</div>
              <div className="sheet-sub">
                {payCustomer.name}
                {hasTotal(payCustomer) ? ` • Baaki: ${rs(balanceOf(payCustomer))}` : ''}
              </div>
              <div className="form-group">
                <label>{tr('Raqam (Rs)')}</label>
                <input
                  type="tel"
                  inputMode="numeric"
                  placeholder={tr('Maslan: 1500')}
                  value={payForm.amount}
                  onChange={(e) => setPayForm((p) => ({ ...p, amount: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label>{tr('Tareeqa (Method)')}</label>
                <div className="method-chips">
                  {PAY_METHODS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      className={`method-chip ${payForm.method === m ? 'on' : ''}`}
                      onClick={() => setPayForm((p) => ({ ...p, method: m }))}
                    >
                      {tr(m)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="form-group">
                <label>{tr('Tareekh')}</label>
                <input
                  type="date"
                  value={payForm.date}
                  onChange={(e) => setPayForm((p) => ({ ...p, date: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label>{tr('Note (optional)')}</label>
                <input
                  type="text"
                  placeholder={tr('Maslan: Baaki raqam')}
                  value={payForm.note}
                  onChange={(e) => setPayForm((p) => ({ ...p, note: e.target.value }))}
                />
              </div>
              {payErr && <div className="field-error" style={{ marginBottom: '8px' }}>{payErr}</div>}
              <button type="button" className="btn btn-primary" onClick={() => savePayment(payCustomer.id)}>
                {payEditId ? tr('Tabdeeli Save Karein') : tr('Payment Save Karein')}
              </button>
              <button type="button" className="sheet-cancel" onClick={() => closeSheet()}>
                {tr('Cancel')}
              </button>
            </motion.div>
          </motion.div>
        )}

        {lockOpen && (
          <motion.div
            className="sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLockOpen(false)}
          >
            <motion.div
              className="sheet"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 36 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="sheet-title">{tr('🔒 Trial limit poori ho gayi')}</div>
              <div className="sheet-sub">
                {tr('Is trial me {n} customers tak ki ijazat hai.', { n: TRIAL_LIMIT })}
                {LOCK_EDITS_AT_LIMIT
                  ? tr(' Ab aap purana data dekh sakte hain aur backup le sakte hain. Naye customer ya tabdeeli ke liye unlock code chahiye.')
                  : tr(' Naya customer add karne ke liye unlock code chahiye.')}
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setLockOpen(false);
                  setTab('settings');
                }}
              >
                {tr('🔑 Unlock code daalein')}
              </button>
              <button type="button" className="sheet-cancel" onClick={() => setLockOpen(false)}>
                {tr('Baad me')}
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </>
  );
}