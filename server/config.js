// All settings come from server/.env (see .env.example).
const env = process.env;

export const config = {
  port: Number(env.PORT || 5000),
  isProd: env.NODE_ENV === 'production',
  mongoUri: env.MONGODB_URI || 'mongodb://127.0.0.1:27017/sparkmatch',
  jwtSecret: env.JWT_SECRET || 'dev-only-change-me',
  pricePaise: Number(env.CHAT_PRICE_PAISE || 29900), // ₹299
  razorpay: {
    keyId: env.RAZORPAY_KEY_ID || '',
    keySecret: env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: env.RAZORPAY_WEBHOOK_SECRET || '',
    upiOnly: env.RAZORPAY_UPI_ONLY === 'true', // payment links show only UPI
    linkMinutes: Math.max(16, Number(env.PAYMENT_LINK_MINUTES || 20)), // how long a QR / link works
  },
  vapid: {
    publicKey: env.VAPID_PUBLIC_KEY || '',
    privateKey: env.VAPID_PRIVATE_KEY || '',
    subject: env.VAPID_SUBJECT || 'mailto:admin@example.com',
  },
};

// Everything that can be bought. Prices in paise (₹1 = 100 paise); change them in server/.env.
config.products = {
  chat: { title: 'Chat unlock', pricePaise: config.pricePaise, note: 'One-time payment' },
  premium: { title: 'SparkMatch Premium', pricePaise: Number(env.PREMIUM_PRICE_PAISE || 49900), days: 30, note: '30 days, no auto-renew' },
  boost: { title: 'Boost', pricePaise: Number(env.BOOST_PRICE_PAISE || 4900), minutes: 30, note: '30 minutes at the top' },
  superlikes: { title: '5 Super Likes', pricePaise: Number(env.SUPERLIKES_PRICE_PAISE || 9900), count: 5, note: 'Never expire' },
};
// Free Super Likes per day (Premium members get more).
config.superLikesPerDay = { free: 1, premium: 5 };
config.boostMinutes = config.products.boost.minutes;

// Timezone used for "today" and daily charts in the admin panel.
// Where people open the site. Razorpay sends them back here after paying by UPI link.
config.siteUrl = String(env.SITE_URL || 'http://localhost:5173').replace(/\/+$/, '');
config.timezone = env.TIMEZONE || 'Asia/Kolkata';

// Password for the admin panel (/admin): log in with an email from ADMIN_EMAILS and this. At least 12 characters.
config.adminPassword = String(env.ADMIN_PASSWORD || '');

// Accounts that are always admins, from ADMIN_EMAILS in server/.env (comma-separated).
config.adminEmails = new Set(String(env.ADMIN_EMAILS || '').split(',').map((e) => e.trim().toLowerCase()).filter(Boolean));

config.razorpayOn = Boolean(config.razorpay.keyId && config.razorpay.keySecret);
// Demo payments unlock chat without charging. Never available in production.
config.demoPayments = !config.razorpayOn && !config.isProd;

if (config.isProd && config.jwtSecret === 'dev-only-change-me') {
  throw new Error('Set JWT_SECRET in server/.env before running in production');
}
