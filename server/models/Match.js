import mongoose from 'mongoose';

// users is always stored sorted, so a pair can only match once.
const matchSchema = new mongoose.Schema(
  {
    users: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], required: true },
    pairKey: { type: String, required: true, unique: true },
    lastMessage: { body: String, sender: mongoose.Schema.Types.ObjectId, at: Date },
  },
  { timestamps: true }
);

matchSchema.index({ users: 1, updatedAt: -1 });

matchSchema.statics.pairKeyFor = (a, b) => [String(a), String(b)].sort().join('_');

// The match, only if userId is one of its two people.
matchSchema.statics.findForUser = function (matchId, userId) {
  if (!mongoose.isValidObjectId(matchId)) return null;
  return this.findOne({ _id: matchId, users: userId });
};

matchSchema.methods.otherUser = function (userId) {
  return this.users.find((u) => String(u) !== String(userId));
};

export const Match = mongoose.model('Match', matchSchema);
