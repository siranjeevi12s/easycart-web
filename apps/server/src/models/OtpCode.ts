import mongoose, { Schema, Document } from 'mongoose';

/** OTP purpose — restaurant-only flows. */
export type OtpPurpose = 'restaurant_register' | 'restaurant_login';

export interface IOtpCode extends Document {
  email: string;
  purpose: OtpPurpose;
  codeHash: string;
  expiresAt: Date;
  attempts: number;
  consumed: boolean;
  createdAt: Date;
}

const OtpCodeSchema = new Schema<IOtpCode>(
  {
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    purpose: { type: String, enum: ['restaurant_register', 'restaurant_login'], required: true, index: true },
    codeHash: { type: String, required: true },
    expiresAt: { type: Date, required: true, index: true },
    attempts: { type: Number, default: 0 },
    consumed: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Auto-delete expired OTP docs (Mongo TTL). No cron needed.
OtpCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
// One active OTP per email+purpose — enforced in service via deleteMany.
OtpCodeSchema.index({ email: 1, purpose: 1 });

export const OtpCode = mongoose.model<IOtpCode>('OtpCode', OtpCodeSchema);
