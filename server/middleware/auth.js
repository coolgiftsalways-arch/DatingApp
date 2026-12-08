import { readToken } from '../lib/auth.js';
import { User } from '../models/index.js';
import { config } from '../config.js';

// Requires a logged-in user; puts them on req.user.
export async function requireAuth(req, res, next) {
  const uid = readToken(req.cookies.token);
  const user = uid && (await User.findById(uid).catch(() => null));
  if (!user) return res.status(401).json({ error: 'Please log in' });
  req.user = user;
  next();
}

// Chat is only for users who paid.
export function requirePaid(req, res, next) {
  if (!req.user.isPaid) {
    return res.status(402).json({ error: `Unlock chat for ₹${config.pricePaise / 100}`, code: 'PAYMENT_REQUIRED' });
  }
  next();
}
