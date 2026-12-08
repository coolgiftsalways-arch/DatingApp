import crypto from 'node:crypto';
import { Payment, User } from '../models/index.js';
import { emitToUser } from './realtime.js';

export function safeEqual(a, b) {
  const A = Buffer.from(String(a)), B = Buffer.from(String(b));
  return A.length === B.length && crypto.timingSafeEqual(A, B);
}

// Marks an order paid and unlocks chat. Safe to call twice (browser + webhook).
export async function markPaid(orderId, paymentId, amountPaise) {
  const pay = await Payment.findOne({ orderId });
  if (!pay || amountPaise < pay.amountPaise) return false;
  await Payment.updateOne({ _id: pay._id }, { status: 'paid', paymentId });
  await User.updateOne({ _id: pay.user, isPaid: false }, { isPaid: true, paidAt: new Date() });
  emitToUser(pay.user, 'unlocked');
  return true;
}
