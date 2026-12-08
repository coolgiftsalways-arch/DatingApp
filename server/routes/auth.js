import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User, GENDERS, INTERESTS, PushSub } from '../models/index.js';
import { setAuthCookie, clearAuthCookie, readToken } from '../lib/auth.js';
import { requireAuth } from '../middleware/auth.js';
import { config } from '../config.js';
import { rateLimit } from '../lib/rateLimit.js';

const r = Router();
const authLimit = rateLimit({ windowMs: 15 * 60_000, max: 20, message: 'Too many attempts. Try again in a few minutes.' });
const clean = (s, max) => String(s ?? '').trim().slice(0, max);

r.post('/signup', authLimit, async (req, res) => {
  const b = req.body || {};
  const email = clean(b.email, 200).toLowerCase();
  const password = String(b.password || '');
  const name = clean(b.name, 50);
  const age = Number(b.age);
  if (!/^\S+@\S+\.\S+$/.test(email)) return res.status(400).json({ error: 'Enter a valid email' });
  if (password.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
  if (!name) return res.status(400).json({ error: 'Name is required' });
  if (!Number.isInteger(age) || age < 18 || age > 100) return res.status(400).json({ error: 'You must be 18 or older' });
  if (!GENDERS.includes(b.gender) || !INTERESTS.includes(b.interestedIn)) {
    return res.status(400).json({ error: 'Pick your gender and who you want to meet' });
  }
  if (await User.exists({ email })) return res.status(409).json({ error: 'That email is already registered' });

  const user = await User.create({
    email, name, age,
    passwordHash: await bcrypt.hash(password, 10),
    gender: b.gender, interestedIn: b.interestedIn,
    city: clean(b.city, 60), bio: clean(b.bio, 500),
  });
  setAuthCookie(res, user.id);
  res.status(201).json({ user: user.toSelf() });
});

r.post('/login', authLimit, async (req, res) => {
  const b = req.body || {};
  const user = await User.findOne({ email: clean(b.email, 200).toLowerCase() });
  if (!user || !(await bcrypt.compare(String(b.password || ''), user.passwordHash))) {
    return res.status(401).json({ error: 'Wrong email or password' });
  }
  if (user.banned) return res.status(403).json({ error: 'This account has been suspended. Contact support if you think this is a mistake.' });
  setAuthCookie(res, user.id);
  res.json({ user: user.toSelf() });
});

r.post('/logout', async (req, res) => {
  // Stop sending this device notifications for the account that is logging out.
  const uid = readToken(req.cookies.token);
  if (uid && req.body?.endpoint) await PushSub.deleteOne({ endpoint: String(req.body.endpoint), user: uid });
  clearAuthCookie(res);
  res.json({ ok: true });
});

// Public settings the pages need: prices (in rupees), whether payments are in demo mode.
const publicConfig = () => ({
  price: config.pricePaise / 100,
  demoPayments: config.demoPayments,
  products: Object.fromEntries(Object.entries(config.products).map(([k, p]) => [k, { title: p.title, price: p.pricePaise / 100, note: p.note }])),
  superLikesPerDay: config.superLikesPerDay,
  boostMinutes: config.boostMinutes,
  upiLink: config.razorpayOn, // show the "Pay by UPI (QR)" option
});

r.get('/config', (req, res) => {
  res.json(publicConfig());
});

r.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user.toSelf(), ...publicConfig() });
});

export default r;
