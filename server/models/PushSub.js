import mongoose from 'mongoose';

// One row per browser/phone that turned notifications on.
const pushSubSchema = new mongoose.Schema(
  {
    endpoint: { type: String, required: true, unique: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    keys: { p256dh: { type: String, required: true }, auth: { type: String, required: true } },
  },
  { timestamps: true }
);

export const PushSub = mongoose.model('PushSub', pushSubSchema);
