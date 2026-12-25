import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { validationResult } from 'express-validator';
import { User } from '../models/User';
import { OtpCode } from '../models/OtpCode';
import { signToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { issueOtp, verifyOtp, assertResendAllowed } from '../services/otpService';
import { sendOtpEmail } from '../services/emailService';
import type { OtpPurpose } from '../models/OtpCode';

async function issueAndSend(email: string, purpose: OtpPurpose) {
  const { otp, expiresAt, recordId } = await issueOtp(email, purpose);
  try {
    const { delivered } = await sendOtpEmail(email, otp, purpose);
    return { otp, expiresAt, delivered };
  } catch (error) {
    await OtpCode.deleteOne({ _id: recordId });
    throw error;
  }
}

export const register = async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array().map(({ msg }) => ({ msg })) });
  let { name, email, phone, avatarUrl, password, role } = req.body;
  if (role === 'admin') return res.status(403).json({ message: 'Admin registration not allowed' });
  if (role === 'restaurant') return res.status(403).json({ message: 'Use restaurant registration with email verification' });
  role = 'customer';
  email = email.toLowerCase().trim();
  const exists = await User.findOne({ email });
  if (exists) return res.status(409).json({ message: 'Email already registered' });
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ name, email, phone, avatarUrl: avatarUrl || '', passwordHash, role, isVerified: true });
  const token = signToken({ id: user._id.toString(), role: user.role });
  const refreshToken = signRefreshToken({ id: user._id.toString(), role: user.role });
  user.refreshToken = refreshToken;
  await user.save();
  res.status(201).json({ token, refreshToken, user: { id: user._id, name: user.name, email: user.email, phone: user.phone, avatarUrl: user.avatarUrl, role: user.role, isVerified: user.isVerified } });
};

export const login = async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array().map(({ msg }) => ({ msg })) });
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user || user.isDeleted) return res.status(401).json({ message: 'Invalid credentials' });
  if (user.isSuspended) return res.status(403).json({ message: 'Account suspended — contact support' });
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ message: 'Invalid credentials' });

  // Restaurant accounts: password is step 1 — OTP via email is step 2.
  // No tokens are issued here; client must call /restaurant/login-verify.
  // Customer/admin keep the legacy single-step login (unchanged).
  if (user.role === 'restaurant') {
    try {
      await assertResendAllowed(user.email, 'restaurant_login');
    } catch (e: any) {
      if (e.status === 429) return res.status(429).json({ message: e.message, retryAfterSec: e.retryAfterSec, otpRequired: true, email: user.email });
    }
    const { otp, expiresAt, delivered } = await issueAndSend(user.email, 'restaurant_login');
    return res.json({
      otpRequired: true,
      email: user.email,
      message: delivered ? 'Verification code sent to your email' : 'Email delivery disabled in development.',
      expiresAt,
      emailDelivered: delivered,
      ...(process.env.NODE_ENV === 'development' && process.env.SHOW_DEV_OTP === 'true' && !delivered ? { _devOtp: otp } : {}),
    });
  }

  const token = signToken({ id: user._id.toString(), role: user.role });
  const refreshToken = signRefreshToken({ id: user._id.toString(), role: user.role });
  user.refreshToken = refreshToken;
  user.lastLoginAt = new Date();
  await user.save();
  res.json({ token, refreshToken, user: { id: user._id, name: user.name, email: user.email, phone: user.phone, avatarUrl: user.avatarUrl, role: user.role, isVerified: user.isVerified } });
};

