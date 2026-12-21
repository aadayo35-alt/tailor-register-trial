// Trial limit + unlock code.
// SECRET badalna zaroori hai: apna koi lamba random text likhein, aur wahi SECRET
// code-generator.html mein bhi likhein. Dono jagah EXACT same hona chahiye.
const SECRET = 'CHANGE-THIS-TO-YOUR-OWN-SECRET';

export const TRIAL_LIMIT = 10; // kitne customers tak trial chalega
// true  = limit poori hone par naya customer, edit, delete, status badalna sab band (sirf dekhna aur backup)
// false = limit poori hone par sirf naya customer band, baaki kaam chalte rahenge
export const LOCK_EDITS_AT_LIMIT = true;

const ID_KEY = 'tr_install_id_v1';
const CODE_KEY = 'tr_unlock_code_v1';
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 akshar, I O 0 1 nahi

const cyrb53 = (str, seed = 0) => {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
};

const normalize = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

export const makeUnlockCode = (installId) => {
  let n = cyrb53(`${normalize(installId)}|${SECRET}`);
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += ALPHABET[n % 32];
    n = Math.floor(n / 32);
  }
  return `${out.slice(0, 4)}-${out.slice(4)}`;
};

const readKey = (k) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const writeKey = (k, v) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    /* ignore */
  }
};

let memoryId = null;
const randomId = () => {
  let out = '';
  const bytes = new Uint8Array(8);
  try {
    crypto.getRandomValues(bytes);
  } catch {
    for (let i = 0; i < 8; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  for (let i = 0; i < 8; i++) out += ALPHABET[bytes[i] % 32];
  return `${out.slice(0, 4)}-${out.slice(4)}`;
};

const getInstallId = () => {
  const saved = readKey(ID_KEY);
  if (saved) return saved;
  if (memoryId) return memoryId;
  memoryId = randomId();
  writeKey(ID_KEY, memoryId);
  return memoryId;
};

export const getLicense = () => {
  const installId = getInstallId();
  const code = readKey(CODE_KEY);
  const unlocked = Boolean(code) && normalize(code) === normalize(makeUnlockCode(installId));
  return { installId, unlocked };
};

export const tryUnlock = (input) => {
  const installId = getInstallId();
  if (normalize(input) !== normalize(makeUnlockCode(installId))) return false;
  writeKey(CODE_KEY, makeUnlockCode(installId));
  return true;
};
