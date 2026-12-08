import { Router } from 'express';
import fs from 'node:fs/promises';
import path from 'node:path';
import mongoose from 'mongoose';
import { rateLimit } from '../lib/rateLimit.js';
import { adminLogin, setAdminCookie, clearAdminCookie, requireAdminAccess } from '../lib/adminAuth.js';
import { Coupon, Match, Message, Payment, PushSub, Swipe, User } from '../models/index.js';
import { UPLOAD_DIR, upload } from './profile.js';
import { config } from '../config.js';
import { sampleSettings, saveSampleSettings, testToolsOn, testToolsOffReason } from '../lib/samples.js';
import { deliverMessage } from '../lib/messaging.js';
import { makeSamples, makeOneSample } from '../lib/sampleFactory.js';
import { emitToUser } from '../lib/realtime.js';
import { pushTo } from '../lib/push.js';

const r = Router();

// Log in with email + password. 5 tries per 15 minutes.
r.post('/login', rateLimit({ windowMs: 15 * 60_000, max: 5, message: 'Too many tries. Please wait 15 minutes and try again.' }), async (req, res) => {
  const who = await adminLogin(req.body?.email, String(req.body?.password || ''));
  if (!who) return res.status(401).json({ error: 'Wrong email or password' });
  setAdminCookie(res, who);
  res.json({ ok: true, name: who.name });
});

r.post('/logout', (req, res) => {
  clearAdminCookie(res);
  res.json({ ok: true });
});

// Everything below is for admins only.
r.use(requireAdminAccess);

// Am I let in? (The page asks this first.)
r.get('/session', (req, res) => res.json({ ok: true, ...req.admin, timezone: config.timezone }));

const DEMO = /@demo\.test$/;
const PAGE = 25;
const rupees = (paise) => Math.round(paise) / 100;
// Days are counted in the business's timezone (TIMEZONE in server/.env, India by default).
const dayFormat = () => new Intl.DateTimeFormat('en-CA', { timeZone: config.timezone, year: 'numeric', month: '2-digit', day: '2-digit' });
// Payments that count as revenue: real ones, plus demo ones while developing (so the numbers aren't all 0).
const countedProviders = config.isProd ? ['razorpay'] : ['razorpay', 'demo'];

r.get('/stats', async (req, res) => {
  const now = new Date();
  const fmt = dayFormat();
  const dayKey = (d) => fmt.format(d); // YYYY-MM-DD in TIMEZONE
  const days = 14;
  const keys = Array.from({ length: days }, (_, i) => dayKey(new Date(now - (days - 1 - i) * 864e5)));
  const todayKey = keys[days - 1];
  const since = new Date(now - (days + 1) * 864e5);
  const real = { email: { $not: DEMO } };

  const [users, demoUsers, , new7d, chatUsers, premium, boosted, banned, matches, messages, paid, dailySignups] = await Promise.all([
    User.countDocuments(real),
    User.countDocuments({ email: DEMO }),
    Promise.resolve(0), // today's sign-ups: worked out below
    User.countDocuments({ ...real, createdAt: { $gte: new Date(now - 7 * 864e5) } }),
    User.countDocuments({ ...real, isPaid: true }),
    User.countDocuments({ ...real, premiumUntil: { $gt: now } }),
    User.countDocuments({ ...real, boostUntil: { $gt: now } }),
    User.countDocuments({ banned: true }),
    Match.estimatedDocumentCount(),
    Message.estimatedDocumentCount(),
    Payment.find({ status: 'paid', provider: { $in: countedProviders } }).select('amountPaise product updatedAt provider').lean(),
    User.aggregate([
      { $match: { ...real, createdAt: { $gte: since } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: config.timezone } }, n: { $sum: 1 } } },
    ]),
  ]);

  const byProduct = {};
  const byDay = {};
  let total = 0, last30 = 0, today = 0;
  for (const p of paid) {
    total += p.amountPaise;
    if (p.updatedAt >= new Date(now - 30 * 864e5)) last30 += p.amountPaise;
    if (dayKey(p.updatedAt) === todayKey) today += p.amountPaise;
    byProduct[p.product] = (byProduct[p.product] || 0) + p.amountPaise;
    const k = dayKey(p.updatedAt);
    byDay[k] = (byDay[k] || 0) + p.amountPaise;
  }
  const signups = Object.fromEntries(dailySignups.map((d) => [d._id, d.n]));
  const daily = keys.map((k) => ({ date: k, signups: signups[k] || 0, revenue: rupees(byDay[k] || 0) }));
  const startedNotPaid = await Payment.countDocuments({ status: 'created', provider: 'razorpay', createdAt: { $gte: new Date(now - 7 * 864e5) } });

  res.json({
    users, demoUsers, newToday: signups[todayKey] || 0, startedNotPaid, new7d, chatUsers, premium, boosted, banned, matches, messages,
    revenue: {
      total: rupees(total), last30: rupees(last30), today: rupees(today), orders: paid.length,
      byProduct: Object.fromEntries(Object.entries(byProduct).map(([k, v]) => [k, rupees(v)])),
      includesDemo: !config.isProd,
    },
    daily,
  });
});

