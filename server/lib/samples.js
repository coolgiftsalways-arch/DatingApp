import { Setting, Swipe, User } from '../models/index.js';
import { config } from '../config.js';

// Sample profiles are the made-up people added by `npm run seed` (emails ending in @demo.test).
// Admins control them from the admin panel (Sample profiles page).
export const SAMPLE_EMAIL = /@demo\.test$/;
export const isSample = (u) => SAMPLE_EMAIL.test(u?.email || '');

// show: sample profiles appear in the swipe deck, Likes and Matches.
// likeBack: when someone likes a sample profile it likes them back and says hi. Test mode only:
// in production it is always off, because members would be paying to talk to people who don't exist.
// likeBackEvery: they like back on every Nth like you give to sample profiles (1 = always).
// autoFill: in test mode, when someone runs out of sample profiles near their age, make 10 more.
const DEFAULTS = { show: !config.isProd, likeBack: true, likeBackEvery: 3, autoFill: true };
let cache = null;
let cachedAt = 0;

export async function sampleSettings() {
  if (cache && Date.now() - cachedAt < 10_000) return cache;
  const saved = (await Setting.findOne({ key: 'samples' }).lean())?.value || {};
  cache = { ...DEFAULTS, ...saved };
  if (config.isProd) cache.likeBack = false;
  cachedAt = Date.now();
  return cache;
}

export async function saveSampleSettings(patch) {
  const current = await sampleSettings();
  const next = {
    show: typeof patch.show === 'boolean' ? patch.show : current.show,
    likeBack: typeof patch.likeBack === 'boolean' ? patch.likeBack : current.likeBack,
    autoFill: typeof patch.autoFill === 'boolean' ? patch.autoFill : current.autoFill,
    likeBackEvery: [1, 2, 3, 4, 5, 10].includes(Number(patch.likeBackEvery)) ? Number(patch.likeBackEvery) : current.likeBackEvery,
  };
  await Setting.updateOne({ key: 'samples' }, { $set: { value: next } }, { upsert: true });
  cache = null;
  return sampleSettings();
}

// Test tools (admin sends likes/messages from sample profiles) only work while the site can't take
// real money: not in production, and no Razorpay keys or only test keys (rzp_test_…).
// So they can never reach paying customers.
const liveKeys = () => config.razorpayOn && !String(config.razorpay.keyId).startsWith('rzp_test_');
export const testToolsOn = () => !config.isProd && !liveKeys();
export const testToolsOffReason = () => config.isProd
  ? 'The site is running in production mode (NODE_ENV=production).'
  : liveKeys() ? 'Live Razorpay keys are set, so real payments are on.' : null;

// Should this like on a sample profile get a like back? (test mode) Every Nth like does.
export async function sampleLikesBack(me, target) {
  const s = await sampleSettings();
  if (!isSample(target) || !s.likeBack) return false;
  const sampleIds = await User.distinct('_id', { email: SAMPLE_EMAIL });
  const n = await Swipe.countDocuments({ swiper: me._id, liked: true, target: { $in: sampleIds } });
  return n % (s.likeBackEvery || 1) === 0;
}

// Query parts that leave sample profiles out while they are hidden.
export async function sampleFilter() {
  return (await sampleSettings()).show ? {} : { email: { $not: SAMPLE_EMAIL } };
}
export async function hiddenSampleIds() {
  return (await sampleSettings()).show ? [] : User.distinct('_id', { email: SAMPLE_EMAIL });
}
