import mongoose from 'mongoose';

// Small key/value store for things like generated push keys.
const settingSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  value: mongoose.Schema.Types.Mixed,
});

export const Setting = mongoose.model('Setting', settingSchema);