const listUser = (u) => ({
  id: u.id, name: u.name, email: u.email, age: u.age, gender: u.gender, city: u.city, photo: u.photo,
  createdAt: u.createdAt, isPaid: u.isPaid, isPremium: u.isPremium, premiumUntil: u.isPremium ? u.premiumUntil : null,
  isBoosted: u.isBoosted, boosts: u.boosts, superLikes: u.superLikes, banned: u.banned, isAdmin: u.hasAdmin(), adminFromEnv: config.adminEmails.has(u.email), isDemo: DEMO.test(u.email),
});

// ?q=name or email  &filter=all|paid|premium|banned|admin|demo  &page=1
r.get('/users', async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 100);
  const find = {};
  if (q) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    find.$or = [{ name: rx }, { email: rx }, { city: rx }];
  }
  const filter = req.query.filter;
  if (filter === 'paid') find.isPaid = true;
  if (filter === 'premium') find.premiumUntil = { $gt: new Date() };
  if (filter === 'banned') find.banned = true;
  if (filter === 'admin') find.$and = [{ $or: [{ isAdmin: true }, { email: { $in: [...config.adminEmails] } }] }];
  if (filter === 'demo') find.email = DEMO;
  if (filter !== 'demo' && !q) find.email = { $not: DEMO };
  const page = Math.max(1, Number(req.query.page) || 1);
  const [total, users] = await Promise.all([
    User.countDocuments(find),
    User.find(find).sort({ createdAt: -1 }).skip((page - 1) * PAGE).limit(PAGE),
  ]);
  res.json({ total, page, pages: Math.max(1, Math.ceil(total / PAGE)), users: users.map(listUser) });
});

async function loadUser(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) { res.status(404).json({ error: 'User not found' }); return null; }
  const u = await User.findById(req.params.id);
  if (!u) res.status(404).json({ error: 'User not found' });
  return u;
}

r.get('/users/:id', async (req, res) => {
  const u = await loadUser(req, res);
  if (!u) return;
  const sampleIds = await User.distinct('_id', { email: DEMO });
  const [matches, sent, likesGiven, likesReceived, likesFromSamples, matchesWithSamples, payments] = await Promise.all([
    Match.countDocuments({ users: u._id }),
    Message.countDocuments({ sender: u._id }),
    Swipe.countDocuments({ swiper: u._id, liked: true }),
    Swipe.countDocuments({ target: u._id, liked: true }),
    Swipe.countDocuments({ target: u._id, liked: true, swiper: { $in: sampleIds } }),
    Match.countDocuments({ $and: [{ users: u._id }, { users: { $in: sampleIds } }] }),
    Payment.find({ user: u._id }).sort({ createdAt: -1 }).limit(50).lean(),
  ]);
  res.json({
    user: { ...listUser(u), bio: u.bio, interestedIn: u.interestedIn, paidAt: u.paidAt },
    counts: { matches, messagesSent: sent, likesGiven, likesReceived, likesFromSamples, matchesWithSamples },
    payments: payments.map((p) => ({ id: String(p._id), product: p.product, amount: rupees(p.amountPaise), coupon: p.coupon, provider: p.provider, status: p.status, at: p.createdAt })),
  });
});

