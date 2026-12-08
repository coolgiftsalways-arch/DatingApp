import mongoose from 'mongoose';
import { config } from '../config.js';

export const GENDERS = ['man', 'woman', 'other'];
export const INTERESTS = ['men', 'women', 'everyone'];

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 200 },
    passwordHash: { type: String, required: true },
    name: { type: String, required: true, trim: true, maxlength: 50 },
    age: { type: Number, required: true, min: 18, max: 100 },
    gender: { type: String, enum: GENDERS, required: true },
    interestedIn: { type: String, enum: INTERESTS, required: true },
    city: { type: String, trim: true, maxlength: 60, default: '' },
    bio: { type: String, trim: true, maxlength: 500, default: '' },
    photo: { type: String, default: '' },
    isPaid: { type: Boolean, default: false }, // chat unlocked
    paidAt: Date,
    premiumUntil: Date,
    boostUntil: Date, // shown first in other people's decks until then
    boosts: { type: Number, default: 0 }, // unused boosts
    superLikes: { type: Number, default: 0 }, // bought Super Likes (used after the daily free ones)
    superLikeDay: { type: String, default: '' }, // YYYY-MM-DD of superLikesUsed
    superLikesUsed: { type: Number, default: 0 },
    isAdmin: { type: Boolean, default: false },
    banned: { type: Boolean, default: false }, // suspended by an admin: can't log in, hidden from everyone
  },
  { timestamps: true }
);

userSchema.index({ gender: 1, interestedIn: 1 });
userSchema.index({ boostUntil: 1 });

const today = () => new Date().toISOString().slice(0, 10);

userSchema.virtual('isPremium').get(function () {
  return Boolean(this.premiumUntil && this.premiumUntil > new Date());
});
// Admin if listed in ADMIN_EMAILS (server/.env) or given admin with npm run make-admin.
userSchema.methods.hasAdmin = function () {
  return Boolean(this.isAdmin || config.adminEmails.has(this.email));
};

userSchema.virtual('isBoosted').get(function () {
  return Boolean(this.boostUntil && this.boostUntil > new Date());
});

// Free Super Likes left today (Premium gets more), not counting bought ones.
userSchema.methods.freeSuperLikesLeft = function (perDay) {
  const allowance = this.isPremium ? perDay.premium : perDay.free;
  return Math.max(0, allowance - (this.superLikeDay === today() ? this.superLikesUsed : 0));
};

// Uses one Super Like: a free daily one first, then a bought one. Returns false if none left.
userSchema.methods.useSuperLike = async function (perDay) {
  if (this.freeSuperLikesLeft(perDay) > 0) {
    if (this.superLikeDay !== today()) { this.superLikeDay = today(); this.superLikesUsed = 0; }
    this.superLikesUsed += 1;
    await this.save();
    return true;
  }
  const r = await User.updateOne({ _id: this._id, superLikes: { $gt: 0 } }, { $inc: { superLikes: -1 } });
  if (!r.modifiedCount) return false;
  this.superLikes -= 1;
  return true;
};

// What other people may see about someone.
userSchema.methods.toPublic = function () {
  return { id: this.id, name: this.name, age: this.age, gender: this.gender, city: this.city, bio: this.bio, photo: this.photo };
};

// What a user sees about themselves.
userSchema.methods.toSelf = function () {
  const perDay = config.superLikesPerDay;
  return {
    ...this.toPublic(),
    email: this.email,
    interestedIn: this.interestedIn,
    isPaid: this.isPaid,
    isPremium: this.isPremium,
    premiumUntil: this.isPremium ? this.premiumUntil : null,
    boostUntil: this.isBoosted ? this.boostUntil : null,
    boosts: this.boosts,
    superLikesLeft: this.freeSuperLikesLeft(perDay) + this.superLikes,
    isAdmin: this.hasAdmin() || undefined,
  };
};

export const User = mongoose.model('User', userSchema);
