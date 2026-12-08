import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { PushSub } from '../models/index.js';
import { getPublicKey } from '../lib/push.js';

const r = Router();

r.get('/key', (req, res) => res.json({ publicKey: getPublicKey() }));

r.post('/subscribe', requireAuth, async (req, res) => {
  const sub = req.body?.subscription;
  if (!sub?.endpoint || !/^https:\/\//.test(sub.endpoint) || !sub.keys?.p256dh || !sub.keys?.auth) {
    return res.status(400).json({ error: 'Bad subscription' });
  }
  await PushSub.updateOne(
    { endpoint: sub.endpoint },
    { user: req.user._id, keys: { p256dh: String(sub.keys.p256dh), auth: String(sub.keys.auth) } },
    { upsert: true }
  );
  res.json({ ok: true });
});

r.post('/unsubscribe', requireAuth, async (req, res) => {
  await PushSub.deleteOne({ endpoint: String(req.body?.endpoint || ''), user: req.user._id });
  res.json({ ok: true });
});

export default r;
