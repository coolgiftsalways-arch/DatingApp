import jwt from 'jsonwebtoken';
import { config } from '../config.js';

const COOKIE = 'token';

export function setAuthCookie(res, userId) {
  const token = jwt.sign({ uid: String(userId) }, config.jwtSecret, { expiresIn: '30d' });
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    maxAge: 30 * 24 * 3600 * 1000,
  });
}

export const clearAuthCookie = (res) => res.clearCookie(COOKIE);

// Returns the user id in a token, or null.
export function readToken(token) {
  try {
    return jwt.verify(token || '', config.jwtSecret).uid;
  } catch {
    return null;
  }
}

// Pulls the token out of a raw Cookie header (used by Socket.IO).
export function tokenFromCookieHeader(header = '') {
  const m = header.match(/(?:^|;\s*)token=([^;]+)/);
  return m ? decodeURIComponent(m[1]) : '';
}
