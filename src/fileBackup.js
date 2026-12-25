import { tr } from './lang';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const today = () => new Date().toISOString().slice(0, 10);

// Backup file banata hai aur phone ka share menu kholta hai (wahan se Google Drive chunein).
// extras.profile = dukaan ka profile (backup me sath save hota hai).
export async function exportBackupFile(customers, extras = {}) {
  const json = JSON.stringify(
    {
      app: 'tailor-register',
      version: 2,
      savedAt: Date.now(),
      profile: extras.profile || null,
      customers,
    },
    null,
    2
  );
  const fileName = `tailor-backup-${today()}.json`;

  if (Capacitor.isNativePlatform()) {
    await Filesystem.writeFile({
      path: fileName,
      data: json,
      directory: Directory.Cache,
      encoding: 'utf8',
    });
    const { uri } = await Filesystem.getUri({ path: fileName, directory: Directory.Cache });
    try {
      await Share.share({
        title: `${extras.profile?.shopName || 'Tailor Register'} Backup`,
        files: [uri],
        dialogTitle: tr('Google Drive chunein aur Save karein'),
      });
    } catch (err) {
      // Kuch Android phones Drive me save hone ke baad bhi "cancel" bhej dete hain.
      // Asli kamyabi App.jsx me user se confirm karke tay hoti hai.
      if (!/cancel|abort|dismiss/i.test(`${err?.name} ${err?.message}`)) throw err;
    }
    return 'shared';
  }

  const blob = new Blob([json], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = fileName;
  a.click();
  return 'downloaded';
}

// Chuni hui backup file se { customers, profile } wapas deta hai (profile purani backup me na ho to null).
export async function readBackupFile(file) {
  const text = await file.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(tr('Ye file sahi backup file nahi hai'));
  }
  const list = Array.isArray(data) ? data : data?.customers;
  if (!Array.isArray(list)) throw new Error(tr('Is file me customers ka data nahi mila'));
  const valid = list.filter((c) => c && c.id && typeof c.name === 'string');
  if (!valid.length) throw new Error(tr('Is file me koi customer nahi mila'));
  const profile = data && !Array.isArray(data) && typeof data.profile === 'object' ? data.profile : null;
  return { customers: valid, profile };
}


// Private persistent phone snapshot. Directory.Data app ke private storage mein rehta hai;
// yeh backup share menu kholne wala Drive backup nahi hai.
export async function saveAutomaticBackup(customers, extras = {}) {
  if (!Capacitor.isNativePlatform()) return 'skipped';
  const json = JSON.stringify({
    app: 'tailor-register',
    version: 2,
    savedAt: Date.now(),
    profile: extras.profile || null,
    customers: Array.isArray(customers) ? customers : [],
  });
  await Filesystem.writeFile({
    path: 'tailor-register-auto-backup.json',
    data: json,
    directory: Directory.Data,
    encoding: 'utf8',
    recursive: true,
  });
  return 'saved';
}