// { action }: ban, unban, grantChat, revokeChat, premium30, endPremium, boost, superlikes5, makeAdmin, removeAdmin
r.post('/users/:id/action', async (req, res) => {
  const u = await loadUser(req, res);
  if (!u) return;
  const self = u.id === req.user?.id;
  const now = new Date();
  switch (req.body?.action) {
    case 'ban':
      if (self) return res.status(400).json({ error: "You can't ban yourself" });
      u.banned = true;
      await PushSub.deleteMany({ user: u._id });
      break;
    case 'unban': u.banned = false; break;
    case 'grantChat': u.isPaid = true; u.paidAt ||= now; break;
    case 'revokeChat': u.isPaid = false; break;
    case 'premium30': {
      const from = u.premiumUntil > now ? u.premiumUntil : now;
      u.premiumUntil = new Date(from.getTime() + 30 * 864e5);
      u.isPaid = true; u.paidAt ||= now;
      break;
    }
    case 'endPremium': u.premiumUntil = null; break;
    case 'boost': u.boosts += 1; break;
    case 'superlikes5': u.superLikes += 5; break;
    case 'makeAdmin': u.isAdmin = true; break;
    case 'removeAdmin':
      if (self) return res.status(400).json({ error: "You can't remove your own admin access" });
      if (config.adminEmails.has(u.email)) return res.status(400).json({ error: 'This admin is set in ADMIN_EMAILS in server/.env. Remove the email there.' });
      u.isAdmin = false;
      break;
    default: return res.status(400).json({ error: 'Unknown action' });
  }
  await u.save();
  res.json({ user: listUser(u) });
});

// Deletes the account and everything it made. Payment records are kept for your accounts.
r.delete('/users/:id', async (req, res) => {
  const u = await loadUser(req, res);
  if (!u) return;
  if (u.id === req.user?.id) return res.status(400).json({ error: "You can't delete your own account here" });
  const matchIds = await Match.find({ users: u._id }).distinct('_id');
  await Promise.all([
    Message.deleteMany({ match: { $in: matchIds } }),
    Match.deleteMany({ _id: { $in: matchIds } }),
    Swipe.deleteMany({ $or: [{ swiper: u._id }, { target: u._id }] }),
    PushSub.deleteMany({ user: u._id }),
  ]);
  if (u.photo?.startsWith('/uploads/')) await fs.unlink(path.join(UPLOAD_DIR, path.basename(u.photo))).catch(() => {});
  await u.deleteOne();
  res.json({ ok: true });
});

// ---- Sample profiles (the made-up people from `npm run seed`) ----
async function sampleReport() {
  const ids = await User.distinct('_id', { email: DEMO });
  const sampleMatches = await Match.find({ users: { $in: ids } }).distinct('_id');
  const [likesFromSamples, realLikes, realMatches, messagesFromSamples, membersReached] = await Promise.all([
    Swipe.countDocuments({ swiper: { $in: ids }, liked: true }),
    Swipe.countDocuments({ swiper: { $nin: ids }, target: { $nin: ids }, liked: true }),
    Match.countDocuments({ users: { $nin: ids } }),
    Message.countDocuments({ sender: { $in: ids } }),
    Swipe.distinct('target', { swiper: { $in: ids }, liked: true }).then((t) => t.length),
  ]);
  return {
    settings: await sampleSettings(),
    live: config.isProd,
    testTools: testToolsOn(),
    testToolsOff: testToolsOffReason(),
    counts: { profiles: ids.length, likesFromSamples, matchesWithSamples: sampleMatches.length, messagesFromSamples, membersReached, realLikes, realMatches },
  };
}

r.get('/samples', async (req, res) => res.json(await sampleReport()));

r.patch('/samples', async (req, res) => {
  if (config.isProd && req.body?.likeBack === true) {
    return res.status(400).json({ error: "Sample profiles can't like members back on the live site: members would be paying to chat with people who don't exist." });
  }
  await saveSampleSettings(req.body || {});
  res.json(await sampleReport());
});

