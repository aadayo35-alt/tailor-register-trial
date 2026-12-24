import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { S } from './sindhi';
import { tr } from './lang';
import { calcAccount, num, rs } from './accounts';
import { fmtDate } from './dates';

const W = 1080;
const PAD = 48;
const ROW_H = 96;
const FONT = "'Noto Naskh Arabic','Noto Sans Arabic','Segoe UI',Roboto,sans-serif";

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const cleanShopName = (profile) => {
  const raw = String(profile?.shopName ?? '').replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim();
  return (raw || 'Tailor Register').slice(0, 60);
};

// payment = jis payment ki rasid chahiye (null ho to sirf hisaab ka khulasa).
function buildCanvas(c, payment, shopName, shopPhone) {
  const a = calcAccount(c);

  // [Sindhi label, value, color]
  const rows = [[S.gross, rs(a.gross), '#26352E']];
  if (a.discount > 0) {
    rows.push([S.discount, `- ${rs(a.discount)}`, '#b45309']);
    rows.push([S.netTotal, rs(a.netTotal), '#26352E']);
  }
  rows.push([S.receivedSoFar, rs(a.received), '#0B7958']);
  rows.push([S.pending, rs(a.pending), a.pending > 0 ? '#B33B3B' : '#0B7958']);

  const heroH = payment ? 250 : 0;
  const H = 300 + heroH + 40 + rows.length * (ROW_H + 14) + 150;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#F4F8F5';
  ctx.fillRect(0, 0, W, H);

  // Header
  const g = ctx.createLinearGradient(0, 0, W, 260);
  g.addColorStop(0, '#075B46');
  g.addColorStop(1, '#0B7958');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 270);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.arc(W - 80, 40, 190, 0, Math.PI * 2);
  ctx.fill();

  ctx.textBaseline = 'alphabetic';
  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#E6F5ED';
  ctx.font = `600 28px ${FONT}`;
  ctx.fillText(shopName.toUpperCase(), PAD, 70, W - PAD * 2 - 260);

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 64px ${FONT}`;
  ctx.fillText(c.name, PAD, 150, W - PAD * 2 - 20);

  ctx.font = `500 30px ${FONT}`;
  ctx.fillStyle = '#E6F5ED';
  ctx.fillText(
    [c.phone && `📞 ${c.phone}`, `${S.suitCount}: ${c.suitCount || 1}`].filter(Boolean).join('    '),
    PAD,
    205,
    W - PAD * 2
  );

  // "رسيد / RECEIPT" pill (Sindhi title)
  ctx.font = `800 32px ${FONT}`;
  const title = S.receipt;
  ctx.direction = 'rtl';
  const tw = ctx.measureText(title).width + 56;
  rr(ctx, W - PAD - tw, 28, tw, 56, 28);
  ctx.fillStyle = '#E6F5ED';
  ctx.fill();
  ctx.fillStyle = '#075B46';
  ctx.textAlign = 'center';
  ctx.fillText(title, W - PAD - tw / 2, 67);

  let y = 300;

  // Is payment ka box
  if (payment) {
    rr(ctx, PAD, y, W - PAD * 2, heroH - 20, 22);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#a7f3d0';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#64746C';
    ctx.font = `600 32px ${FONT}`;
    ctx.fillText(S.paidNow, W - PAD - 34, y + 62);

    ctx.direction = 'ltr';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0B7958';
    ctx.font = `800 84px ${FONT}`;
    ctx.fillText(rs(num(payment.amount)), PAD + 34, y + 150, W - PAD * 2 - 68);

    ctx.fillStyle = '#64746C';
    ctx.font = `600 30px ${FONT}`;
    ctx.fillText(
      [fmtDate(payment.date), tr(payment.method || 'Cash'), payment.note && tr(payment.note)].filter(Boolean).join('   •   '),
      PAD + 34,
      y + 198,
      W - PAD * 2 - 68
    );
    y += heroH;
  }

  y += 20;

  // Hisaab ki lines
  rows.forEach(([label, value, color]) => {
    rr(ctx, PAD, y, W - PAD * 2, ROW_H, 18);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#DCE8E0';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#64746C';
    ctx.font = `600 32px ${FONT}`;
    ctx.fillText(label, W - PAD - 30, y + 62, (W - PAD * 2) / 2);

    ctx.direction = 'ltr';
    ctx.textAlign = 'left';
    ctx.fillStyle = color;
    ctx.font = `800 44px ${FONT}`;
    ctx.fillText(value, PAD + 30, y + 64, (W - PAD * 2) / 2 - 40);
    y += ROW_H + 14;
  });

  // Footer (shukriya line nahi)
  ctx.direction = 'ltr';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64746C';
  ctx.font = `500 26px ${FONT}`;
  ctx.fillText(shopPhone ? `${shopName}  •  ${shopPhone}` : shopName, W / 2, H - 50, W - PAD * 2);

  return canvas;
}

const toBlob = (canvas) =>
  new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Image nahi ban saki'))), 'image/png')
  );

const blobToBase64 = (blob) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1]);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });

export async function shareReceiptImage(c, payment, profile) {
  if (document.fonts?.ready) await document.fonts.ready;
  const shopName = cleanShopName(profile);
  const shopPhone = String(profile?.phone ?? '').trim().slice(0, 20);
  const blob = await toBlob(buildCanvas(c, payment, shopName, shopPhone));
  const safeName = String(c.name || 'customer').replace(/[^a-z0-9]+/gi, '_').slice(0, 30) || 'customer';
  const fileName = `rasid_${safeName}_${Date.now()}.png`;

  if (Capacitor.isNativePlatform()) {
    const data = await blobToBase64(blob);
    await Filesystem.writeFile({ path: fileName, data, directory: Directory.Cache });
    const { uri } = await Filesystem.getUri({ path: fileName, directory: Directory.Cache });
    await Share.share({
      title: `${c.name} ki rasid`,
      text: `${c.name} - ${shopName}`,
      files: [uri],
      dialogTitle: 'WhatsApp chunein',
    });
    return;
  }

  const file = new File([blob], fileName, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: `${c.name} ki rasid` });
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    a.click();
  }
}
