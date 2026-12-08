import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    match: { type: mongoose.Schema.Types.ObjectId, ref: 'Match', required: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    body: { type: String, required: true, trim: true, maxlength: 1000 },
  },
  { timestamps: true }
);

messageSchema.index({ match: 1, createdAt: -1 });

messageSchema.methods.toClient = function () {
  return { id: this.id, matchId: String(this.match), senderId: String(this.sender), body: this.body, createdAt: this.createdAt };
};

export const Message = mongoose.model('Message', messageSchema);
