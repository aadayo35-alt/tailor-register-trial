import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

const hashId = (s) => {
  let h = 0;
  for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h) % 1000000;
};

const parseDate = (iso, dayOffset = 0, hour = 9) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d + dayOffset, hour, 0, 0);
};

// Har baar customers badalne par saare reminders dobara set hote hain.
// Sirf "Pending" suits ke liye: delivery se 1 din pehle + delivery wale din, subah 9 baje.
export async function syncReminders(customers) {
  if (!Capacitor.isNativePlatform()) return;
  try {
    let perm = await LocalNotifications.checkPermissions();
    if (perm.display !== 'granted') perm = await LocalNotifications.requestPermissions();
    if (perm.display !== 'granted') return;

    await LocalNotifications.createChannel({
      id: 'delivery',
      name: 'Delivery Reminders',
      importance: 4,
      vibration: true,
    });

    const pending = await LocalNotifications.getPending();
    if (pending.notifications.length) {
      await LocalNotifications.cancel({
        notifications: pending.notifications.map((n) => ({ id: n.id })),
      });
    }

    const now = new Date();
    const list = [];
    for (const c of customers) {
      if (c.status !== 'Pending' || !c.deliveryDate) continue;
      const base = hashId(c.id) * 2;
      const suits = c.suitCount || 1;
      const dayBefore = parseDate(c.deliveryDate, -1);
      const dayOf = parseDate(c.deliveryDate, 0);

      if (dayBefore > now) {
        list.push({
          id: base,
          title: '⏰ Kal delivery hai',
          body: `${c.name} ke ${suits} suit kal dene hain — jaldi tayyar karein.`,
          schedule: { at: dayBefore, allowWhileIdle: true },
          channelId: 'delivery',
        });
      }
      if (dayOf > now) {
        list.push({
          id: base + 1,
          title: '🚨 Aaj delivery hai',
          body: `${c.name} ke ${suits} suit aaj dene hain. Abhi tak Pending hain!`,
          schedule: { at: dayOf, allowWhileIdle: true },
          channelId: 'delivery',
        });
      }
    }
    if (list.length) await LocalNotifications.schedule({ notifications: list });
  } catch (err) {
    console.warn('Reminder sync failed', err);
  }
}
