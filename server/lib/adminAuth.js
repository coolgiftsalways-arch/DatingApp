import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { User } from '../models/index.js';
import { readToken } from './auth.js';

// Who can open the admin panel (/admin), set in server/.env:
//  - any email in ADMIN_EMAILS + ADMIN_PASSWORD (no user account needed), or
//  - a user account that is an admin (ADMIN_EMAILS or npm run make-admin), with its own password.
// Logging in sets an "admin" cookie for 30 days. Changing ADMIN_PASSWORD logs those sessions out.
const COOKIE = 'admin';
const MIN_LENGTH = 12;
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const fingerprint = (email) => sha(`sparkmatch-admin:${email}:${config.adminPassword}`).toString('hex').slice(0, 16);
const norm = (e) => String(e || '').trim().toLowerCase();

export function adminPasswordProblem() {
  const p = config.adminPassword;
  if (!p) return null;
  if (p.length < MIN_LENGTH) return `ADMIN_PASSWORD must be at least ${MIN_LENGTH} characters`;
  if (!/[a-z]/.test(p) || !/[A-Z]/.test(p) || !/\d/.test(p) || !/[^A-Za-z0-9]/.test(p)) {
    return 'ADMIN_PASSWORD should mix UPPER and lower case letters, numbers and a symbol';
  }
  if (!config.adminEmails.size) return 'add your email to ADMIN_EMAILS to log in with ADMIN_PASSWORD';
  return null;
}
export const passwordLoginOn = () => Boolean(config.adminPassword) && !adminPasswordProblem();

// Constant-time compare, so the password can't be worked out from response times.
const samePassword = (pw) => crypto.timingSafeEqual(sha(pw), sha(config.adminPassword));

// Returns { name, email, via } for a correct login, or null.
export async function adminLogin(emailIn, password) {
  const email = norm(emailIn);
  if (!email || !password) return null;
  const pwOk = passwordLoginOn() && samePassword(password); // always computed, same timing either way
  if (pwOk && config.adminEmails.has(email)) return { email, name: email, via: 'password' };
  const user = await User.findOne({ email });
  if (user && !user.banned && user.hasAdmin() && (await bcrypt.compare(String(password), user.passwordHash))) {
    return { email, name: user.name, via: 'account', uid: user.id };
  }
  return null;
}

export function setAdminCookie(res, who) {
  const body = who.uid ? { admin: true, uid: who.uid } : { admin: true, email: who.email, v: fingerprint(who.email) };
  const token = jwt.sign(body, config.jwtSecret, { expiresIn: '30d' });
  res.cookie(COOKIE, token, { httpOnly: true, sameSite: 'strict', secure: config.isProd, path: '/api/admin', maxAge: 30 * 864e5 });
}
export const clearAdminCookie = (res) => res.clearCookie(COOKIE, { path: '/api/admin' });

async function userIfAdmin(uid) {
  const user = uid && (await User.findById(uid).catch(() => null));
  return user && !user.banned && user.hasAdmin() ? user : null;
}

// Lets in: an admin-panel login, or someone logged in to the site with an admin account.
export async function requireAdminAccess(req, res, next) {
  let t = null;
  try { t = jwt.verify(req.cookies[COOKIE] || '', config.jwtSecret); } catch { /* not logged in here */ }
  if (t?.admin && t.email && passwordLoginOn() && config.adminEmails.has(t.email) && t.v === fingerprint(t.email)) {
    req.admin = { name: t.email, email: t.email, via: 'password' };
    return next();
  }
  const user = await userIfAdmin(t?.admin && t.uid) || await userIfAdmin(readToken(req.cookies.token));
  if (user) {
    req.user = user;
    req.admin = { name: user.name, email: user.email, via: t?.uid === user.id ? 'admin-login' : 'site' };
    return next();
  }
  res.status(401).json({ error: 'Please log in to the admin panel', code: 'ADMIN_LOGIN' });
}
