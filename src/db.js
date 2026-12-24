// Customers ka storage. Phone par: SQLite database. Browser (npm run dev): localStorage.
// Agar SQLite kisi wajah se start na ho, app band nahi hoti, localStorage par wapas chali jati hai.
import { Capacitor } from '@capacitor/core';

const DB_NAME = 'ustad_paral_fogi';
const OLD_KEY = 'ustad_paral_fogi_customers_v1'; // purana localStorage data
// Nishaan: SQLite band hone par localStorage me naya kaam hua hai, jo database me dalna baaki hai.
const PENDING_KEY = 'ustad_paral_fogi_pending_local';

// SQLite ON hai. Kabhi band karna ho to USE_SQLITE = false karein (app localStorage par chalegi).
const USE_SQLITE = true;

async function loadSqlitePlugin() {
  return await import('@capacitor-community/sqlite');
}

let mode = null; // 'sqlite' | 'local'
let conn = null;
const cache = new Map(); // id -> JSON string (jo DB me abhi saved hai)

const readLocal = () => {
  try {
    const saved = localStorage.getItem(OLD_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
};

const UPSERT =
  'INSERT OR REPLACE INTO customers (id, name, phone, status, delivery_date, updated_at, data) VALUES (?,?,?,?,?,?,?)';

const row = (c) => [
  String(c.id),
  c.name || '',
  c.phone || '',
  c.status || 'Pending',
  c.deliveryDate || '',
  Number(c.updatedAt) || 0,
  JSON.stringify(c),
];

async function openSqlite() {
  const { CapacitorSQLite, SQLiteConnection } = await loadSqlitePlugin();
  const sqlite = new SQLiteConnection(CapacitorSQLite);

  const consistent = (await sqlite.checkConnectionsConsistency()).result;
  const exists = (await sqlite.isConnection(DB_NAME, false)).result;
  const db =
    consistent && exists
      ? await sqlite.retrieveConnection(DB_NAME, false)
      : await sqlite.createConnection(DB_NAME, false, 'no-encryption', 1, false);

  await db.open();
  await db.execute(`
    CREATE TABLE IF NOT EXISTS customers (
      id TEXT PRIMARY KEY NOT NULL,
      name TEXT NOT NULL,
      phone TEXT,
      status TEXT,
      delivery_date TEXT,
      updated_at INTEGER,
      data TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_customers_status ON customers(status);
    CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(name);
  `);
  return db;
}

async function doLoad() {
  cache.clear();

  if (USE_SQLITE && Capacitor.isNativePlatform()) {
    try {
      conn = await openSqlite();
      mode = 'sqlite';

      let rows = (await conn.query('SELECT data FROM customers')).values || [];

      // Pichli baar SQLite start na hui ho to us waqt ka kaam pehle database me milate hain.
      // Jo record zyada naya (ya barabar) ho wohi rehta hai. Database se kuch delete nahi hota.
      if (localStorage.getItem(PENDING_KEY)) {
        const saved = new Map(rows.map((r) => JSON.parse(r.data)).map((c) => [String(c.id), c]));
        const newer = readLocal().filter((c) => {
          const inDb = saved.get(String(c.id));
          return !inDb || (Number(c.updatedAt) || 0) >= (Number(inDb.updatedAt) || 0);
        });
        if (newer.length) {
          await conn.executeSet(newer.map((c) => ({ statement: UPSERT, values: row(c) })));
          rows = (await conn.query('SELECT data FROM customers')).values || [];
        }
        localStorage.removeItem(PENDING_KEY);
      }

      // Agar database khali ho lekin localStorage ki copy me data ho (pehli baar ya DB kharab hone par),
      // to wahan se wapas le aate hain. Dono khali hon to kuch nahi hota.
      if (rows.length === 0) {
        const old = readLocal();
        if (old.length) {
          await conn.executeSet(old.map((c) => ({ statement: UPSERT, values: row(c) })));
          rows = (await conn.query('SELECT data FROM customers')).values || [];
        }
      }

      const list = rows.map((r) => JSON.parse(r.data));
      list.forEach((c) => cache.set(String(c.id), JSON.stringify(c)));
      return list.sort((a, b) => Number(b.id) - Number(a.id));
    } catch (err) {
      console.warn('SQLite start nahi hui, localStorage use ho raha hai', err);
      // Database ka milaap adhoora reh gaya ho to nishaan waisa hi rehta hai.
      conn = null;
      cache.clear();
    }
  }

  mode = 'local';
  const list = readLocal();
  list.forEach((c) => cache.set(String(c.id), JSON.stringify(c)));
  return list;
}

// Ek hi baar load hota hai (StrictMode me do baar call hone par bhi safe).
let loading = null;
export const loadCustomers = () => loading || (loading = doLoad());

// Sirf badle hue ya naye customers likhta hai, aur delete hue hue hatata hai.
export async function syncCustomers(list) {
  if (!mode) return;

  if (mode === 'local') {
    const changed = list.length !== cache.size || list.some((c) => cache.get(String(c.id)) !== JSON.stringify(c));
    localStorage.setItem(OLD_KEY, JSON.stringify(list));
    if (changed && Capacitor.isNativePlatform()) localStorage.setItem(PENDING_KEY, '1');
    return;
  }

  const seen = new Set();
  const changed = [];
  for (const c of list) {
    const id = String(c.id);
    seen.add(id);
    if (cache.get(id) !== JSON.stringify(c)) changed.push(c);
  }
  const removed = [...cache.keys()].filter((id) => !seen.has(id));
  if (!changed.length && !removed.length) return;

  const set = [
    ...changed.map((c) => ({ statement: UPSERT, values: row(c) })),
    ...removed.map((id) => ({ statement: 'DELETE FROM customers WHERE id = ?', values: [id] })),
  ];
  await conn.executeSet(set);
  // Extra hifazat: localStorage me bhi ek copy (agar jagah na ho to chhor dete hain).
  try {
    localStorage.setItem(OLD_KEY, JSON.stringify(list));
  } catch {
    /* ignore */
  }
  changed.forEach((c) => cache.set(String(c.id), JSON.stringify(c)));
  removed.forEach((id) => cache.delete(id));
}