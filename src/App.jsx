import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import './index.css';
import './extra.css';
import { S } from './sindhi';
import { syncReminders } from './notifications';
import { shareMeasurementImage } from './shareImage';
import { exportBackupFile, readBackupFile } from './fileBackup';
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

const BACKUP_META_KEY = 'ustad_paral_fogi_backup_meta_v1';

const emptyForm = {
  id: '',
  name: '',
  phone: '',
  suitCount: '1',
  deliveryDate: '',
  status: 'Pending',
  totalAmount: '',
  advance: '',
  kameezLength: '',
  chest: '',
  waist: '',
  shoulder: '',
  sleeves: '',
  collar: '',
  daman: '',
  shalwarLength: '',
  pancha: '',
  asan: '',
  thigh: '',
  collarType: 'Ban Collar',
  pocketType: 'Front + Side',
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
  { value: 'Pending', label: '⏳ Pending' },
  { value: 'Ready', label: '✅ Ready' },
];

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
  if (n < 0) return `Late (${Math.abs(n)} din)`;
  if (n === 0) return 'Aaj';
  if (n === 1) return 'Kal';
  return `${n} din baqi`;
};

// ---------- Paise ka hisaab (sab whole numbers, Rs) ----------
const num = (v) => {
  const n = Number(String(v ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? n : 0;
};
const rs = (n) => `Rs ${Math.round(n).toLocaleString('en-US')}`;
const todayISO = () => {
  const d = new Date();
  const p = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const totalOf = (c) => num(c.totalAmount);
const paidOf = (c) => (c.payments || []).reduce((s, p) => s + num(p.amount), 0);
const hasTotal = (c) => totalOf(c) > 0;
const balanceOf = (c) => Math.max(0, totalOf(c) - paidOf(c));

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
        <label>Dukaan Ka Naam *</label>
        <input type="text" name="shopName" placeholder="Maslan: Al-Madina Tailors" value={f.shopName} onChange={change} />
        {errors.shopName && <div className="field-error">{errors.shopName}</div>}
      </div>
      <div className="form-group">
        <label>Maalik Ka Naam *</label>
        <input type="text" name="ownerName" placeholder="Maslan: Ustad Ali" value={f.ownerName} onChange={change} />
        {errors.ownerName && <div className="field-error">{errors.ownerName}</div>}
      </div>
      <div className="form-group">
        <label>Mobile Number *</label>
        <input type="tel" name="phone" placeholder="0300-1234567" value={f.phone} onChange={change} />
        {errors.phone && <div className="field-error">{errors.phone}</div>}
      </div>
      <div className="form-group">
        <label>Shehar / Address</label>
        <input type="text" name="city" placeholder="Maslan: Larkana" value={f.city} onChange={change} />
      </div>
      <div className="form-group">
        <label>Tagline (optional)</label>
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

  const [tab, setTabRaw] = useState('home'); // home | customers | form | details | backup | settings
  const depthRef = useRef(0);
  const pendingRef = useRef(null);
  const [highlightId, setHighlightId] = useState(null);
  const [showSplash, setShowSplash] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [formData, setFormData] = useState(emptyForm);
  const [selectedId, setSelectedId] = useState(null);

  // sheet: null | 'status:<id>' | 'pay:<id>'
  const [sheet, setSheet] = useState(null);
  const [lockOpen, setLockOpen] = useState(false);
  const [payForm, setPayForm] = useState({ amount: '', date: '', note: '' });
  const [payErr, setPayErr] = useState('');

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
  // Home = root. Customers / Backup / Settings = Home ke upar ek level. Form / Details = unke upar.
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

  const isLevelOne = (t) => t === 'customers' || t === 'backup' || t === 'settings';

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
    syncCustomers(customers).catch((err) => console.warn('Save fail', err));
    syncReminders(customers);
  }, [customers, loaded]);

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
    setTab('form');
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      alert('Customer ka naam likhna zaroori hai.');
      return;
    }
    const isEdit = Boolean(formData.id);
    if ((isEdit && editsLocked) || (!isEdit && addLocked)) {
      setLockOpen(true);
      return;
    }
    const total = Math.round(num(formData.totalAmount));
    const adv = Math.round(num(formData.advance));
    if (total > 0 && adv > total) {
      alert('Advance total raqam se zyada nahi ho sakta.');
      return;
    }
    // eslint-disable-next-line no-unused-vars
    const { advance, ...rest } = formData;
    const base = { ...rest, totalAmount: total > 0 ? String(total) : '' };
    const now = Date.now();
    if (isEdit) {
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === formData.id ? { ...base, payments: c.payments || [], updatedAt: now } : c
        )
      );
    } else {
      const newCustomer = {
        ...base,
        id: now.toString(),
        createdAt: new Date().toLocaleDateString('en-PK'),
        updatedAt: now,
        payments: adv > 0 ? [{ id: now.toString(), date: todayISO(), amount: adv, note: 'Advance' }] : [],
      };
      setCustomers((prev) => [newCustomer, ...prev]);
    }
    setFormData(emptyForm);
    setTab('customers');
  };

  const handleEdit = (customer) => {
    if (editsLocked) {
      setLockOpen(true);
      return;
    }
    setFormData({ ...emptyForm, ...customer, advance: '' });
    setTab('form');
  };

  const handleDelete = (id) => {
    if (editsLocked) {
      setLockOpen(true);
      return;
    }
    if (window.confirm('Kya aap waqai is customer ka record delete karna chahte hain?')) {
      setCustomers((prev) => prev.filter((c) => c.id !== id));
      if (selectedId === id) {
        setSelectedId(null);
        setTab('customers');
      }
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
    setPayForm({ amount: '', date: todayISO(), note: '' });
    setPayErr('');
    openSheet(`pay:${id}`);
  };

  const savePayment = (id) => {
    const c = customers.find((x) => x.id === id);
    if (!c) return;
    const amt = Math.round(num(payForm.amount));
    if (amt <= 0) {
      setPayErr('Raqam sahi likhein (0 se zyada).');
      return;
    }
    const bal = balanceOf(c);
    if (
      hasTotal(c) &&
      amt > bal &&
      !window.confirm(`Baaki sirf ${rs(bal)} hai, aap ${rs(amt)} likh rahe hain. Phir bhi save karein?`)
    ) {
      return;
    }
    const now = Date.now();
    setCustomers((prev) =>
      prev.map((x) =>
        x.id === id
          ? {
              ...x,
              payments: [
                ...(x.payments || []),
                { id: String(now), date: payForm.date || todayISO(), amount: amt, note: payForm.note.trim() },
              ],
              updatedAt: now,
            }
          : x
      )
    );
    closeSheet();
  };

  const deletePayment = (customerId, paymentId) => {
    if (editsLocked) {
      setLockOpen(true);
      return;
    }
    if (!window.confirm('Ye payment delete karein?')) return;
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
      `\n*${S.kameez} ${S.kameezTitle}:*\n` +
      `${S.length}: ${c.kameezLength || '-'} | ${S.chest}: ${c.chest || '-'} | ${S.waist}: ${c.waist || '-'}\n` +
      `${S.shoulder}: ${c.shoulder || '-'} | ${S.sleeves}: ${c.sleeves || '-'} | ${S.collar}: ${c.collar || '-'}\n` +
      `\n*${S.shalwarTitle}:*\n` +
      `${S.length}: ${c.shalwarLength || '-'} | ${S.pancha}: ${c.pancha || '-'} | ${S.asan}: ${c.asan || '-'}`;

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

  // ---------- File backup ----------
  const exportFile = async () => {
    if (customers.length === 0) {
      setFileMsg({ msg: 'Abhi koi customer nahi hai.', error: true });
      return;
    }
    try {
      const how = await exportBackupFile(customers, { profile }); // 'downloaded' | 'shared'
      // Android share menu ye nahi batata ke file asal me save hui ya nahi, isliye user se pooch lete hain.
      const saved =
        how === 'downloaded' ||
        window.confirm(
          'Kya backup file Google Drive ya phone me save ho gayi?\n\nOK = Haan, save ho gayi\nCancel = Nahi'
        );
      if (saved) {
        updateMeta({ lastFileBackupAt: Date.now() });
        setFileMsg({ msg: '✅ Backup mukammal. Home par backup ki tareekh update ho gayi.', error: false });
      } else {
        setFileMsg({ msg: 'Backup save nahi hua. Dobara try karein.', error: true });
      }
    } catch (err) {
      setFileMsg({ msg: `Backup nahi ban saka: ${err?.message}`, error: true });
    }
  };

  const importFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const res = await readBackupFile(file);
      setCustomers((prev) => mergeCustomers(prev, res.customers));
      setFileMsg({ msg: `✅ ${res.customers.length} customers ka data wapas aa gaya.`, error: false });
    } catch (err) {
      setFileMsg({ msg: err?.message || 'Restore nahi ho saka', error: true });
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
          msg: `✅ ${res.customers.length} customers wapas aa gaye. Is backup me dukaan ka profile nahi tha, neeche profile bharein.`,
          error: false,
        });
      }
    } catch (err) {
      setSetupMsg({ msg: err?.message || 'Restore nahi ho saka', error: true });
    }
  };

  // ---------- Unlock ----------
  const doUnlock = () => {
    if (tryUnlock(codeInput)) {
      setLicense(getLicense());
      setCodeInput('');
      setUnlockMsg({ msg: '✅ Unlock ho gaya. Ab customers ki koi limit nahi.', error: false });
    } else {
      setUnlockMsg({
        msg: 'Code sahi nahi hai. Device ID dobara bhej kar naya code mangwayein.',
        error: true,
      });
    }
  };

  const shareDeviceId = () => {
    const text = `Mera Device ID: ${license.installId}`;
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
  const totalBaaki = withTotal.reduce((s, c) => s + balanceOf(c), 0);
  const topBaaki = withTotal
    .filter((c) => balanceOf(c) > 0)
    .sort((a, b) => balanceOf(b) - balanceOf(a))
    .slice(0, 5);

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
      title="Status chunne ke liye tap karein"
    >
      {c.status} ▾
    </motion.span>
  );

  const splash = showSplash ? (
    <div className="splash" aria-hidden="true">
      <div className="splash-content">
        <div className="splash-title">{profile?.shopName || 'Tailor Register'}</div>
        <div className="splash-sub">{profile?.tagline || DEFAULT_TAGLINE}</div>
      </div>
    </div>
  ) : null;

  if (!loaded) {
    return (
      <>
        {splash}
        <div className="app-container">
          <div className="content" style={{ textAlign: 'center', padding: '80px 16px', color: '#64748b' }}>
            Data load ho raha hai...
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
                <p>Pehli baar setup</p>
              </div>
            </div>
          </header>
          <div className="content">
            <div className="card">
              <h2 style={{ fontSize: '1.05rem', marginBottom: '6px' }}>🏪 Dukaan Ka Profile</h2>
              <p className="muted">Ye naam aur number app ke upar aur customers ko bheji gayi naap par nazar aayenge.</p>
              <ProfileForm
                initial={customers.length > 0 ? { shopName: LEGACY_SHOP_NAME } : {}}
                submitLabel="Save Karke Shuru Karein"
                onSubmit={(f) => setProfile(saveProfile(f))}
              />
            </div>
            <div className="card">
              <h2 style={{ fontSize: '1.05rem', marginBottom: '6px' }}>📥 Purana Backup Hai?</h2>
              <p className="muted">
                Naye phone par ya dobara install ke baad, backup file chunein. Profile aur customers sab wapas aa jayenge.
              </p>
              <button type="button" className="btn btn-outline" style={{ width: '100%' }} onClick={() => setupFileRef.current?.click()}>
                Backup File se Restore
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
                    ? 'Customer Record Edit'
                    : 'Naya Customer'
                  : tab === 'backup'
                    ? 'Data Backup'
                    : tab === 'settings'
                      ? 'Profile aur Unlock'
                      : tab === 'customers'
                        ? 'Customers'
                        : profile.tagline}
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
                <span>Total Customers</span>
              </motion.div>
              <motion.div whileTap={{ scale: 0.96 }} className="stat-card" onClick={() => openCustomersFiltered('Pending')}>
                <h3 style={{ color: '#d97706' }}>{pendingCount}</h3>
                <span>Pending Suits</span>
              </motion.div>
              <motion.div whileTap={{ scale: 0.96 }} className="stat-card" onClick={() => openCustomersFiltered('Ready')}>
                <h3>{readyCount}</h3>
                <span>Ready Suits</span>
              </motion.div>
            </div>

            {!license.unlocked && (
              <div className={`trial-card ${locked ? 'locked' : ''}`}>
                <div className="trial-title">{locked ? '🔒 Trial limit poori ho gayi' : '🧪 Trial version'}</div>
                <div className="trial-sub">
                  Customers: {customers.length}/{TRIAL_LIMIT}
                  {locked
                    ? LOCK_EDITS_AT_LIMIT
                      ? ' • ab sirf dekh sakte hain aur backup le sakte hain'
                      : ' • ab naye customer add nahi ho sakte'
                    : ''}
                </div>
                <button type="button" className="btn btn-outline" style={{ width: '100%' }} onClick={() => setTab('settings')}>
                  🔑 Unlock code daalein
                </button>
              </div>
            )}

            {(customers.length > 0 || backupState !== 'none') && (
              <div className={`bk-card ${backupState === 'none' ? 'red' : backupState === 'old' ? 'orange' : 'green'}`}>
                {backupState === 'ok' ? (
                  <div className="bk-title">✅ Last backup: {lastBackupLabel}</div>
                ) : (
                  <>
                    <div className="bk-title">
                      ⚠️{' '}
                      {backupState === 'none'
                        ? 'Abhi tak backup nahi liya'
                        : `${backupAgeDays} din se backup nahi liya`}
                    </div>
                    <button type="button" className="btn btn-outline" style={{ width: '100%' }} onClick={() => setTab('backup')}>
                      Abhi Backup Lein
                    </button>
                  </>
                )}
              </div>
            )}

            {withTotal.length > 0 && (
              <div className={`bal-card ${totalBaaki > 0 ? 'due' : 'clear'}`}>
                <div className="bal-title">💰 Kul Baaki Raqam</div>
                <div className="bal-amount">{rs(totalBaaki)}</div>
                {topBaaki.map((c) => (
                  <div key={c.id} className="bal-row" onClick={() => openCustomerFromHome(c.id)}>
                    <span>{c.name}</span>
                    <strong>{rs(balanceOf(c))}</strong>
                  </div>
                ))}
                {topBaaki.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ width: '100%', marginTop: '8px' }}
                    onClick={() => openCustomersFiltered('Baaki')}
                  >
                    Sab baaki wale dekhein
                  </button>
                )}
              </div>
            )}

            {urgent.length > 0 && (
              <div className="urgent-box">
                <div className="urgent-title">⏰ Jaldi Tayyar Karein ({urgent.length})</div>
                {urgent.map((c) => {
                  const n = daysLeft(c.deliveryDate);
                  return (
                    <div key={c.id} className="urgent-row" onClick={() => openCustomerFromHome(c.id)}>
                      <span>
                        {c.name} • {c.suitCount || 1} suit
                      </span>
                      <strong className={n <= 0 ? 'late' : ''}>{dueLabel(n)}</strong>
                    </div>
                  );
                })}
              </div>
            )}

            {customers.length === 0 && (
              <div className="card" style={{ textAlign: 'center', padding: '24px 14px' }}>
                <p style={{ color: '#64748b', marginBottom: '12px' }}>Abhi koi customer record nahi hai.</p>
                <button type="button" className="btn btn-primary" onClick={openAdd}>
                  + Naya Customer Add Karein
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
              placeholder="Naam ya mobile number se search karein..."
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
                    <span className="filter-label">{st}</span>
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
                <p style={{ color: '#64748b', marginBottom: '12px' }}>
                  Abhi koi customer record nahi mila.
                </p>
                <button type="button" className="btn btn-primary" onClick={openAdd}>
                  + Naya Customer Add Karein
                </button>
                {totalCount === 0 && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ width: '100%', marginTop: '10px' }}
                    onClick={() => setTab('backup')}
                  >
                    📥 Purane backup se data wapas laayein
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
                          {c.phone ? `📞 ${c.phone}` : 'No phone'} • Suits: {c.suitCount || 1}
                          {c.deliveryDate ? ` • 📅 ${c.deliveryDate}` : ''}
                        </div>
                      </div>
                      {renderBadge(c)}
                    </div>

                    {(hasTotal(c) || paidOf(c) > 0) && (
                      <div className="money-line">
                        <span>
                          Total: {rs(totalOf(c))} | Mila: {rs(paidOf(c))}
                        </span>
                        {hasTotal(c) &&
                          (balanceOf(c) > 0 ? (
                            <span className="chip chip-baaki">Baaki {rs(balanceOf(c))}</span>
                          ) : (
                            <span className="chip chip-paid">Paid ✓</span>
                          ))}
                      </div>
                    )}

                    <div className="measure-preview sd" lang="sd" dir="rtl">
                      <div><strong>{S.kameez} {S.length}:</strong> {c.kameezLength || '-'}</div>
                      <div><strong>{S.chest}:</strong> {c.chest || '-'}</div>
                      <div><strong>{S.shoulder}:</strong> {c.shoulder || '-'}</div>
                      <div><strong>{S.sleeves}:</strong> {c.sleeves || '-'}</div>
                      <div><strong>{S.shalwar} {S.length}:</strong> {c.shalwarLength || '-'}</div>
                      <div><strong>{S.pancha}:</strong> {c.pancha || '-'}</div>
                    </div>

                    <div className="btn-row">
                      <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => {
                          setSelectedId(c.id);
                          setTab('details');
                        }}
                      >
                        Full Naap
                      </button>
                      <button type="button" className="btn btn-outline" onClick={() => handleEdit(c)}>
                        Edit
                      </button>
                      <button type="button" className="btn btn-whatsapp" onClick={() => shareOnWhatsApp(c)}>
                        WhatsApp
                      </button>
                    </div>
                    <div className="btn-row">
                      <button type="button" className="btn btn-outline" onClick={() => openPay(c.id)}>
                        💰 Payment add karein
                      </button>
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
            className="content"
            onSubmit={handleSave}
          >
            <div className="card">
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '12px',
                  gap: '8px',
                }}
              >
                <h2 style={{ fontSize: '1.05rem', margin: 0 }}>
                  {formData.id ? 'Customer Record Edit Karein' : 'Naya Customer & Naap'}
                </h2>
              </div>

              <div className="form-group">
                <label>Customer Ka Naam *</label>
                <input type="text" name="name" placeholder="Maslan: Muhammad Ali" value={formData.name} onChange={handleChange} required />
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label>Mobile Number</label>
                  <input type="tel" name="phone" placeholder="0300-1234567" value={formData.phone} onChange={handleChange} />
                </div>
                <div className="form-group">
                  <label>Suits Ki Tadaad</label>
                  <input type="number" name="suitCount" min="1" value={formData.suitCount} onChange={handleChange} />
                </div>
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label>Delivery Date</label>
                  <input type="date" name="deliveryDate" value={formData.deliveryDate} onChange={handleChange} />
                </div>
                <div className="form-group">
                  <label>Order Status</label>
                  <select name="status" value={formData.status} onChange={handleChange}>
                    <option value="Pending">Pending</option>
                    <option value="Ready">Ready</option>
                  </select>
                </div>
              </div>

              <div className="form-grid">
                <div className="form-group">
                  <label>Total Raqam (Rs)</label>
                  <input type="tel" inputMode="numeric" name="totalAmount" placeholder="Maslan: 4500" value={formData.totalAmount} onChange={handleChange} />
                </div>
                {formData.id ? (
                  <div className="form-group">
                    <label>Payments</label>
                    <div className="muted" style={{ marginTop: '10px' }}>Customers page par &quot;Payment add karein&quot; dabayein</div>
                  </div>
                ) : (
                  <div className="form-group">
                    <label>Advance Mila (Rs)</label>
                    <input type="tel" inputMode="numeric" name="advance" placeholder="Maslan: 1000" value={formData.advance} onChange={handleChange} />
                  </div>
                )}
              </div>

              <div className="section-title sd" lang="sd" dir="rtl">{S.kameezTitle}</div>
              <div className="form-grid">
                {[
                  ['kameezLength', S.length, '38'],
                  ['chest', S.chest, '22'],
                  ['waist', S.waist, '20'],
                  ['shoulder', S.shoulder, '18'],
                  ['sleeves', S.sleeves, '23.5'],
                  ['collar', S.collar, '15.5'],
                  ['daman', S.daman, '22'],
                ].map(([name, label, ph]) => (
                  <div className="form-group" key={name}>
                    <label className="sd" lang="sd" dir="rtl">{label}</label>
                    <input type="text" inputMode="decimal" name={name} placeholder={ph} value={formData[name]} onChange={handleChange} />
                  </div>
                ))}
                <div className="form-group">
                  <label className="sd" lang="sd" dir="rtl">{S.collarStyle}</label>
                  <select className="sd" name="collarType" value={formData.collarType} onChange={handleChange}>
                    {Object.entries(S.collarTypes).map(([val, label]) => (
                      <option key={val} value={val}>{label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="section-title sd" lang="sd" dir="rtl">{S.shalwarTitle}</div>
              <div className="form-grid">
                {[
                  ['shalwarLength', S.length, '39'],
                  ['pancha', S.pancha, '8'],
                  ['asan', S.asan, '15'],
                  ['thigh', S.thigh, '14'],
                ].map(([name, label, ph]) => (
                  <div className="form-group" key={name}>
                    <label className="sd" lang="sd" dir="rtl">{label}</label>
                    <input type="text" inputMode="decimal" name={name} placeholder={ph} value={formData[name]} onChange={handleChange} />
                  </div>
                ))}
              </div>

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

              <button type="submit" className="btn btn-primary">
                Save Customer Record
              </button>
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
                    {selectedCustomer.phone || 'No Phone'} • Suits: {selectedCustomer.suitCount || 1}
                    {selectedCustomer.deliveryDate ? ` • 📅 ${selectedCustomer.deliveryDate}` : ''}
                  </div>
                </div>
                {renderBadge(selectedCustomer)}
              </div>

              <div className="section-title">Payment / Hisaab</div>
              <div className="pay-sum">
                <div>
                  Total
                  <strong>{hasTotal(selectedCustomer) ? rs(totalOf(selectedCustomer)) : '-'}</strong>
                </div>
                <div>
                  Mila
                  <strong>{rs(paidOf(selectedCustomer))}</strong>
                </div>
                <div className={balanceOf(selectedCustomer) > 0 ? 'due' : ''}>
                  Baaki
                  <strong>{hasTotal(selectedCustomer) ? rs(balanceOf(selectedCustomer)) : '-'}</strong>
                </div>
              </div>
              {(selectedCustomer.payments || []).map((p) => (
                <div className="pay-row" key={p.id}>
                  <span>
                    {p.date} • <strong>{rs(num(p.amount))}</strong>
                    {p.note ? ` • ${p.note}` : ''}
                  </span>
                  <button type="button" className="pay-del" onClick={() => deletePayment(selectedCustomer.id, p.id)}>
                    🗑
                  </button>
                </div>
              ))}
              <div className="btn-row">
                <button type="button" className="btn btn-outline" onClick={() => openPay(selectedCustomer.id)}>
                  💰 Payment add karein
                </button>
              </div>

              <div className="section-title sd" lang="sd" dir="rtl">{S.fullKameez}</div>
              <div className="measure-preview sd" lang="sd" dir="rtl">
                <div><strong>{S.length}:</strong> {selectedCustomer.kameezLength || '-'}</div>
                <div><strong>{S.chest}:</strong> {selectedCustomer.chest || '-'}</div>
                <div><strong>{S.waist}:</strong> {selectedCustomer.waist || '-'}</div>
                <div><strong>{S.shoulder}:</strong> {selectedCustomer.shoulder || '-'}</div>
                <div><strong>{S.sleeves}:</strong> {selectedCustomer.sleeves || '-'}</div>
                <div><strong>{S.collar}:</strong> {selectedCustomer.collar || '-'}</div>
                <div><strong>{S.daman}:</strong> {selectedCustomer.daman || '-'}</div>
                <div>
                  <strong>{S.collarStyle}:</strong>{' '}
                  {S.collarTypes[selectedCustomer.collarType] || selectedCustomer.collarType || '-'}
                </div>
              </div>

              <div className="section-title sd" lang="sd" dir="rtl">{S.fullShalwar}</div>
              <div className="measure-preview sd" lang="sd" dir="rtl">
                <div><strong>{S.length}:</strong> {selectedCustomer.shalwarLength || '-'}</div>
                <div><strong>{S.pancha}:</strong> {selectedCustomer.pancha || '-'}</div>
                <div><strong>{S.asan}:</strong> {selectedCustomer.asan || '-'}</div>
                <div><strong>{S.thigh}:</strong> {selectedCustomer.thigh || '-'}</div>
              </div>

              {selectedCustomer.notes && (
                <div className="sd" lang="sd" dir="rtl" style={{ marginTop: '10px', fontSize: '0.9rem', color: '#334155' }}>
                  <strong>{S.notes}:</strong> {selectedCustomer.notes}
                </div>
              )}

              <div className="btn-row" style={{ marginTop: '16px' }}>
                <button type="button" className="btn btn-whatsapp" onClick={() => shareOnWhatsApp(selectedCustomer)}>
                  Share WhatsApp
                </button>
                <button type="button" className="btn btn-outline" onClick={() => handleEdit(selectedCustomer)}>
                  Edit
                </button>
                <button type="button" className="btn btn-danger" onClick={() => handleDelete(selectedCustomer.id)}>
                  Delete
                </button>
              </div>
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
              <h2 style={{ fontSize: '1.05rem', marginBottom: '6px' }}>💾 Data Ka Backup</h2>
              <p style={{ fontSize: '0.84rem', color: '#475569', marginBottom: '12px' }}>
                <strong>Backup:</strong> neeche wala button dabayein, phir Google Drive chunein aur Save karein.
                <br />
                <strong>Naye phone par:</strong> app install karein, &quot;Backup File se Restore&quot; dabayein aur
                Drive se wo file chunein. Saara data wapas aa jayega.
              </p>
              <button type="button" className="btn btn-primary" onClick={exportFile}>
                📤 Backup File Banayein (Drive me Save)
              </button>
              <div className="btn-row">
                <button type="button" className="btn btn-outline" onClick={() => fileInputRef.current?.click()}>
                  📥 Backup File se Restore
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={importFile}
              />
              {fileMsg.msg && <div className={`notice ${fileMsg.error ? 'error' : 'ok'}`}>{fileMsg.msg}</div>}
              <p style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '8px' }}>
                Tip: har hafte ya bare order ke baad backup zaroor lein.
              </p>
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
              <h2 style={{ fontSize: '1.05rem', marginBottom: '10px' }}>🏪 Dukaan Ka Profile</h2>
              <ProfileForm
                initial={profile}
                submitLabel="Profile Save Karein"
                onSubmit={(f) => {
                  const saved = saveProfile(f);
                  if (saved) {
                    setProfile(saved);
                    setSettingsMsg('✅ Profile save ho gaya.');
                  }
                }}
              />
              {settingsMsg && <div className="notice ok">{settingsMsg}</div>}
            </div>

            <div className="card">
              <h2 style={{ fontSize: '1.05rem', marginBottom: '6px' }}>🔑 Trial / Unlock</h2>
              {license.unlocked ? (
                <div className="notice ok">✅ Full version unlock hai. Customers ki koi limit nahi.</div>
              ) : (
                <>
                  <p className="muted">
                    Trial me {TRIAL_LIMIT} customers tak add kar sakte hain. Abhi: {customers.length}/{TRIAL_LIMIT}.
                    Unlock code ke liye neeche wala Device ID bhejein.
                  </p>
                  <div className="devid-box">
                    <span>Aap ka Device ID</span>
                    <strong>{license.installId}</strong>
                  </div>
                  <button type="button" className="btn btn-outline" style={{ width: '100%' }} onClick={shareDeviceId}>
                    📤 Device ID WhatsApp par bhejein
                  </button>
                  <div className="form-group" style={{ marginTop: '12px' }}>
                    <label>Unlock Code</label>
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
                    Unlock Karein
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
            <span>Home</span>
          </button>
          <button
            type="button"
            className={`nav-btn ${tab === 'customers' || tab === 'details' ? 'active' : ''}`}
            onClick={() => setTab('customers')}
          >
            <span className="nav-ico">📋</span>
            <span>Customers ({totalCount})</span>
          </button>
          <button type="button" className="nav-btn" onClick={openAdd}>
            <span className="nav-ico">➕</span>
            <span>Add</span>
          </button>
          <button
            type="button"
            className={`nav-btn ${tab === 'backup' ? 'active' : ''}`}
            onClick={() => setTab('backup')}
          >
            <span className="nav-ico">☁️</span>
            <span>Backup</span>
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
              <div className="sheet-title">Status chunein</div>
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
                Cancel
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
              <div className="sheet-title">💰 Payment add karein</div>
              <div className="sheet-sub">
                {payCustomer.name}
                {hasTotal(payCustomer) ? ` • Baaki: ${rs(balanceOf(payCustomer))}` : ''}
              </div>
              <div className="form-group">
                <label>Raqam (Rs)</label>
                <input
                  type="tel"
                  inputMode="numeric"
                  placeholder="Maslan: 1500"
                  value={payForm.amount}
                  onChange={(e) => setPayForm((p) => ({ ...p, amount: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label>Tareekh</label>
                <input
                  type="date"
                  value={payForm.date}
                  onChange={(e) => setPayForm((p) => ({ ...p, date: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label>Note (optional)</label>
                <input
                  type="text"
                  placeholder="Maslan: Baaki raqam"
                  value={payForm.note}
                  onChange={(e) => setPayForm((p) => ({ ...p, note: e.target.value }))}
                />
              </div>
              {payErr && <div className="field-error" style={{ marginBottom: '8px' }}>{payErr}</div>}
              <button type="button" className="btn btn-primary" onClick={() => savePayment(payCustomer.id)}>
                Payment Save Karein
              </button>
              <button type="button" className="sheet-cancel" onClick={() => closeSheet()}>
                Cancel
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
              <div className="sheet-title">🔒 Trial limit poori ho gayi</div>
              <div className="sheet-sub">
                Is trial me {TRIAL_LIMIT} customers tak ki ijazat hai.
                {LOCK_EDITS_AT_LIMIT
                  ? ' Ab aap purana data dekh sakte hain aur backup le sakte hain. Naye customer ya tabdeeli ke liye unlock code chahiye.'
                  : ' Naya customer add karne ke liye unlock code chahiye.'}
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setLockOpen(false);
                  setTab('settings');
                }}
              >
                🔑 Unlock code daalein
              </button>
              <button type="button" className="sheet-cancel" onClick={() => setLockOpen(false)}>
                Baad me
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </>
  );
}
