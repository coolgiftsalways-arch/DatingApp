import { Router } from 'express';
import mongoose from 'mongoose';
import { requireAuth } from '../middleware/auth.js';
import { User, Swipe, Match } from '../models/index.js';
import { emitToUser } from '../lib/realtime.js';
import { pushTo } from '../lib/push.js';
import { rateLimit } from '../lib/rateLimit.js';
import { deliverMessage } from '../lib/messaging.js';
import { config } from '../config.js';

const r = Router();

const WANT = { men: ['man'], women: ['woman'], everyone: ['man', 'woman', 'other'] };
const LABEL = { man: 'men', woman: 'women', other: 'everyone' };

// Up to 20 people for the swipe deck, who are each other's type. New faces come first; once
// everyone has been seen, people you swiped longest ago come round again (never your matches),
// so the deck doesn't run dry.
const DECK = 20;
r.get('/discover', requireAuth, async (req, res) => {
  const me = req.user;
  const fits = {
    gender: { $in: WANT[me.interestedIn] },
    interestedIn: { $in: ['everyone', LABEL[me.gender]] },
  };
  const swiped = await Swipe.distinct('target', { swiper: me._id });
  const fresh = await User.aggregate([
    { $match: { _id: { $nin: [me._id, ...swiped] }, ...fits } },
    { $sample: { size: DECK } },
  ]);
  let people = fresh.map((u) => User.hydrate(u));

  if (people.length < DECK) {
    const matchedWith = (await Match.find({ users: me._id }).select('users').lean())
      .flatMap((m) => m.users).filter((u) => String(u) !== me.id);
    const skip = new Set(String(req.query.skip || '').split(',').filter(Boolean)); // cards just swiped
    const oldest = await Swipe.find({ swiper: me._id, target: { $nin: matchedWith } })
      .sort({ updatedAt: 1 }).limit(DECK * 3).select('target').lean();
    const again = new Map((await User.find({ _id: { $in: oldest.map((s) => s.target) }, ...fits }))
      .map((u) => [u.id, u]));
    for (const s of oldest) {
      const u = again.get(String(s.target));
      if (u && !skip.has(u.id) && people.length < DECK) people.push(u);
    }
  }

  // People in this batch who already sent me a message with their like.
  const notes = new Map((await Swipe.find({ target: me._id, swiper: { $in: people.map((p) => p._id) }, liked: true, note: { $ne: null } })
    .select('swiper note').lean()).map((s) => [String(s.swiper), s.note]));
  res.json({
    profiles: people.map((u) => {
      const p = u.toPublic();
      const note = notes.get(u.id);
      // Free users see that a message is waiting, not what it says.
      return note ? { ...p, sentMessage: true, message: me.isPaid ? note : null } : p;
    }),
    passed: 0,
    // Development only: nudge to add demo profiles when there's nobody to show.
    seedHint: !people.length && !config.isProd,
  });
});

// "See people I passed on again": forget my passes (likes and matches are kept).
r.post('/discover/reset', requireAuth, async (req, res) => {
  const { deletedCount } = await Swipe.deleteMany({ swiper: req.user._id, liked: false });
  res.json({ ok: true, count: deletedCount });
});

// Public: lets visitors browse before signing up. Only card info (no email etc).
// ?show=women|men|everyone   &exclude=id1,id2 (profiles already seen this visit)
const PUBLIC_FIELDS = { name: 1, age: 1, gender: 1, city: 1, bio: 1, photo: 1 };
r.get('/browse', rateLimit({ windowMs: 60_000, max: 30 }), async (req, res) => {
  const show = WANT[req.query.show] ? req.query.show : 'everyone';
  const exclude = String(req.query.exclude || '')
    .split(',')
    .filter((id) => mongoose.isValidObjectId(id))
    .slice(0, 200)
    .map((id) => new mongoose.Types.ObjectId(id));
  const profiles = await User.aggregate([
    { $match: { _id: { $nin: exclude }, gender: { $in: WANT[show] } } },
    { $sample: { size: 20 } },
    { $project: PUBLIC_FIELDS },
  ]);
  res.json({ profiles: profiles.map((u) => User.hydrate(u).toPublic()) });
});

const isDemo = (u) => /@demo\.test$/.test(u.email);
const DEMO_OPENERS = [
  'Hey! Your profile made me smile 😊',
  'Hi! We should totally grab chai sometime ☕',
  'Okay, I have to ask about your bio 😄',
  'Hey there! How is your week going?',
  'Hi! Any good food spots you would recommend?',
];

// body: { targetId, liked, note? }. A note ("message before matching") needs chat unlocked.
r.post('/swipe', requireAuth, async (req, res) => {
  const me = req.user;
  const targetId = req.body?.targetId;
  if (!mongoose.isValidObjectId(targetId) || String(targetId) === me.id) return res.status(400).json({ error: 'Unknown profile' });
  const target = await User.findById(targetId);
  if (!target) return res.status(400).json({ error: 'Unknown profile' });

  const liked = Boolean(req.body.liked);
  const note = liked ? String(req.body.note ?? '').trim().slice(0, 300) : '';
  if (note && !me.isPaid) return res.status(402).json({ error: 'Unlock chat to send messages', code: 'PAYMENT_REQUIRED' });
  await Swipe.updateOne({ swiper: me._id, target: target._id }, note ? { liked, note } : { liked, $unset: { note: 1 } }, { upsert: true });
  if (!liked) return res.json({ match: null });

  // Development only: demo profiles always like you back and say hi, so matching and the
  // locked-chat flow can be tried without a second real account. Never in production.
  const demoLikesBack = !config.isProd && isDemo(target);
  if (demoLikesBack) await Swipe.updateOne({ swiper: target._id, target: me._id }, { $set: { liked: true } }, { upsert: true });

  const theirs = await Swipe.findOne({ swiper: target._id, target: me._id, liked: true });
  if (!theirs) return res.json({ match: null, messageSent: Boolean(note) });

  const pairKey = Match.pairKeyFor(me._id, target._id);
  const users = [me._id, target._id].sort((a, b) => String(a).localeCompare(String(b)));
  const existed = await Match.exists({ pairKey });
  let m;
  try {
    m = await Match.findOneAndUpdate({ pairKey }, { $setOnInsert: { pairKey, users } }, { upsert: true, returnDocument: 'after' });
  } catch (err) {
    if (err.code !== 11000) throw err;
    m = await Match.findOne({ pairKey }); // both liked at the same moment
  }
  const match = { id: m.id, user: target.toPublic() };
  if (!existed) {
    emitToUser(target._id, 'match', { id: m.id, user: me.toPublic() });
    pushTo(target._id, { title: "It's a match! 🎉", body: `You and ${me.name} liked each other.`, url: '/matches', tag: 'match-' + m.id });
    // Messages sent with the likes become the first messages of the chat.
    if (theirs.note) await deliverMessage(m, target, theirs.note);
    if (note) await deliverMessage(m, me, note);
    if (demoLikesBack && !theirs.note && !note) {
      const opener = DEMO_OPENERS[Math.floor(Math.random() * DEMO_OPENERS.length)];
      setTimeout(() => deliverMessage(m, target, opener).catch(() => {}), 2500);
    }
  } else if (note) {
    await deliverMessage(m, me, note);
  }
  res.json({ match });
});

export default r;
