import { Schema, model } from 'mongoose';

const schema = new Schema({
  _id: { type: String, required: true },
  hits: { type: Number, required: true },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
});

export const RateLimit = model('RateLimit', schema);
