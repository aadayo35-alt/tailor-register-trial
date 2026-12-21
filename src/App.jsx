import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import './index.css';
import { S } from './sindhi';
import { syncReminders } from './notifications';
import { shareMeasurementImage } from './shareImage';
import { exportBackupFile, readBackupFile } from './fileBackup';
import { loadCustomers, syncCustomers } from './db';
import {
  isConfigured,
  signIn,
  signOut,
  backupToDrive,
  restoreFromDrive,
} from './backup';

const BACKUP_META_KEY = 'ustad_paral_fogi_backup_meta_v1';

const emptyForm = {
  id: '',
  name: '',
  phone: '',
  suitCount: '1',
  deliveryDate: '',
  status: 'Pending',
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

const loadMeta = () => {
  try {
    return (
      JSON.parse(localStorage.getItem(BACKUP_META_KEY)) || {
        enabled: false,
        email: '',
        lastBackupAt: null,
      }
    );
  } catch {
    return { enabled: false, email: '', lastBackupAt: null };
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

export default function App() {
  const [customers, setCustomers] = useState([]);
  const [loaded, setLoaded] = useState(false);

  const [tab, setTabRaw] = useState('home'); // home | customers | form | details | backup
  const depthRef = useRef(0);
  const pendingRef = useRef(null);
  const [highlightId, setHighlightId] = useState(null);
  const [showSplash, setShowSplash] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('All');
  const [formData, setFormData] = useState(emptyForm);
  const [selectedId, setSelectedId] = useState(null);
  const [statusPickerFor, setStatusPickerFor] = useState(null);

  const [backupMeta, setBackupMeta] = useState(loadMeta);
  const [bk, setBk] = useState({ busy: false, msg: '', error: false });
  const firstRun = useRef(true);
  const fileInputRef = useRef(null);
  const [fileMsg, setFileMsg] = useState({ msg: '', error: false });

  const selectedCustomer = customers.find((c) => c.id === selectedId) || null;
  const pickerCustomer = customers.find((c) => c.id === statusPickerFor) || null;

  // ---------- Splash: max 2.5 second, CSS bhi khud chhupa deti hai (JS fail ho to bhi block nahi) ----------
  useEffect(() => {
    const t1 = setTimeout(() => setShowSplash(false), 2000);
    const t2 = setTimeout(() => setShowSplash(false), 2500);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  // ---------- Navigation (Android back button + upar wala wapas button) ----------
  // Home = root. Customers / Backup = Home ke upar ek level. Form / Details = unke upar.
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
        setStatusPickerFor(null);
        return;
      }
      depthRef.current = st.depth || 0;
      setTabRaw(st.tab || 'home');
      setStatusPickerFor(st.sheet || null);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const setTab = (next) => {
    if (next === 'home') {
      if (depthRef.current > 0) window.history.go(-depthRef.current);
      else setTabRaw('home');
      return;
    }
    if (next === 'customers' || next === 'backup') {
      if (next === tab) return;
      if (tab === 'home') {
        depthRef.current = 1;
        window.history.pushState({ tab: next, depth: 1 }, '');
        setTabRaw(next);
      } else if (tab === 'customers' || tab === 'backup') {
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

  const openSheet = (id) => {
    depthRef.current += 1;
    window.history.pushState({ tab, depth: depthRef.current, sheet: id }, '');
    setStatusPickerFor(id);
  };

  const closeSheet = () => {
    if (window.history.state?.sheet) window.history.back();
    else setStatusPickerFor(null);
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

  // Save locally + reminders + auto backup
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

  useEffect(() => {
    // Load hone se pehle kuch save nahi karte, warna khali list data mita degi.
    if (!loaded) return;
    syncCustomers(customers).catch((err) => console.warn('Save fail', err));
    syncReminders(customers);

    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    // Khali list kabhi backup nahi karte, warna naye phone par purana backup overwrite ho jaata.
    if (!backupMeta.enabled || customers.length === 0) return;

    const t = setTimeout(async () => {
      try {
        const at = await backupToDrive(customers);
        updateMeta({ lastBackupAt: at });
        setBk({ busy: false, msg: '', error: false });
      } catch {
        setBk({
          busy: false,
          error: true,
          msg: 'Auto backup nahi ho saka. Internet check karein, phir Backup tab se dobara try karein.',
        });
      }
    }, 4000);
    return () => clearTimeout(t);
    // eslint-disable-next-line
  }, [customers, loaded]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      alert('Customer ka naam likhna zaroori hai.');
      return;
    }
    const now = Date.now();
    if (formData.id) {
      setCustomers((prev) =>
        prev.map((c) => (c.id === formData.id ? { ...formData, updatedAt: now } : c))
      );
    } else {
      const newCustomer = {
        ...formData,
        id: now.toString(),
        createdAt: new Date().toLocaleDateString('en-PK'),
        updatedAt: now,
      };
      setCustomers((prev) => [newCustomer, ...prev]);
    }
    setFormData(emptyForm);
    setTab('customers');
  };

  const handleEdit = (customer) => {
    setFormData(customer);
    setTab('form');
  };

  const handleDelete = (id) => {
    if (window.confirm('Kya aap waqai is customer ka record delete karna chahte hain?')) {
      setCustomers((prev) => prev.filter((c) => c.id !== id));
      if (selectedId === id) {
        setSelectedId(null);
        setTab('customers');
      }
    }
  };

  const applyStatus = (id, status) => {
    setCustomers((prev) =>
      prev.map((c) => (c.id === id ? { ...c, status, updatedAt: Date.now() } : c))
    );
    closeSheet();
  };

  const shareAsText = (c) => {
    const text =
      `*Ustad Paral Fogi Tailors*\n` +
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
      await shareMeasurementImage(c);
    } catch (err) {
      if (err?.name === 'AbortError' || /cancel/i.test(err?.message || '')) return;
      shareAsText(c);
    }
  };

  // ---------- Google Drive ----------
  const connectDrive = async () => {
    setBk({ busy: true, msg: 'Google se connect ho raha hai...', error: false });
    try {
      const { email } = await signIn();
      setBk({ busy: true, msg: 'Drive se purana data check ho raha hai...', error: false });
      const remote = await restoreFromDrive();
      const merged = remote ? mergeCustomers(customers, remote) : customers;
      if (remote) setCustomers(merged);
      let at = null;
      if (merged.length) at = await backupToDrive(merged);
      updateMeta({ enabled: true, email, lastBackupAt: at || backupMeta.lastBackupAt });
      setBk({
        busy: false,
        error: false,
        msg: remote
          ? `✅ Connect ho gaya. Drive se ${remote.length} customers ka data aa gaya.`
          : '✅ Connect ho gaya. Ab har tabdeeli automatically backup hogi.',
      });
    } catch (err) {
      setBk({
        busy: false,
        error: true,
        msg: `Connect nahi ho saka: ${err?.message || 'unknown error'}`,
      });
    }
  };

  const backupNow = async () => {
    setBk({ busy: true, msg: 'Backup ho raha hai...', error: false });
    try {
      if (customers.length === 0) throw new Error('Abhi koi customer nahi hai');
      const at = await backupToDrive(customers);
      updateMeta({ lastBackupAt: at });
      setBk({ busy: false, error: false, msg: '✅ Backup mukammal.' });
    } catch (err) {
      setBk({ busy: false, error: true, msg: `Backup fail: ${err?.message}` });
    }
  };

  const restoreNow = async () => {
    setBk({ busy: true, msg: 'Drive se data la rahe hain...', error: false });
    try {
      const remote = await restoreFromDrive();
      if (!remote) {
        setBk({ busy: false, error: true, msg: 'Drive par is account ka koi backup nahi mila.' });
        return;
      }
      setCustomers((prev) => mergeCustomers(prev, remote));
      setBk({ busy: false, error: false, msg: `✅ ${remote.length} customers ka data wapas aa gaya.` });
    } catch (err) {
      setBk({ busy: false, error: true, msg: `Restore fail: ${err?.message}` });
    }
  };

  const disconnectDrive = async () => {
    if (!window.confirm('Drive se disconnect karein? Purana backup Drive par rahega.')) return;
    await signOut();
    updateMeta({ enabled: false, email: '' });
    setBk({ busy: false, error: false, msg: 'Disconnect ho gaya.' });
  };

  // ---------- File backup (bina Google setup ke) ----------
  const exportFile = async () => {
    if (customers.length === 0) {
      setFileMsg({ msg: 'Abhi koi customer nahi hai.', error: true });
      return;
    }
    try {
      const how = await exportBackupFile(customers); // 'downloaded' | 'shared'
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
      const remote = await readBackupFile(file);
      setCustomers((prev) => mergeCustomers(prev, remote));
      setFileMsg({ msg: `✅ ${remote.length} customers ka data wapas aa gaya.`, error: false });
    } catch (err) {
      setFileMsg({ msg: err?.message || 'Restore nahi ho saka', error: true });
    }
  };

  // ---------- Derived ----------
  const filteredCustomers = customers.filter((c) => {
    const matchesSearch =
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      (c.phone && c.phone.includes(search));
    const matchesStatus = filterStatus === 'All' || c.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const totalCount = customers.length;
  const pendingCount = customers.filter((c) => c.status === 'Pending').length;
  const readyCount = customers.filter((c) => c.status === 'Ready').length;

  const lastBackupTs = Math.max(backupMeta.lastBackupAt || 0, backupMeta.lastFileBackupAt || 0);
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
      onClick={() => openSheet(c.id)}
      title="Status chunne ke liye tap karein"
    >
      {c.status} ▾
    </motion.span>
  );

  const splash = showSplash ? (
    <div className="splash" aria-hidden="true">
      <div className="splash-content">
        <div className="splash-title">Ustad Paral Fogi</div>
        <div className="splash-sub">Digital Tailor &amp; Measurement Register</div>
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
            <h1>Ustad Paral Fogi</h1>
            <p>
              {tab === 'details' && selectedCustomer
                ? selectedCustomer.name
                : tab === 'form'
                  ? formData.id
                    ? 'Customer Record Edit'
                    : 'Naya Customer'
                  : tab === 'backup'
                    ? 'Data Backup'
                    : tab === 'customers'
                      ? 'Customers'
                      : 'Digital Tailor & Measurement Register'}
            </p>
          </div>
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
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setFormData(emptyForm);
                    setTab('form');
                  }}
                >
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
              {['All', 'Pending', 'Ready'].map((st) => {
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
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    setFormData(emptyForm);
                    setTab('form');
                  }}
                >
                  + Naya Customer Add Karein
                </button>
                {totalCount === 0 && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ width: '100%', marginTop: '10px' }}
                    onClick={() => setTab('backup')}
                  >
                    ☁️ Google Drive se purana data wapas laayein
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

            <div className="card" hidden={!isConfigured()}>
              <h2 style={{ fontSize: '1.05rem', marginBottom: '6px' }}>☁️ Google Drive Backup</h2>
              <p style={{ fontSize: '0.84rem', color: '#475569', marginBottom: '12px' }}>
                Customers ka data aap ke Google Drive ke private app-folder me save hota hai. Naye phone par app
                install karke isi Google account se connect karein, saara data wapas aa jayega.
              </p>


              {backupMeta.enabled ? (
                <>
                  <div className="notice ok">
                    Connected: <strong>{backupMeta.email || 'Google account'}</strong>
                    <br />
                    Aakhri backup:{' '}
                    {backupMeta.lastBackupAt
                      ? new Date(backupMeta.lastBackupAt).toLocaleString('en-PK')
                      : 'abhi tak nahi'}
                  </div>
                  <div className="btn-row">
                    <button type="button" className="btn btn-primary" disabled={bk.busy} onClick={backupNow}>
                      Backup Abhi Karein
                    </button>
                  </div>
                  <div className="btn-row">
                    <button type="button" className="btn btn-outline" disabled={bk.busy} onClick={restoreNow}>
                      Drive se Restore
                    </button>
                    <button type="button" className="btn btn-danger" disabled={bk.busy} onClick={disconnectDrive}>
                      Disconnect
                    </button>
                  </div>
                </>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={bk.busy || !isConfigured()}
                  onClick={connectDrive}
                >
                  Google se Connect / Data Wapas Layein
                </button>
              )}

              {bk.msg && <div className={`notice ${bk.error ? 'error' : 'ok'}`}>{bk.msg}</div>}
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
          <button
            type="button"
            className="nav-btn"
            onClick={() => {
              setFormData(emptyForm);
              setTab('form');
            }}
          >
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
      </AnimatePresence>
    </div>
    </>
  );
}