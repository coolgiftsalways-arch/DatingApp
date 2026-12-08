// Create, list or switch off coupon codes.
//   npm run coupon                                  list all coupons
//   npm run coupon -- LAUNCH50 50                   50% off everything, unlimited
//   npm run coupon -- INSTA20 20 100 30 premium     20% off Premium, 100 uses, expires in 30 days
//   npm run coupon -- LAUNCH50 off                  switch a coupon off
// Products: chat, premium, boost, superlikes (comma-separated; leave out for all).
import mongoose from 'mongoose';
import { connectDB } from './lib/db.js';
import { Coupon } from './models/index.js';
import { config } from './config.js';

const [code, percent, maxUses = '0', days = '0', products = ''] = process.argv.slice(2);
await connectDB();

if (!code) {
  const all = await Coupon.find().sort({ createdAt: -1 });
  if (!all.length) console.log('No coupons yet. Create one: npm run coupon -- LAUNCH50 50');
  for (const c of all) {
    console.log(`${c.active ? '✅' : '⛔'} ${c.code.padEnd(14)} ${String(c.percentOff).padStart(3)}% off  ` +
      `used ${c.uses}${c.maxUses ? '/' + c.maxUses : ''}  ` +
      `${c.products.length ? c.products.join(',') : 'all products'}  ` +
      `${c.expiresAt ? 'expires ' + c.expiresAt.toISOString().slice(0, 10) : 'no expiry'}`);
  }
} else if (percent === 'off' || percent === 'on') {
  const r = await Coupon.updateOne({ code: code.toUpperCase() }, { active: percent === 'on' });
  console.log(r.matchedCount ? `${code.toUpperCase()} is now ${percent}.` : `No coupon called ${code.toUpperCase()}.`);
} else {
  const pct = Number(percent);
  const list = products ? products.split(',').map((p) => p.trim()) : [];
  const bad = list.filter((p) => !config.products[p]);
  if (!(pct >= 1 && pct <= 100) || bad.length || !/^[A-Za-z0-9_-]{3,30}$/.test(code)) {
    console.log('Usage: npm run coupon -- CODE PERCENT [maxUses] [days] [products]');
    if (bad.length) console.log('Unknown products: ' + bad.join(', ') + '. Use: ' + Object.keys(config.products).join(', '));
  } else {
    const expiresAt = Number(days) > 0 ? new Date(Date.now() + Number(days) * 864e5) : null;
    await Coupon.updateOne(
      { code: code.toUpperCase() },
      { percentOff: pct, maxUses: Number(maxUses) || 0, expiresAt, products: list, active: true },
      { upsert: true }
    );
    console.log(`✅ ${code.toUpperCase()}: ${pct}% off ${list.length ? list.join(', ') : 'everything'}` +
      `${Number(maxUses) ? `, ${maxUses} uses` : ''}${expiresAt ? `, until ${expiresAt.toISOString().slice(0, 10)}` : ''}.`);
  }
}
await mongoose.disconnect();
