import { readToken } from '../lib/auth.js';
import { User } from '../models/index.js';
import { config } from '../config.js';

// Requires a logged-in user; puts them on req.user.
export async function requireAuth(req, res, next) {
  const uid = readToken(req.cookies.token);
  const user = uid && (await User.findById(uid).catch(() => null));
  if (!user) return res.status(401).json({ error: 'Please log in' });
  if (user.banned) return res.status(403).json({ error: 'This account has been suspended', code: 'BANNED' });
  req.user = user;
  next();
}

// Admin panel only. Use after requireAuth. Admins: ADMIN_EMAILS in server/.env, or npm run make-admin -- their@email.com
export function requireAdmin(req, res, next) {
  if (!req.user.hasAdmin()) return res.status(403).json({ error: 'Admins only' });
  next();
}

// Chat is only for users who paid.
export function requirePaid(req, res, next) {
  if (!req.user.isPaid) {
    return res.status(402).json({ error: `Unlock chat for ₹${config.pricePaise / 100}`, code: 'PAYMENT_REQUIRED' });
  }
  next();
}
