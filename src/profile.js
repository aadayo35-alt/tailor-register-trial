import { tr } from './lang';
// Dukaan ka profile (naam, maalik, mobile). Phone me hi save hota hai.
const KEY = 'tailor_register_profile_v1';

export const DEFAULT_TAGLINE = 'Digital Tailor & Measurement Register';
export const LEGACY_SHOP_NAME = 'Ustad Paral Fogi';

const clip = (v, n) => String(v ?? '').trim().slice(0, n);

export const normalizeProfile = (raw) => {
  if (!raw || typeof raw !== 'object') return null;
  const p = {
    shopName: clip(raw.shopName, 60),
    ownerName: clip(raw.ownerName, 60),
    phone: clip(raw.phone, 20),
    city: clip(raw.city, 60),
    tagline: clip(raw.tagline, 80) || DEFAULT_TAGLINE,
  };
  return p.shopName && p.ownerName ? p : null;
};

export const loadProfile = () => {
  try {
    return normalizeProfile(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    return null;
  }
};

export const saveProfile = (raw) => {
  const p = normalizeProfile(raw);
  if (!p) return null;
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
  return p;
};

export const validateProfile = (f) => {
  const e = {};
  if (!String(f.shopName || '').trim()) e.shopName = tr('Dukaan ka naam likhna zaroori hai.');
  if (!String(f.ownerName || '').trim()) e.ownerName = tr('Maalik ka naam likhna zaroori hai.');
  if (String(f.phone || '').replace(/\D/g, '').length < 10) {
    e.phone = tr('Sahi mobile number likhein (kam az kam 10 ginti).');
  }
  return e;
};
