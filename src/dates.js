const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "2026-12-31" -> "31 Dec 2026". Kuch aur ho (ya galat) to jaisa hai waisa hi wapas.
export function fmtDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!m) return iso || '';
  return `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}`;
}

// Aaj ki date, phone ke apne waqt ke hisaab se, "YYYY-MM-DD" me (calendar ke min ke liye).
export function todayISO() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

// Aaj ki date "22 Dec 2026" jaisi (customer add karne ki date).
export const todayLabel = () => fmtDate(todayISO());

// "2026-12-31" -> "2026-12" (month filter ke liye). Galat input par ''.
export const monthKey = (iso) => (/^\d{4}-\d{2}/.test(iso || '') ? iso.slice(0, 7) : '');

// Is mahine ka key, phone ke waqt ke hisaab se.
export const currentMonthKey = () => todayISO().slice(0, 7);

// "2026-12" -> "Dec 2026"
export function monthLabel(key) {
  const m = /^(\d{4})-(\d{2})$/.exec(key || '');
  return m ? `${MONTHS[Number(m[2]) - 1]} ${m[1]}` : key || '';
}

// Date ISO, month key ke andar hai ya nahi.
export const inMonth = (iso, key) => monthKey(iso) === key;
