import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const today = () => new Date().toISOString().slice(0, 10);

// Backup file banata hai aur phone ka share menu kholta hai (wahan se Google Drive chunein).
export async function exportBackupFile(customers) {
  const json = JSON.stringify(
    { app: 'ustad-paral-fogi', version: 1, savedAt: Date.now(), customers },
    null,
    2
  );
  const fileName = `fogi-backup-${today()}.json`;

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
        title: 'Ustad Paral Fogi Backup',
        files: [uri],
        dialogTitle: 'Google Drive chunein aur Save karein',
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

// Chuni hui backup file se customers ki list wapas deta hai.
export async function readBackupFile(file) {
  const text = await file.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('Ye file sahi backup file nahi hai');
  }
  const list = Array.isArray(data) ? data : data?.customers;
  if (!Array.isArray(list)) throw new Error('Is file me customers ka data nahi mila');
  const valid = list.filter((c) => c && c.id && typeof c.name === 'string');
  if (!valid.length) throw new Error('Is file me koi customer nahi mila');
  return valid;
}