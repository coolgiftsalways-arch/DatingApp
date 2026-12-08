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
  },
  vapid: {
    publicKey: env.VAPID_PUBLIC_KEY || '',
    privateKey: env.VAPID_PRIVATE_KEY || '',
    subject: env.VAPID_SUBJECT || 'mailto:admin@example.com',
  },
};

config.razorpayOn = Boolean(config.razorpay.keyId && config.razorpay.keySecret);
// Demo payments unlock chat without charging. Never available in production.
config.demoPayments = !config.razorpayOn && !config.isProd;

if (config.isProd && config.jwtSecret === 'dev-only-change-me') {
  throw new Error('Set JWT_SECRET in server/.env before running in production');
}
