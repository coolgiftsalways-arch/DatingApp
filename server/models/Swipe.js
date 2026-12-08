import mongoose from 'mongoose';

const swipeSchema = new mongoose.Schema(
  {
    swiper: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    target: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    liked: { type: Boolean, required: true },
    // A message sent with the like ("message before matching"). Delivered when they match.
    note: { type: String, trim: true, maxlength: 300 },
    superLike: { type: Boolean, default: false },
  },
  { timestamps: true }
);

swipeSchema.index({ swiper: 1, target: 1 }, { unique: true });
swipeSchema.index({ target: 1, swiper: 1 });

export const Swipe = mongoose.model('Swipe', swipeSchema);
