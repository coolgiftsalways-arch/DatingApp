import * as webpush from 'web-push';
import { config } from '../config.js';
import { PushSub, Setting } from '../models/index.js';

let publicKey = config.vapid.publicKey;

// Uses VAPID keys from .env, or generates a pair once and keeps it in MongoDB.
export async function initPush() {
  let keys = config.vapid;
  if (!keys.publicKey || !keys.privateKey) {
    const saved = await Setting.findOne({ key: 'vapid' });
    if (saved) keys = saved.value;
    else {
      keys = webpush.generateVAPIDKeys();
      await Setting.create({ key: 'vapid', value: keys });
    }
  }
  webpush.setVapidDetails(config.vapid.subject, keys.publicKey, keys.privateKey);
  publicKey = keys.publicKey;
}

export const getPublicKey = () => publicKey;

// Sends a notification to every device the user turned notifications on for.
export async function pushTo(userId, payload) {
  const subs = await PushSub.find({ user: userId }).lean();
  await Promise.all(
    subs.map(async (s) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, JSON.stringify(payload), { TTL: 3600 });
      } catch (err) {
        // 404/410: the browser unsubscribed, so forget this device.
        if (err.statusCode === 404 || err.statusCode === 410) await PushSub.deleteOne({ endpoint: s.endpoint });
      }
    })
  );
}
