import { Router } from 'express';
import express from 'express';
import crypto from 'node:crypto';
import { requireAuth } from '../middleware/auth.js';
import { Payment, User } from '../models/index.js';
import { markPaid, safeEqual, quote, PayError } from '../lib/payments.js';
import { config } from '../config.js';
import { createPaymentLink, fetchPaymentLink, cancelPaymentLink, verifyLinkCallback } from '../lib/razorpayLinks.js';

const r = Router();
const { keyId, keySecret, webhookSecret } = config.razorpay;

const toRupees = (q) => ({ ...q, original: q.original / 100, amount: q.amount / 100, discount: q.discount / 100 });

// Shows a price, with a coupon applied: { product, coupon? }
r.post('/quote', requireAuth, async (req, res) => {
  try {
    res.json(toRupees(await quote(req.user, req.body?.product, req.body?.coupon)));
  } catch (err) {
    if (err instanceof PayError) return res.status(400).json({ error: err.message });
    throw err;
  }
});

// Starts a payment: { product, coupon? }. Free (100% off) orders complete straight away;
// without Razorpay keys (development) the page is told to use demo mode.
r.post('/order', requireAuth, async (req, res) => {
  let q;
  try {
    q = await quote(req.user, req.body?.product || 'chat', req.body?.coupon);
  } catch (err) {
    if (err instanceof PayError) return res.status(400).json({ error: err.message });
    throw err;
  }
  const base = { user: req.user._id, product: q.product, coupon: q.coupon, discountPaise: q.discount, amountPaise: q.amount };

  if (q.amount === 0) {
    const orderId = 'free_' + crypto.randomUUID();
    await Payment.create({ ...base, provider: 'coupon', orderId });
    await markPaid(orderId, 'coupon', 0);
    return res.json({ done: true, user: (await User.findById(req.user._id)).toSelf() });
  }
  if (!config.razorpayOn) {
    return config.demoPayments ? res.json({ demo: true }) : res.status(503).json({ error: 'Payments are not configured' });
  }

  const product = config.products[q.product];
  const rz = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64'),
    },
    body: JSON.stringify({
      amount: q.amount,
      currency: 'INR',
      receipt: `u${req.user.id}-${Date.now()}`.slice(0, 40),
      notes: { user_id: req.user.id, product: q.product, coupon: q.coupon || '' },
    }),
  });
  const order = await rz.json();
  if (!rz.ok) return res.status(502).json({ error: 'Could not start payment, try again' });

  await Payment.create({ ...base, provider: 'razorpay', orderId: order.id });
  res.json({ keyId, orderId: order.id, amount: q.amount, currency: 'INR', description: product.title, name: req.user.name, email: req.user.email });
});

// ---- Pay by UPI: Razorpay Payment Link shown as a QR code (like the gadgets site) ----
// { product, coupon? } → { linkId, url, amount, expiresAt } (or done/demo like /order)
r.post('/link', requireAuth, async (req, res) => {
  let q;
  try {
    q = await quote(req.user, req.body?.product || 'chat', req.body?.coupon);
  } catch (err) {
    if (err instanceof PayError) return res.status(400).json({ error: err.message });
    throw err;
  }
  if (q.amount === 0 || !config.razorpayOn) return res.status(400).json({ error: 'Use the normal Pay button' });

  const product = config.products[q.product];
  const ref = `SM${Date.now().toString(36)}${crypto.randomBytes(2).toString('hex')}`.toUpperCase();
  let link;
  try {
    link = await createPaymentLink({
      amountPaise: q.amount,
      referenceId: ref,
      description: `SparkMatch: ${product.title}`,
      customer: { name: req.user.name, email: req.user.email },
      callbackUrl: `${config.siteUrl}/api/pay/link-callback`,
      notes: { user_id: req.user.id, product: q.product, coupon: q.coupon || '' },
    });
  } catch (err) {
    console.error('Razorpay payment link error:', err.message);
    return res.status(502).json({ error: "We couldn't start the payment. Please try again in a moment." });
  }
  await Payment.create({ user: req.user._id, provider: 'razorpay', orderId: link.id, product: q.product, coupon: q.coupon, discountPaise: q.discount, amountPaise: q.amount });
  res.json({ linkId: link.id, url: link.short_url, amount: q.amount / 100, expiresAt: new Date(link.expire_by * 1000) });
});

