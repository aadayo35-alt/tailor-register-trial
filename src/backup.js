import { SocialLogin } from '@capgo/capacitor-social-login';

// drive.appdata = sirf is app ka hidden folder. Aap ki baaki Drive files tak access nahi milti.
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const FILE_NAME = 'ustad-paral-fogi-backup.json';
const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';

let initialized = false;
let accessToken = null;

export const isConfigured = () => Boolean(import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID);

async function init() {
  if (initialized) return;
  await SocialLogin.initialize({
    google: { webClientId: import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID },
  });
  initialized = true;
}

export async function signIn() {
  await init();
  const res = await SocialLogin.login({
    provider: 'google',
    options: { scopes: [SCOPE, 'email', 'profile'], filterByAuthorizedAccounts: false },
  });
  const r = res.result;
  accessToken = r?.accessToken?.token || null;
  if (!accessToken) throw new Error('Google se access token nahi mila');
  return { email: r?.profile?.email || '' };
}

export async function signOut() {
  try {
    await init();
    await SocialLogin.logout({ provider: 'google' });
  } finally {
    accessToken = null;
  }
}

async function authFetch(url, options = {}, retried = false) {
  if (!accessToken) await signIn();
  const res = await fetch(url, {
    ...options,
    headers: { ...(options.headers || {}), Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 401 && !retried) {
    accessToken = null;
    return authFetch(url, options, true);
  }
  if (!res.ok) throw new Error(`Drive error ${res.status}`);
  return res;
}

async function findBackupFile() {
  const q = encodeURIComponent(`name='${FILE_NAME}'`);
  const res = await authFetch(
    `${API}/files?spaces=appDataFolder&q=${q}&fields=files(id,modifiedTime)&pageSize=1`
  );
  const data = await res.json();
  return data.files?.[0] || null;
}

function multipart(metadata, content) {
  const boundary = `fogi_${Date.now()}`;
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${content}\r\n` +
    `--${boundary}--`;
  return { body, contentType: `multipart/related; boundary=${boundary}` };
}

export async function backupToDrive(customers) {
  const payload = JSON.stringify({
    app: 'ustad-paral-fogi',
    version: 1,
    savedAt: Date.now(),
    customers,
  });
  const existing = await findBackupFile();
  if (existing) {
    const { body, contentType } = multipart({ name: FILE_NAME }, payload);
    await authFetch(`${UPLOAD}/files/${existing.id}?uploadType=multipart`, {
      method: 'PATCH',
      headers: { 'Content-Type': contentType },
      body,
    });
  } else {
    const { body, contentType } = multipart(
      { name: FILE_NAME, parents: ['appDataFolder'] },
      payload
    );
    await authFetch(`${UPLOAD}/files?uploadType=multipart`, {
      method: 'POST',
      headers: { 'Content-Type': contentType },
      body,
    });
  }
  return Date.now();
}

// Backup na ho to null, warna customers ki array.
export async function restoreFromDrive() {
  const existing = await findBackupFile();
  if (!existing) return null;
  const res = await authFetch(`${API}/files/${existing.id}?alt=media`);
  const data = await res.json();
  return Array.isArray(data.customers) ? data.customers : null;
}
