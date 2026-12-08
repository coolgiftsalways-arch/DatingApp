// Give (or take away) admin access.
//   npm run make-admin -- you@example.com
//   npm run make-admin -- you@example.com remove
import mongoose from 'mongoose';
import { connectDB } from './lib/db.js';
import { User } from './models/index.js';

const [email, remove] = process.argv.slice(2);
if (!email) {
  console.log('Usage: npm run make-admin -- you@example.com');
  process.exit(1);
}
await connectDB();
const r = await User.updateOne({ email: email.toLowerCase().trim() }, { isAdmin: remove !== 'remove' });
console.log(!r.matchedCount
  ? `No account with the email ${email}. Sign up on the site first, then run this again.`
  : remove === 'remove' ? `${email} is no longer an admin.` : `✅ ${email} is now an admin. Log in and open /admin.`);
await mongoose.disconnect();