// The page asks every few seconds: has this link been paid?
r.get('/link/:id', requireAuth, async (req, res) => {
  const pay = await Payment.findOne({ orderId: String(req.params.id), user: req.user._id });
  if (!pay) return res.status(404).json({ error: 'Payment not found' });
  if (pay.status !== 'paid') {
    try {
      const link = await fetchPaymentLink(pay.orderId);
      if (link.status === 'paid') {
        const p = (link.payments || []).find((x) => x.status === 'captured') || link.payments?.[0];
        await markPaid(pay.orderId, p?.payment_id || 'link', link.amount_paid);
      } else if (['expired', 'cancelled'].includes(link.status)) {
        return res.json({ paid: false, expired: true });
      }
    } catch { /* try again next time */ }
  }
  const fresh = await Payment.findById(pay._id);
  if (fresh.status !== 'paid') return res.json({ paid: false });
  res.json({ paid: true, product: fresh.product, user: (await User.findById(req.user._id)).toSelf() });
});

// "Cancel" on the QR screen: closes the link so it can't be paid later by mistake.
r.post('/link/:id/cancel', requireAuth, async (req, res) => {
  const pay = await Payment.findOne({ orderId: String(req.params.id), user: req.user._id, status: 'created' });
  if (pay) await cancelPaymentLink(pay.orderId).catch(() => {});
  res.json({ ok: true });
});

// Razorpay sends the browser here after paying through the link (phones, or "open payment page").
r.get('/link-callback', async (req, res) => {
  const { razorpay_payment_id: paymentId, razorpay_payment_link_id: linkId, razorpay_payment_link_reference_id: referenceId,
    razorpay_payment_link_status: status, razorpay_signature: signature } = req.query;
  const ok = [paymentId, linkId, referenceId, status, signature].every((v) => typeof v === 'string' && v.length > 0 && v.length < 200);
  const pay = ok ? await Payment.findOne({ orderId: linkId }) : null;
  if (!pay || status !== 'paid' || !verifyLinkCallback({ linkId, referenceId, status, paymentId, signature })) {
    return res.redirect(`${config.siteUrl}/?payment=failed`);
  }
  try {
    const link = await fetchPaymentLink(linkId);
    if (link.status === 'paid') await markPaid(linkId, paymentId, link.amount_paid);
  } catch { /* the webhook or the page's status check will finish it */ }
  res.redirect(`${config.siteUrl}/?payment=done&product=${pay.product}`);
});

// Razorpay Checkout calls this from the browser after a successful payment.
r.post('/verify', requireAuth, async (req, res) => {
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: sig } = req.body || {};
  if (!config.razorpayOn || !orderId || !paymentId || !sig) return res.status(400).json({ error: 'Bad payment data' });
  const pay = await Payment.findOne({ orderId: String(orderId), user: req.user._id });
  if (!pay) return res.status(404).json({ error: 'Order not found' });

  const expected = crypto.createHmac('sha256', keySecret).update(`${orderId}|${paymentId}`).digest('hex');
  if (!safeEqual(expected, sig)) return res.status(400).json({ error: 'Payment could not be verified' });

  await markPaid(pay.orderId, String(paymentId), pay.amountPaise);
  res.json({ user: (await User.findById(req.user._id)).toSelf() });
});

// Development only: complete a purchase without paying. { product, coupon? }
r.post('/demo', requireAuth, async (req, res) => {
  if (!config.demoPayments) return res.sendStatus(404);
  let q;
  try {
    q = await quote(req.user, req.body?.product || 'chat', req.body?.coupon);
  } catch (err) {
    if (err instanceof PayError) return res.status(400).json({ error: err.message });
    throw err;
  }
  const orderId = 'demo_' + crypto.randomUUID();
  await Payment.create({ user: req.user._id, provider: 'demo', orderId, product: q.product, coupon: q.coupon, discountPaise: q.discount, amountPaise: q.amount });
  await markPaid(orderId, 'demo_pay', q.amount);
  res.json({ user: (await User.findById(req.user._id)).toSelf() });
});

// Razorpay server-to-server webhook: unlocks even if the user closed the tab.
// Mounted before express.json() because the signature is over the raw body.
export const webhook = Router();
webhook.post('/', express.raw({ type: 'application/json' }), async (req, res) => {
  if (!webhookSecret) return res.sendStatus(404);
  const expected = crypto.createHmac('sha256', webhookSecret).update(req.body).digest('hex');
  if (!safeEqual(expected, req.get('x-razorpay-signature') || '')) return res.sendStatus(400);
  const event = JSON.parse(req.body.toString());
  if (event.event === 'payment_link.paid') {
    const link = event.payload.payment_link.entity;
    await markPaid(link.id, event.payload.payment?.entity?.id || 'link', link.amount_paid);
  } else if (event.event === 'payment.captured' || event.event === 'order.paid') {
    const p = event.payload.payment.entity;
    await markPaid(p.order_id, p.id, p.amount);
  }
  res.sendStatus(200);
});

export default r;
