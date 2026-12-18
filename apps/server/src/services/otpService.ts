import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { OtpCode, OtpPurpose } from '../models/OtpCode';

export const OTP_LENGTH = 6;
export const OTP_EXPIRES_MINUTES = Number(process.env.OTP_EXPIRES_MINUTES || '10');
export const OTP_MAX_ATTEMPTS = Number(process.env.OTP_MAX_ATTEMPTS || '5');
export const OTP_RESEND_COOLDOWN_SEC = Number(process.env.OTP_RESEND_COOLDOWN_SEC || '60');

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
  const record = await OtpCode.findOne({ email: normalized, purpose, consumed: false }).sort({ createdAt: -1 });
  if (!record) {
    const err: any = new Error('No active code — request a new one');
    err.status = 400;
    throw err;
  }
  if (record.expiresAt.getTime() < Date.now()) {
    await OtpCode.deleteMany({ email: normalized, purpose });
    const err: any = new Error('Code expired — request a new one');
    err.status = 400;
    throw err;
  }
  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    await OtpCode.deleteMany({ email: normalized, purpose });
    const err: any = new Error('Too many wrong attempts — request a new code');
    err.status = 429;
    throw err;
  }
  const ok = await bcrypt.compare(code.trim(), record.codeHash);
  if (!ok) {
    record.attempts += 1;
    await record.save();
    const err: any = new Error(`Invalid code (${OTP_MAX_ATTEMPTS - record.attempts} attempts left)`);
    err.status = 400;
    throw err;
  }
  record.consumed = true;
  await record.save();
  // Single-use: wipe siblings so a leaked older code can't be replayed
  await OtpCode.deleteMany({ email: normalized, purpose, _id: { $ne: record._id } });
}
