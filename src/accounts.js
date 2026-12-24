// Ek hi jagah hisaab: Home, Customer card, Hisaab page, Receipt aur Report sab isi ko use karte hain.
// gross (totalAmount) - discount = netTotal ; pending = netTotal - received
// Purane records (bina discount / bina method ke payments) bhi chalte hain.
import { monthKey } from './dates';
import { lang } from './lang';

export const num = (v) => {
  const n = Number(String(v ?? '').replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? n : 0;
};
export const rs = (n) => `Rs ${Math.round(n).toLocaleString('en-US')}`;

export const PAY_METHODS = ['Cash', 'Easypaisa', 'JazzCash', 'Bank', 'Other'];

export function calcAccount(c) {
  const gross = num(c?.totalAmount);
  const discount = Math.min(num(c?.discount), gross); // chhoot total se zyada nahi ho sakti
  const netTotal = gross - discount;
  const received = (c?.payments || []).reduce((s, p) => s + num(p.amount), 0);
  const pending = Math.max(0, netTotal - received);
  const pct = netTotal > 0 ? Math.min(100, Math.round((received / netTotal) * 100)) : 0;
  let status = 'Unpaid';
  if (netTotal > 0 && received >= netTotal) status = 'Paid';
  else if (received > 0) status = 'Partial';
  return { gross, discount, netTotal, received, pending, pct, status };
}

export function sumAccounts(customers) {
  return customers.reduce(
    (t, c) => {
      const a = calcAccount(c);
      t.gross += a.gross;
      t.discount += a.discount;
      t.netTotal += a.netTotal;
      t.received += a.received;
      t.pending += a.pending;
      return t;
    },
    { gross: 0, discount: 0, netTotal: 0, received: 0, pending: 0 }
  );
}

// Sabse naya payment (date, phir id ke hisaab se).
export const latestPayment = (c) =>
  [...(c?.payments || [])].sort(
    (a, b) => String(a.date || '').localeCompare(String(b.date || '')) || Number(a.id) - Number(b.id)
  ).pop() || null;

// Kisi ek din (YYYY-MM-DD) me sab customers ki wasooli.
export const receivedOnDate = (customers, iso) =>
  customers.reduce(
    (s, c) => s + (c.payments || []).filter((p) => p.date === iso).reduce((x, p) => x + num(p.amount), 0),
    0
  );

// Kisi mahine (YYYY-MM) me sab customers ki wasooli.
export const receivedInMonth = (customers, key) =>
  customers.reduce(
    (s, c) =>
      s + (c.payments || []).filter((p) => monthKey(p.date) === key).reduce((x, p) => x + num(p.amount), 0),
    0
  );

// WhatsApp link (03xx -> 92xx).
export function buildPhoneUrl(phone, text) {
  const clean = String(phone || '').replace(/[^0-9]/g, '');
  const wa = clean.startsWith('03') ? '92' + clean.slice(1) : clean;
  return wa
    ? `https://wa.me/${wa}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
}

// Baaki raqam ki naram yaad dehani.
export function reminderText(c, shopName) {
  const a = calcAccount(c);
  const ready = c.status === 'Ready';
  if (lang === 'sd')
    return `السلام عليڪم ${c.name}،\n${shopName} طرفان هڪ ننڍي ياد ڏياري: ${ready ? 'توهان جا سوٽ تيار آهن، ' : ''}حساب ۾ ${rs(a.pending)} باقي آهن.\nجڏهن سولو لڳي ادا ڪجو. مهرباني.`;
  if (lang === 'en')
    return `Hello ${c.name},\nA small reminder from ${shopName}: ${ready ? 'your suits are ready, ' : ''}${rs(a.pending)} is due.\nPlease pay when convenient. Thank you.`;
  return (
    `Assalam o Alaikum ${c.name},\n` +
    `${shopName} ki taraf se ek chhoti si yaad dehani: ` +
    (c.status === 'Ready' ? 'aap ke suits tayyar hain, ' : '') +
    `hisaab me ${rs(a.pending)} baaki hain.\n` +
    `Jab suhoolat ho ada farma dein. Meherbani.`
  );
}
