// Razorpay Payment Links: the same way the gadgets site takes UPI payments.
// We make one fixed-amount link per purchase. The page shows it as a QR code (computer) or opens it
// straight away (phone). Razorpay tells us it was paid three ways, any one is enough: the signed
// redirect back to our site, the webhook, and our own status check every few seconds.
// Docs: https://razorpay.com/docs/api/payments/payment-links/
import crypto from 'node:crypto';
import { config } from '../config.js';
import { safeEqual } from './payments.js';

const API = 'https://api.razorpay.com/v1';

async function request(path, { method = 'GET', body } = {}) {
  const { keyId, keySecret } = config.razorpay;
  const res = await fetch(API + path, {
    method,
    headers: { Authorization: 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64'), 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.description || `Razorpay request failed (${res.status})`);
  return data;
}

// amountPaise: whole paise. Razorpay needs expire_by at least 15 minutes ahead.
export function createPaymentLink({ amountPaise, referenceId, description, customer, callbackUrl, notes }) {
  const body = {
    amount: amountPaise,
    currency: 'INR',
    accept_partial: false,
    reference_id: referenceId,
    description: description.slice(0, 250),
    customer,
    notify: { sms: false, email: false },
    reminder_enable: false,
    expire_by: Math.floor(Date.now() / 1000) + config.razorpay.linkMinutes * 60,
    callback_url: callbackUrl,
    callback_method: 'get',
    notes,
  };
  if (config.razorpay.upiOnly) body.options = { checkout: { method: { upi: true, card: false, netbanking: false, wallet: false } } };
  return request('/payment_links', { method: 'POST', body });
}

export const fetchPaymentLink = (id) => request('/payment_links/' + encodeURIComponent(id));
export const cancelPaymentLink = (id) => request('/payment_links/' + encodeURIComponent(id) + '/cancel', { method: 'POST' });

// Proves the "you have paid" redirect really came from Razorpay.
export function verifyLinkCallback({ linkId, referenceId, status, paymentId, signature }) {
  if (!signature) return false;
  const expected = crypto.createHmac('sha256', config.razorpay.keySecret).update(`${linkId}|${referenceId}|${status}|${paymentId}`).digest('hex');
  return safeEqual(expected, signature);
}
