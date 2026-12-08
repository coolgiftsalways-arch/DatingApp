import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    provider: { type: String, enum: ['razorpay', 'demo'], required: true },
    orderId: { type: String, required: true, unique: true },
    paymentId: String,
    amountPaise: { type: Number, required: true },
    status: { type: String, enum: ['created', 'paid'], default: 'created' },
  },
  { timestamps: true }
);

export const Payment = mongoose.model('Payment', paymentSchema);