/** Step 2 of restaurant login: verify OTP → issue tokens. */
export const verifyRestaurantLogin = async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array().map(({ msg }) => ({ msg })) });
  const { email, otp } = req.body;
  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user || user.isDeleted) return res.status(401).json({ message: 'Invalid credentials' });
  if (user.role !== 'restaurant') return res.status(400).json({ message: 'OTP login is for restaurant accounts only' });
  if (user.isSuspended) return res.status(403).json({ message: 'Account suspended — contact support' });
  try {
    await verifyOtp(user.email, 'restaurant_login', otp);
  } catch (e: any) {
    if (![400, 429].includes(e.status)) throw e;
    return res.status(e.status).json({ message: e.message });
  }
  const token = signToken({ id: user._id.toString(), role: user.role });
  const refreshToken = signRefreshToken({ id: user._id.toString(), role: user.role });
  user.refreshToken = refreshToken;
  user.lastLoginAt = new Date();
  user.isVerified = true;
  await user.save();
  res.json({ token, refreshToken, user: { id: user._id, name: user.name, email: user.email, phone: user.phone, avatarUrl: user.avatarUrl, role: user.role, isVerified: user.isVerified } });
};

/**
 * Step 1 of restaurant registration (verify-then-create):
 * validate details, ensure email is free, send OTP. Nothing is created yet.
 */
export const requestRestaurantRegisterOtp = async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array().map(({ msg }) => ({ msg })) });
  const { name, email, phone } = req.body;
  const normalized = email.toLowerCase().trim();
  const exists = await User.findOne({ email: normalized });
  if (exists) return res.status(409).json({ message: 'Email already registered — try login instead' });
  try {
    await assertResendAllowed(normalized, 'restaurant_register');
  } catch (e: any) {
    return res.status(429).json({ message: e.message, retryAfterSec: e.retryAfterSec });
  }
  const { otp, expiresAt, delivered } = await issueAndSend(normalized, 'restaurant_register');
  res.json({
    message: delivered ? `Verification code sent to ${normalized}` : 'Email delivery disabled in development.',
    email: normalized,
    expiresAt,
    emailDelivered: delivered,
    ...(process.env.NODE_ENV === 'development' && process.env.SHOW_DEV_OTP === 'true' && !delivered ? { _devOtp: otp } : {}),
  });
};

/** Step 2 of restaurant registration: verify OTP → create account + tokens. */
export const verifyRestaurantRegister = async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array().map(({ msg }) => ({ msg })) });
  let { name, email, phone, password } = req.body;
  const { otp } = req.body;
  const normalized = email.toLowerCase().trim();
  const exists = await User.findOne({ email: normalized });
  if (exists) return res.status(409).json({ message: 'Email already registered — try login instead' });
  try {
    await verifyOtp(normalized, 'restaurant_register', otp);
  } catch (e: any) {
    if (![400, 429].includes(e.status)) throw e;
    return res.status(e.status).json({ message: e.message });
  }
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({ name: name.trim(), email: normalized, phone: phone?.trim() || undefined, avatarUrl: '', passwordHash, role: 'restaurant', isVerified: true });
  const token = signToken({ id: user._id.toString(), role: user.role });
  const refreshToken = signRefreshToken({ id: user._id.toString(), role: user.role });
  user.refreshToken = refreshToken;
  await user.save();
  res.status(201).json({ token, refreshToken, user: { id: user._id, name: user.name, email: user.email, phone: user.phone, avatarUrl: user.avatarUrl, role: user.role, isVerified: user.isVerified } });
};

/** Resend OTP for either restaurant flow (cooldown-guarded). */
export const resendRestaurantOtp = async (req: Request, res: Response) => {
  const { email, purpose } = req.body;
  if (typeof email !== 'string' || !email || !['restaurant_register', 'restaurant_login'].includes(purpose)) {
    return res.status(400).json({ message: 'email + purpose (restaurant_register|restaurant_login) required' });
  }
  const normalized = email.toLowerCase().trim();
  if (purpose === 'restaurant_login') {
    const user = await User.findOne({ email: normalized });
    if (!user || user.role !== 'restaurant') return res.status(404).json({ message: 'Restaurant account not found' });
  } else {
    const exists = await User.findOne({ email: normalized });
    if (exists) return res.status(409).json({ message: 'Email already registered — try login instead' });
  }
  try {
    await assertResendAllowed(normalized, purpose);
  } catch (e: any) {
    return res.status(429).json({ message: e.message, retryAfterSec: e.retryAfterSec });
  }
  const { otp, expiresAt, delivered } = await issueAndSend(normalized, purpose);
  res.json({
    message: delivered ? 'New code sent' : 'Email delivery disabled in development.',
    expiresAt, emailDelivered: delivered,
    ...(process.env.NODE_ENV === 'development' && process.env.SHOW_DEV_OTP === 'true' && !delivered ? { _devOtp: otp } : {}),
  });
};

