import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { S } from './sindhi';

const W = 1080;
const PAD = 48;
const GAP = 24;
const CELL_W = (W - PAD * 2 - GAP) / 2;
const CELL_H = 100;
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

function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  return lines;
}

// Dukaan ka naam: faltu spaces/lines hata kar, lamba ho to chhota kar deta hai.
const cleanShopName = (profile) => {
  const raw = String(profile?.shopName ?? '').replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim();
  return (raw || 'Tailor Register').slice(0, 60);
};

function buildCanvas(c, shopName, shopPhone) {
  const kameez = [
    [S.length, c.kameezLength],
    [S.chest, c.chest],
    [S.waist, c.waist],
    [S.shoulder, c.shoulder],
    [S.sleeves, c.sleeves],
    [S.collar, c.collar],
    [S.daman, c.daman],
    [S.collarStyle, S.collarTypes[c.collarType] || c.collarType],
  ];
  const shalwar = [
    [S.length, c.shalwarLength],
    [S.pancha, c.pancha],
    [S.asan, c.asan],
    [S.thigh, c.thigh],
  ];

  // Notes ki height pehle naap lete hain
  const probe = document.createElement('canvas').getContext('2d');
  probe.font = `30px ${FONT}`;
  const noteLines = c.notes ? wrap(probe, c.notes, W - PAD * 2 - 60) : [];

  const sectionH = (n) => 80 + Math.ceil(n / 2) * (CELL_H + 16) + 10;
  const notesH = noteLines.length ? 70 + noteLines.length * 46 + 30 : 0;
  const H = 300 + sectionH(kameez.length) + sectionH(shalwar.length) + notesH + 110;

  const scale = 1;
  const canvas = document.createElement('canvas');
  canvas.width = W * scale;
  canvas.height = H * scale;
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, W, H);

  // Header
  const g = ctx.createLinearGradient(0, 0, W, 260);
  g.addColorStop(0, '#065f46');
  g.addColorStop(1, '#10b981');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 270);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.arc(W - 80, 40, 190, 0, Math.PI * 2);
  ctx.fill();

  ctx.textBaseline = 'alphabetic';
  ctx.direction = 'ltr';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#d1fae5';
  ctx.font = `600 28px ${FONT}`;
  ctx.fillText(shopName.toUpperCase(), PAD, 70, W - PAD * 2 - 40);

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 64px ${FONT}`;
  ctx.fillText(c.name, PAD, 150, W - PAD * 2 - 220);

  ctx.font = `500 30px ${FONT}`;
  ctx.fillStyle = '#ecfdf5';
  const meta = [c.phone && `📞 ${c.phone}`, `Suits: ${c.suitCount || 1}`, c.deliveryDate && `📅 ${c.deliveryDate}`]
    .filter(Boolean)
    .join('    ');
  ctx.fillText(meta, PAD, 205, W - PAD * 2);

  // Status pill
  const ready = c.status === 'Ready';
  const pillText = ready ? 'READY' : 'PENDING';
  ctx.font = `800 30px ${FONT}`;
  const pw = ctx.measureText(pillText).width + 56;
  rr(ctx, W - PAD - pw, 100, pw, 56, 28);
  ctx.fillStyle = ready ? '#d1fae5' : '#fef3c7';
  ctx.fill();
  ctx.fillStyle = ready ? '#065f46' : '#b45309';
  ctx.textAlign = 'center';
  ctx.fillText(pillText, W - PAD - pw / 2, 139);

  let y = 300;

  const drawSection = (title, items, accent) => {
    // Title bar (RTL)
    rr(ctx, PAD, y, W - PAD * 2, 64, 16);
    ctx.fillStyle = accent;
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.font = `700 34px ${FONT}`;
    ctx.fillText(title, W - PAD - 28, y + 44);
    y += 84;

    items.forEach(([label, value], i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = PAD + col * (CELL_W + GAP);
      const cy = y + row * (CELL_H + 16);
      rr(ctx, x, cy, CELL_W, CELL_H, 18);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Label (Sindhi, right)
      ctx.direction = 'rtl';
      ctx.textAlign = 'right';
      ctx.fillStyle = '#475569';
      ctx.font = `600 30px ${FONT}`;
      ctx.fillText(label, x + CELL_W - 24, cy + 62, CELL_W / 2);

      // Value (left, big)
      ctx.direction = 'ltr';
      ctx.textAlign = 'left';
      ctx.fillStyle = value ? '#047857' : '#cbd5e1';
      ctx.font = `800 46px ${FONT}`;
      ctx.fillText(String(value || '—'), x + 26, cy + 64, CELL_W / 2 - 20);
    });
    y += Math.ceil(items.length / 2) * (CELL_H + 16) + 10;
  };

  drawSection(S.fullKameez, kameez, '#047857');
  drawSection(S.fullShalwar, shalwar, '#0f766e');

  if (noteLines.length) {
    const h = notesH - 30;
    rr(ctx, PAD, y, W - PAD * 2, h, 18);
    ctx.fillStyle = '#fffbeb';
    ctx.fill();
    ctx.strokeStyle = '#fde68a';
    ctx.stroke();
    ctx.direction = 'rtl';
    ctx.textAlign = 'right';
    ctx.fillStyle = '#92400e';
    ctx.font = `700 30px ${FONT}`;
    ctx.fillText(S.notes, W - PAD - 30, y + 48);
    ctx.fillStyle = '#451a03';
    ctx.font = `30px ${FONT}`;
    noteLines.forEach((ln, i) => ctx.fillText(ln, W - PAD - 30, y + 98 + i * 46));
    y += h + 30;
  }

  // Footer
  ctx.direction = 'ltr';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#64748b';
  ctx.font = `500 26px ${FONT}`;
  ctx.fillText(shopPhone ? `${shopName}  •  ${shopPhone}` : shopName, W / 2, H - 44, W - PAD * 2);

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

export async function shareMeasurementImage(c, profile) {
  if (document.fonts?.ready) await document.fonts.ready;
  const shopName = cleanShopName(profile);
  const shopPhone = String(profile?.phone ?? '').trim().slice(0, 20);
  const blob = await toBlob(buildCanvas(c, shopName, shopPhone));
  const safeName = c.name.replace(/[^a-z0-9]+/gi, '_').slice(0, 30) || 'customer';
  const fileName = `naap_${safeName}_${Date.now()}.png`;

  if (Capacitor.isNativePlatform()) {
    const data = await blobToBase64(blob);
    await Filesystem.writeFile({ path: fileName, data, directory: Directory.Cache });
    const { uri } = await Filesystem.getUri({ path: fileName, directory: Directory.Cache });
    await Share.share({
      title: `${c.name} ka naap`,
      text: `${c.name} - ${shopName}`,
      files: [uri],
      dialogTitle: 'WhatsApp chunein',
    });
    return;
  }

  // Browser fallback
  const file = new File([blob], fileName, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: `${c.name} ka naap` });
  } else {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    a.click();
  }
}