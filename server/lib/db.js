import dns from 'node:dns';
import mongoose from 'mongoose';
import { config } from '../config.js';

// Atlas "mongodb+srv://" links need a DNS SRV lookup. On many Windows PCs (Jio and some
// routers) Node's lookup is refused (querySrv ECONNREFUSED), so ask public DNS instead.
// Override with DNS_SERVERS=1.1.1.1,8.8.8.8 in .env, or DNS_SERVERS=system to turn this off.
function fixSrvDns() {
  const setting = (process.env.DNS_SERVERS || '').trim();
  if (setting === 'system' || !config.mongoUri.startsWith('mongodb+srv://')) return;
  if (setting) dns.setServers(setting.split(',').map((s) => s.trim()).filter(Boolean));
  else if (process.platform === 'win32') dns.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4']);
}

const hide = (uri) => uri.replace(/\/\/[^@]*@/, '//***@');

function explain(err) {
  const msg = err?.message || String(err);
  if (/querySrv|ENOTFOUND|EAI_AGAIN/.test(msg)) {
    return 'DNS could not find your Atlas cluster. Check the cluster address, or set DNS_SERVERS=8.8.8.8,1.1.1.1 in server/.env.';
  }
  if (/bad auth|Authentication failed/i.test(msg)) {
    return 'Wrong database username or password in MONGODB_URI (use the Database Access user; no < > around the password).';
  }
  if (/whitelist|IP.*not allowed|Could not connect to any servers|ReplicaSetNoPrimary/i.test(msg)) {
    return 'Atlas is blocking your IP. In Atlas: Security > Network Access > Add IP Address > Allow Access from Anywhere.';
  }
  if (/ECONNREFUSED 127\.0\.0\.1|ECONNREFUSED ::1/.test(msg)) {
    return 'No MongoDB running on this PC. Start MongoDB, or put your Atlas link in MONGODB_URI.';
  }
  return 'Check MONGODB_URI in server/.env (see README).';
}

export async function connectDB() {
  fixSrvDns();
  try {
    await mongoose.connect(config.mongoUri, { serverSelectionTimeoutMS: 10000 });
  } catch (err) {
    console.error('\n❌ Could not connect to MongoDB at', hide(config.mongoUri));
    console.error('   Reason:', err.message);
    console.error('   Fix:   ', explain(err), '\n');
    process.exit(1);
  }
  console.log('🍃 MongoDB connected');
}
