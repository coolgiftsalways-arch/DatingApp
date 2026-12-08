import mongoose from 'mongoose';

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
    isPaid: { type: Boolean, default: false },
    paidAt: Date,
  },
  { timestamps: true }
);

userSchema.index({ gender: 1, interestedIn: 1 });

// What other people may see about someone.
userSchema.methods.toPublic = function () {
  return { id: this.id, name: this.name, age: this.age, gender: this.gender, city: this.city, bio: this.bio, photo: this.photo };
};

// What a user sees about themselves.
userSchema.methods.toSelf = function () {
  return { ...this.toPublic(), email: this.email, interestedIn: this.interestedIn, isPaid: this.isPaid };
};

export const User = mongoose.model('User', userSchema);
