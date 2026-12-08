import { Router } from 'express';
import express from 'express';
import crypto from 'node:crypto';
import { requireAuth } from '../middleware/auth.js';
import { Payment } from '../models/index.js';
import { markPaid, safeEqual } from '../lib/payments.js';
import { config } from '../config.js';

const r = Router();
const { keyId, keySecret, webhookSecret } = config.razorpay;

// Starts a ₹299 Razorpay order (or tells the page to use demo mode).
r.post('/order', requireAuth, async (req, res) => {
  if (req.user.isPaid) return res.json({ alreadyPaid: true });
  if (!config.razorpayOn) {
    return config.demoPayments ? res.json({ demo: true }) : res.status(503).json({ error: 'Payments are not configured' });
  }

  const rz = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64'),
    },
    body: JSON.stringify({
      amount: config.pricePaise,
      currency: 'INR',
      receipt: `u${req.user.id}-${Date.now()}`.slice(0, 40),
      notes: { user_id: req.user.id },
    }),
  });
  const order = await rz.json();
  if (!rz.ok) return res.status(502).json({ error: 'Could not start payment, try again' });

  await Payment.create({ user: req.user._id, provider: 'razorpay', orderId: order.id, amountPaise: config.pricePaise });
  res.json({ keyId, orderId: order.id, amount: config.pricePaise, currency: 'INR', name: req.user.name, email: req.user.email });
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
  req.user.isPaid = true;
  res.json({ user: req.user.toSelf() });
});

// Development only: unlock without paying.
r.post('/demo', requireAuth, async (req, res) => {
  if (!config.demoPayments) return res.sendStatus(404);
  const orderId = 'demo_' + crypto.randomUUID();
  await Payment.create({ user: req.user._id, provider: 'demo', orderId, amountPaise: config.pricePaise });
  await markPaid(orderId, 'demo_pay', config.pricePaise);
  req.user.isPaid = true;
  res.json({ user: req.user.toSelf() });
});

// Razorpay server-to-server webhook: unlocks even if the user closed the tab.
// Mounted before express.json() because the signature is over the raw body.
export const webhook = Router();
webhook.post('/', express.raw({ type: 'application/json' }), async (req, res) => {
  if (!webhookSecret) return res.sendStatus(404);
  const expected = crypto.createHmac('sha256', webhookSecret).update(req.body).digest('hex');
  if (!safeEqual(expected, req.get('x-razorpay-signature') || '')) return res.sendStatus(400);
  const event = JSON.parse(req.body.toString());
  if (event.event === 'payment.captured' || event.event === 'order.paid') {
    const p = event.payload.payment.entity;
    await markPaid(p.order_id, p.id, p.amount);
  }
  res.sendStatus(200);
});

export default r;
