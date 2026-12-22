import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { calcAccount } from './accounts';
import { monthKey } from './dates';

const pad = (x) => String(x).padStart(2, '0');

// Customer ki order date (id = Date.now() hota hai), "YYYY-MM-DD".
export const orderISO = (c) => {
  const t = Number(c?.id);
  if (!Number.isFinite(t) || t <= 0) return '';
  const d = new Date(t);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

// Us mahine (YYYY-MM) me add hue customers, purane pehle.
export const customersOfMonth = (customers, key) =>
  customers.filter((c) => monthKey(orderISO(c)) === key).sort((a, b) => Number(a.id) - Number(b.id));

// Excel me "=..." jaisa naam formula na ban jaye.
const esc = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export function buildMonthlyCsv(rows) {
  const head = ['Date', 'Customer', 'Phone', 'Gross', 'Discount', 'Net', 'Received', 'Pending', 'Status'];
  const lines = [head.map(esc).join(',')];
  const t = { gross: 0, discount: 0, netTotal: 0, received: 0, pending: 0 };
  rows.forEach((c) => {
    const a = calcAccount(c);
    Object.keys(t).forEach((k) => (t[k] += a[k]));
    lines.push(
      [orderISO(c), c.name, c.phone, a.gross, a.discount, a.netTotal, a.received, a.pending, a.status]
        .map(esc)
        .join(',')
    );
  });
  lines.push(['', 'TOTAL', '', t.gross, t.discount, t.netTotal, t.received, t.pending, ''].map(esc).join(','));
  return lines.join('\r\n');
}

// UTF-8 BOM ke saath (Excel me Sindhi/Urdu naam sahi dikhein). Phone par share menu, browser me download.
export async function downloadMonthlyCsv(rows, key) {
  const csv = '\uFEFF' + buildMonthlyCsv(rows);
  const fileName = `report-${key}.csv`;

  if (Capacitor.isNativePlatform()) {
    await Filesystem.writeFile({ path: fileName, data: csv, directory: Directory.Cache, encoding: 'utf8' });
    const { uri } = await Filesystem.getUri({ path: fileName, directory: Directory.Cache });
    try {
      await Share.share({ title: `Report ${key}`, files: [uri], dialogTitle: 'CSV save / share karein' });
    } catch (err) {
      if (!/cancel|abort|dismiss/i.test(`${err?.name} ${err?.message}`)) throw err;
    }
    return 'shared';
  }

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return 'downloaded';
}

export const printReport = () => window.print();
