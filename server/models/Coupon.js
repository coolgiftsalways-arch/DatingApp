import mongoose from 'mongoose';

// Discount codes, e.g. LAUNCH50 = 50% off. Create them with: npm run coupon -- LAUNCH50 50
const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 30 },
    percentOff: { type: Number, required: true, min: 1, max: 100 },
    products: { type: [String], default: [] }, // empty = works on everything
    maxUses: { type: Number, default: 0 }, // 0 = unlimited
    uses: { type: Number, default: 0 },
    expiresAt: Date,
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Coupon = mongoose.model('Coupon', couponSchema);
