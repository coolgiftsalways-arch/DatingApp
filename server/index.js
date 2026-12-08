import express from 'express';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import cookieParser from 'cookie-parser';
import { Server } from 'socket.io';
import { config } from './config.js';
import { setIO } from './lib/realtime.js';
import { connectDB } from './lib/db.js';
import { initPush } from './lib/push.js';
import { adminPasswordProblem } from './lib/adminAuth.js';
import { setupChat } from './lib/chat.js';
import authRoutes from './routes/auth.js';
import profileRoutes, { UPLOAD_DIR } from './routes/profile.js';
import discoverRoutes from './routes/discover.js';
import perkRoutes from './routes/perks.js';
import adminRoutes from './routes/admin.js';
import matchRoutes from './routes/matches.js';
import payRoutes, { webhook } from './routes/pay.js';
import pushRoutes from './routes/push.js';

const app = express();
const server = http.createServer(app);
const io = new Server(server);
setIO(io);
setupChat(io);

app.disable('x-powered-by');
app.set('trust proxy', 1); // real visitor IPs behind Render/Railway/nginx (used by the rate limiter)
app.use('/api/pay/webhook', webhook); // needs the raw body, so before express.json()
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.use('/api', authRoutes);
app.use('/api', discoverRoutes);
app.use('/api', perkRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/me', profileRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/pay', payRoutes);
app.use('/api/push', pushRoutes);
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

app.use('/uploads', express.static(UPLOAD_DIR, { maxAge: '7d' }));

// In production the server also serves the built React app (client/dist).
const DIST = fileURLToPath(new URL('../client/dist/', import.meta.url));
if (fs.existsSync(DIST)) {
  app.use(express.static(DIST, {
    setHeaders: (res, file) => { if (file.endsWith('sw.js') || file.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache'); },
  }));
  // Any other page (/matches, /chat/123...) is a React route.
  app.get('/{*path}', (req, res) => res.sendFile('index.html', { root: DIST }));
}

app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});

await connectDB();
await initPush();
const adminPwProblem = adminPasswordProblem();
if (adminPwProblem) console.warn(`⚠️  Admin password login is OFF: ${adminPwProblem}.`);
else if (config.adminPassword) console.log(`🔐 Admin panel: /admin (log in with ${[...config.adminEmails].join(' or ')} + ADMIN_PASSWORD)`);

server.listen(config.port, () => {
  console.log(`✅ API running on http://localhost:${config.port}`);
  console.log(config.razorpayOn ? '💳 Payments: Razorpay' : config.demoPayments ? '💳 Payments: DEMO mode (no real charge)' : '💳 Payments: NOT configured');
  if (!fs.existsSync(DIST)) console.log('🖥  Open the site at http://localhost:5173 (React dev server)');
});