export const me = async (req: any, res: Response) => {
  // Never leak passwordHash OR refreshToken — the latter is single-use
  // rotation creds, only ever transmitted at issuance/refresh time.
  const user = await User.findById(req.user.id).select('-passwordHash -refreshToken');
  res.json(user);
};

export const updateMe = async (req: any, res: Response) => {
  const { name, phone, avatarUrl } = req.body;
  if (name !== undefined && (!name || name.trim().length < 2)) return res.status(400).json({ message: 'Name must be at least 2 characters' });
  if (phone !== undefined && phone && !/^\+?[0-9\s\-()]{7,20}$/.test(phone)) return res.status(400).json({ message: 'Invalid phone number' });
  const user = await User.findById(req.user.id);
  if (!user || user.isDeleted) return res.status(404).json({ message: 'User not found' });
  if (name !== undefined) user.name = name.trim();
  if (phone !== undefined) user.phone = phone.trim();
  if (avatarUrl !== undefined) user.avatarUrl = avatarUrl.trim();
  await user.save();
  const safe = await User.findById(user._id).select('-passwordHash -refreshToken');
  res.json(safe);
};

export const changePassword = async (req: any, res: Response) => {
  const { currentPassword, newPassword } = req.body;
  if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || !currentPassword || !newPassword) return res.status(400).json({ message: 'Current and new password required' });
  if (Buffer.byteLength(newPassword) > 72) return res.status(400).json({ message: 'Password exceeds 72 bytes' });
  if (newPassword.length < 6) return res.status(400).json({ message: 'New password must be at least 6 characters' });
  const user = await User.findById(req.user.id);
  if (!user || user.isDeleted) return res.status(404).json({ message: 'User not found' });
  const ok = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!ok) return res.status(400).json({ message: 'Current password incorrect' });
  user.passwordHash = await bcrypt.hash(newPassword, 10);
  // Password changed → all existing sessions die: rotate the refresh token so a
  // previously stolen one cannot be used to mint new access tokens.
  user.refreshToken = signRefreshToken({ id: user._id.toString(), role: user.role });
  await user.save();
  res.json({ message: 'Password updated — other sessions signed out', refreshToken: user.refreshToken });
};

export const refreshToken = async (req: Request, res: Response) => {
  const { refreshToken } = req.body;
  if (typeof refreshToken !== 'string' || !refreshToken) return res.status(401).json({ message: 'Refresh token required' });
  try {
    const payload = verifyRefreshToken(refreshToken);
    const user = await User.findById(payload.id);
    if (!user || user.isDeleted || user.isSuspended || user.refreshToken !== refreshToken) return res.status(401).json({ message: 'Invalid refresh token' });
    const token = signToken({ id: user._id.toString(), role: user.role });
    const newRefreshToken = signRefreshToken({ id: user._id.toString(), role: user.role });
    const rotated = await User.updateOne(
      { _id: user._id, role: user.role, isDeleted: { $ne: true }, isSuspended: { $ne: true }, refreshToken },
      { $set: { refreshToken: newRefreshToken } },
    );
    if (rotated.modifiedCount !== 1) return res.status(401).json({ message: 'Invalid refresh token' });
    res.json({ token, refreshToken: newRefreshToken });
  } catch {
    res.status(401).json({ message: 'Invalid refresh token' });
  }
};