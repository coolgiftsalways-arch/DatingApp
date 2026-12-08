import crypto from 'node:crypto';
import { Coupon, Payment, User } from '../models/index.js';
import { emitToUser } from './realtime.js';
import { config } from '../config.js';

export function safeEqual(a, b) {
  const A = Buffer.from(String(a)), B = Buffer.from(String(b));
  return A.length === B.length && crypto.timingSafeEqual(A, B);
}

export class PayError extends Error {}

// Works out what a product costs this user, with an optional coupon code.
// Returns { product, original, amount, discount, coupon } (amounts in paise).
export async function quote(user, productKey, code) {
  const product = config.products[productKey];
  if (!product) throw new PayError('Unknown product');
  if (productKey === 'chat' && user.isPaid) throw new PayError('Chat is already unlocked');

  const original = product.pricePaise;
  let coupon = null;
  const clean = String(code || '').trim().toUpperCase();
  if (clean) {
    coupon = await Coupon.findOne({ code: clean, active: true });
    if (!coupon) throw new PayError('That coupon code is not valid');
    if (coupon.expiresAt && coupon.expiresAt < new Date()) throw new PayError('That coupon has expired');
    if (coupon.maxUses && coupon.uses >= coupon.maxUses) throw new PayError('That coupon has been used up');
    if (coupon.products.length && !coupon.products.includes(productKey)) throw new PayError(`That coupon doesn't work on ${product.title}`);
    if (await Payment.exists({ user: user._id, coupon: coupon.code, status: 'paid' })) throw new PayError('You have already used this coupon');
  }
  const discount = coupon ? Math.round((original * coupon.percentOff) / 100) : 0;
  let amount = original - discount;
  if (amount > 0 && amount < 100) amount = 100; // Razorpay's minimum is ₹1
  return { product: productKey, original, amount, discount, coupon: coupon?.code || null };
}

// Gives the user what they bought.
async function grant(userId, productKey) {
  const user = await User.findById(userId);
  if (!user) return;
  const now = new Date();
  if (productKey === 'chat') {
    if (!user.isPaid) { user.isPaid = true; user.paidAt = now; }
  } else if (productKey === 'premium') {
    const from = user.premiumUntil > now ? user.premiumUntil : now;
    user.premiumUntil = new Date(from.getTime() + config.products.premium.days * 864e5);
    if (!user.isPaid) { user.isPaid = true; user.paidAt = now; } // Premium includes chat
    user.boosts += 1; // and a free boost
  } else if (productKey === 'boost') {
    // Bought boosts start straight away.
    const from = user.boostUntil > now ? user.boostUntil : now;
    user.boostUntil = new Date(from.getTime() + config.boostMinutes * 6e4);
  } else if (productKey === 'superlikes') {
    user.superLikes += config.products.superlikes.count;
  }
  await user.save();
  emitToUser(user._id, 'unlocked');
}

// Marks an order paid and delivers it. Safe to call twice (browser + webhook): only the first call counts.
export async function markPaid(orderId, paymentId, amountPaise) {
  const pending = await Payment.findOne({ orderId });
  if (!pending || amountPaise < pending.amountPaise) return false;
  const pay = await Payment.findOneAndUpdate({ orderId, status: 'created' }, { status: 'paid', paymentId }, { returnDocument: 'after' });
  if (!pay) return true; // already done
  if (pay.coupon) await Coupon.updateOne({ code: pay.coupon }, { $inc: { uses: 1 } });
  await grant(pay.user, pay.product);
  return true;
}
