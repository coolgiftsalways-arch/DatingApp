import { Router } from 'express';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs/promises';
import multer from 'multer';
import { fileURLToPath } from 'node:url';
import { requireAuth } from '../middleware/auth.js';
import { GENDERS, INTERESTS } from '../models/index.js';

export const UPLOAD_DIR = fileURLToPath(new URL('../uploads/', import.meta.url));

const r = Router();
const clean = (s, max) => String(s ?? '').trim().slice(0, max);

r.put('/', requireAuth, async (req, res) => {
  const b = req.body || {};
  const u = req.user;
  if (clean(b.name, 50)) u.name = clean(b.name, 50);
  if (b.city !== undefined) u.city = clean(b.city, 60);
  if (b.bio !== undefined) u.bio = clean(b.bio, 500);
  if (GENDERS.includes(b.gender)) u.gender = b.gender;
  if (INTERESTS.includes(b.interestedIn)) u.interestedIn = b.interestedIn;
  await u.save();
  res.json({ user: u.toSelf() });
});

export const upload = multer({
  storage: multer.diskStorage({
    destination: UPLOAD_DIR,
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    cb(null, /^image\/(jpeg|png|webp)$/.test(file.mimetype) && /\.(jpe?g|png|webp)$/i.test(file.originalname)),
});

r.post('/photo', requireAuth, upload.single('photo'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Upload a JPG, PNG or WEBP under 5 MB' });
  const old = req.user.photo;
  req.user.photo = '/uploads/' + req.file.filename;
  await req.user.save();
  // Remove the previous photo file.
  if (old?.startsWith('/uploads/')) fs.unlink(path.join(UPLOAD_DIR, path.basename(old))).catch(() => {});
  res.json({ photo: req.user.photo });
});

export default r;