// ---- Test tools: sample profiles like / message / match a member (test mode only) ----
const OPENERS = [
  'Hey! Your profile made me smile 😊', 'Hi! We should totally grab chai sometime ☕', 'Okay, I have to ask about your bio 😄',
  'Hey there! How is your week going?', 'Hi! Any good food spots you would recommend?', 'Your travel pics are amazing! Where was that?',
  'Hi 👋 you seem fun, what are you up to this weekend?', 'Hey! Coffee or tea person? Important question ☕',
];
const WANT = { men: ['man'], women: ['woman'], everyone: ['man', 'woman', 'other'] };
const LABEL = { man: 'men', woman: 'women', other: 'everyone' };
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// body: { userId | email, kind: 'like'|'message'|'match', count: 1-10, text? }
r.post('/samples/send', async (req, res) => {
  if (!testToolsOn()) return res.status(403).json({ error: 'Test tools are off. ' + testToolsOffReason() });
  const kind = ['like', 'message', 'match'].includes(req.body?.kind) ? req.body.kind : 'like';
  const count = Math.min(10, Math.max(1, Number(req.body?.count) || 1));
  const custom = String(req.body?.text || '').trim().slice(0, 300);
  const email = String(req.body?.email || '').trim().toLowerCase();
  const target = mongoose.isValidObjectId(req.body?.userId) ? await User.findById(req.body.userId) : email ? await User.findOne({ email }) : null;
  if (!target) return res.status(404).json({ error: 'No account with that email' });
  if (DEMO.test(target.email)) return res.status(400).json({ error: 'Pick a real account, not a sample profile' });

  // Sample profiles who are this person's type, haven't liked them yet, and they haven't liked
  // (that would already be a match). Ones they passed on are put back in their deck.
  const used = await Swipe.distinct('swiper', { target: target._id, liked: true });
  const theyLiked = await Swipe.distinct('target', { swiper: target._id, liked: true });
  const pool = await User.aggregate([
    { $match: { email: DEMO, _id: { $nin: [...used, ...theyLiked] }, banned: { $ne: true }, gender: { $in: WANT[target.interestedIn] || WANT.everyone }, interestedIn: { $in: ['everyone', LABEL[target.gender]] } } },
    { $sample: { size: count } },
  ]);
  // Not enough left: make new ones near their age who'd be interested in them.
  if (pool.length < count) {
    const made = await makeSamples({
      count: count - pool.length, gender: { men: 'man', women: 'woman' }[target.interestedIn] || 'mix',
      minAge: Math.max(18, target.age - 3), maxAge: target.age + 3,
      interestedIn: { man: 'men', woman: 'women' }[target.gender] || 'everyone',
    });
    pool.push(...made.map((u) => u.toObject()));
  }

  await Swipe.deleteMany({ swiper: target._id, target: { $in: pool.map((u) => u._id) }, liked: false });
  for (const raw of pool) {
    const s = User.hydrate(raw);
    const text = custom || pick(OPENERS);
    if (kind === 'match') {
      await Swipe.updateOne({ swiper: s._id, target: target._id }, { liked: true }, { upsert: true });
      await Swipe.updateOne({ swiper: target._id, target: s._id }, { liked: true }, { upsert: true });
      const pairKey = Match.pairKeyFor(s._id, target._id);
      const users = [s._id, target._id].sort((a, b) => String(a).localeCompare(String(b)));
      const m = await Match.findOneAndUpdate({ pairKey }, { $setOnInsert: { pairKey, users } }, { upsert: true, returnDocument: 'after' });
      emitToUser(target._id, 'match', { id: m.id, user: s.toPublic() });
      await deliverMessage(m, s, text);
    } else {
      const note = kind === 'message' ? text : undefined;
      await Swipe.updateOne({ swiper: s._id, target: target._id }, note ? { liked: true, note } : { liked: true, $unset: { note: 1 } }, { upsert: true });
      emitToUser(target._id, 'liked', note ? { message: true, name: s.name } : {});
      pushTo(target._id, note
        ? { title: `${s.name} wants to message you 💬`, body: 'Open SparkMatch to see who.', url: '/', tag: 'like-' + s.id }
        : { title: 'Someone liked you 💗', body: 'Open SparkMatch to see who.', url: '/likes', tag: 'like-' + s.id });
    }
  }
  const names = pool.map((u) => u.name);
  res.json({ ok: true, sent: pool.length, names, to: target.name });
});

// ---- Add sample profiles (test mode only) ----
r.post('/samples/generate', async (req, res) => {
  if (!testToolsOn()) return res.status(403).json({ error: 'Adding sample profiles is off. ' + testToolsOffReason() });
  const made = await makeSamples(req.body || {});
  res.status(201).json({ ok: true, made: made.length, names: made.map((u) => u.name) });
});

