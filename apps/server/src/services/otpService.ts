import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { OtpCode, OtpPurpose } from '../models/OtpCode';

export const OTP_LENGTH = 6;
export const OTP_EXPIRES_MINUTES = Number(process.env.OTP_EXPIRES_MINUTES || '10');
export const OTP_MAX_ATTEMPTS = Number(process.env.OTP_MAX_ATTEMPTS || '5');
export const OTP_RESEND_COOLDOWN_SEC = Number(process.env.OTP_RESEND_COOLDOWN_SEC || '60');

if (![OTP_EXPIRES_MINUTES, OTP_MAX_ATTEMPTS, OTP_RESEND_COOLDOWN_SEC].every(n => Number.isSafeInteger(n) && n > 0)) {
  throw new Error('Invalid OTP configuration');
}

function randomOtp(): string {
  // 6-digit, crypto-secure, no leading-zero issue
  return String(crypto.randomInt(100000, 1000000));
}

/** Issue a fresh OTP for email+purpose. Invalidates any previous active OTP. */
export async function issueOtp(email: string, purpose: OtpPurpose): Promise<{ otp: string; expiresAt: Date; recordId: string }> {
  const normalized = email.toLowerCase().trim();
  await OtpCode.deleteMany({ email: normalized, purpose });
  const otp = randomOtp();
  const codeHash = await bcrypt.hash(otp, 10);
  const expiresAt = new Date(Date.now() + OTP_EXPIRES_MINUTES * 60 * 1000);
  const record = await OtpCode.create({ email: normalized, purpose, codeHash, expiresAt, attempts: 0, consumed: false });
  return { otp, expiresAt, recordId: record._id.toString() };
}

/** Enforce resend cooldown — throws with retryAfterSec when too soon. */
export async function assertResendAllowed(email: string, purpose: OtpPurpose): Promise<void> {
  const normalized = email.toLowerCase().trim();
  const latest = await OtpCode.findOne({ email: normalized, purpose }).sort({ createdAt: -1 });
  if (!latest) return;
  const ageSec = (Date.now() - latest.createdAt.getTime()) / 1000;
  if (ageSec < OTP_RESEND_COOLDOWN_SEC) {
    const err: any = new Error(`Please wait ${Math.ceil(OTP_RESEND_COOLDOWN_SEC - ageSec)}s before requesting a new code`);
    err.status = 429;
    err.retryAfterSec = Math.ceil(OTP_RESEND_COOLDOWN_SEC - ageSec);
    throw err;
  }
}

export async function verifyOtp(email: string, purpose: OtpPurpose, code: string): Promise<void> {
  const normalized = email.toLowerCase().trim();
  // Reserve an attempt before comparing so concurrent submissions share one budget.
  const record = await OtpCode.findOneAndUpdate(
    { email: normalized, purpose, consumed: false, expiresAt: { $gt: new Date() }, attempts: { $lt: OTP_MAX_ATTEMPTS } },
    { $inc: { attempts: 1 } },
    { sort: { createdAt: -1 }, new: true },
  );
  const inactive = () => Object.assign(new Error('Code unavailable or expired — request a new code'), { status: 400 });
  if (!record) throw inactive();
  if (!(await bcrypt.compare(code.trim(), record.codeHash))) {
    const remaining = OTP_MAX_ATTEMPTS - record.attempts;
    if (!remaining) throw Object.assign(new Error('Request a new code'), { status: 429 });
    throw Object.assign(new Error('Invalid code (' + remaining + ' attempts left)'), { status: 400 });
  }
  const result = await OtpCode.updateOne(
    { _id: record._id, consumed: false, expiresAt: { $gt: new Date() } },
    { $set: { consumed: true } },
  );
  if (result.modifiedCount !== 1) throw inactive();
}