r.post('/samples/one', (req, res, next) => (testToolsOn() ? next() : res.status(403).json({ error: 'Adding sample profiles is off. ' + testToolsOffReason() })),
  upload.single('photo'), async (req, res) => {
    try {
      const u = await makeOneSample(req.body || {}, req.file ? '/uploads/' + req.file.filename : '');
      res.status(201).json({ ok: true, user: listUser(u) });
    } catch (e) {
      if (req.file) fs.unlink(req.file.path).catch(() => {});
      res.status(400).json({ error: e.message });
    }
  });

// Removes every like, match and message that came from sample profiles. The profiles stay.
r.post('/samples/clear', async (req, res) => {
  const ids = await User.distinct('_id', { email: DEMO });
  const matchIds = await Match.find({ users: { $in: ids } }).distinct('_id');
  await Promise.all([
    Message.deleteMany({ match: { $in: matchIds } }),
    Match.deleteMany({ _id: { $in: matchIds } }),
    Swipe.deleteMany({ $or: [{ swiper: { $in: ids } }, { target: { $in: ids } }] }),
  ]);
  res.json(await sampleReport());
});

// Deletes all sample profiles and everything connected to them.
r.post('/samples/delete', async (req, res) => {
  const ids = await User.distinct('_id', { email: DEMO });
  const matchIds = await Match.find({ users: { $in: ids } }).distinct('_id');
  await Promise.all([
    Message.deleteMany({ match: { $in: matchIds } }),
    Match.deleteMany({ _id: { $in: matchIds } }),
    Swipe.deleteMany({ $or: [{ swiper: { $in: ids } }, { target: { $in: ids } }] }),
    PushSub.deleteMany({ user: { $in: ids } }),
  ]);
  await User.deleteMany({ _id: { $in: ids } });
  res.json(await sampleReport());
});

// ?status=paid|created|all  &page=1
r.get('/payments', async (req, res) => {
  const find = {};
  if (req.query.status === 'paid' || req.query.status === 'created') find.status = req.query.status;
  const page = Math.max(1, Number(req.query.page) || 1);
  const [total, list] = await Promise.all([
    Payment.countDocuments(find),
    Payment.find(find).sort({ createdAt: -1 }).skip((page - 1) * PAGE).limit(PAGE).populate('user', 'name email').lean(),
  ]);
  res.json({
    total, page, pages: Math.max(1, Math.ceil(total / PAGE)),
    payments: list.map((p) => ({
      id: String(p._id), user: p.user ? { id: String(p.user._id), name: p.user.name, email: p.user.email } : null,
      product: p.product, amount: rupees(p.amountPaise), discount: rupees(p.discountPaise || 0), coupon: p.coupon,
      provider: p.provider, status: p.status, orderId: p.orderId, paymentId: p.paymentId, at: p.createdAt,
    })),
  });
});

r.get('/coupons', async (req, res) => {
  const list = await Coupon.find().sort({ createdAt: -1 }).lean();
  res.json({ coupons: list.map(({ _id, __v, ...c }) => c) });
});

// { code, percentOff, maxUses?, days?, products? }
r.post('/coupons', async (req, res) => {
  const b = req.body || {};
  const code = String(b.code || '').trim().toUpperCase();
  const pct = Number(b.percentOff);
  const products = (Array.isArray(b.products) ? b.products : []).filter((p) => config.products[p]);
  if (!/^[A-Z0-9_-]{3,30}$/.test(code)) return res.status(400).json({ error: 'Code: 3 to 30 letters, numbers, - or _' });
  if (!(pct >= 1 && pct <= 100)) return res.status(400).json({ error: 'Discount must be 1 to 100%' });
  if (await Coupon.exists({ code })) return res.status(409).json({ error: 'That code already exists' });
  const days = Number(b.days) || 0;
  await Coupon.create({
    code, percentOff: pct, products, maxUses: Math.max(0, Number(b.maxUses) || 0),
    expiresAt: days > 0 ? new Date(Date.now() + days * 864e5) : null,
  });
  res.status(201).json({ ok: true });
});

r.patch('/coupons/:code', async (req, res) => {
  const c = await Coupon.findOneAndUpdate({ code: String(req.params.code).toUpperCase() }, { active: Boolean(req.body?.active) }, { returnDocument: 'after' });
  if (!c) return res.status(404).json({ error: 'Coupon not found' });
  res.json({ ok: true });
});

r.delete('/coupons/:code', async (req, res) => {
  await Coupon.deleteOne({ code: String(req.params.code).toUpperCase() });
  res.json({ ok: true });
});

export default r;
