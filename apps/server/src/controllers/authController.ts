import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import { validationResult } from 'express-validator';
import { User } from '../models/User';
import { OtpCode } from '../models/OtpCode';
import { signToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { issueOtp, verifyOtp, assertResendAllowed } from '../services/otpService';
import { sendOtpEmail, smtpStatus } from '../services/emailService';

export const register = async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  let { name, email, phone, avatarUrl, password, role } = req.body;
  if (role === 'admin') return res.status(403).json({ message: 'Admin registration not allowed' });
  if (!['customer', 'restaurant'].includes(role)) role = 'customer';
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
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user || user.isDeleted) return res.status(401).json({ message: 'Invalid credentials' });
  if (user.isSuspended) return res.status(403).json({ message: 'Account suspended — contact support' });
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return res.status(401).json({ message: 'Invalid credentials' });

  // Restaurant accounts: password is step 1 — OTP via SMTP is step 2.
  // No tokens are issued here; client must call /restaurant/login-verify.
  // Customer/admin keep the legacy single-step login (unchanged).
  if (user.role === 'restaurant') {
    try {
      await assertResendAllowed(user.email, 'restaurant_login');
    } catch (e: any) {
      if (e.status === 429) return res.status(429).json({ message: e.message, retryAfterSec: e.retryAfterSec, otpRequired: true, email: user.email });
    }
    const { otp, expiresAt } = await issueOtp(user.email, 'restaurant_login');
    const { delivered } = await sendOtpEmail(user.email, otp, 'restaurant_login');
    const s = smtpStatus();
    return res.json({
      otpRequired: true,
      email: user.email,
      message: delivered ? 'Verification code sent to your email' : 'SMTP not configured — code logged on server (dev mode)',
      expiresAt,
      // Only leak SMTP state (never the OTP) so the UI can hint correctly.
      emailDelivered: delivered,
      smtpConfigured: s.configured,
      ...(process.env.NODE_ENV !== 'production' && !delivered ? { _devOtp: otp } : {}),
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
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  const { email, otp } = req.body;
  const user = await User.findOne({ email: email.toLowerCase().trim() });
  if (!user || user.isDeleted) return res.status(401).json({ message: 'Invalid credentials' });
  if (user.role !== 'restaurant') return res.status(400).json({ message: 'OTP login is for restaurant accounts only' });
  if (user.isSuspended) return res.status(403).json({ message: 'Account suspended — contact support' });
  try {
    await verifyOtp(user.email, 'restaurant_login', otp);
  } catch (e: any) {
    return res.status(e.status || 400).json({ message: e.message });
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
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  const { name, email, phone } = req.body;
  const normalized = email.toLowerCase().trim();
  const exists = await User.findOne({ email: normalized });
  if (exists) return res.status(409).json({ message: 'Email already registered — try login instead' });
  try {
    await assertResendAllowed(normalized, 'restaurant_register');
  } catch (e: any) {
    return res.status(429).json({ message: e.message, retryAfterSec: e.retryAfterSec });
  }
  const { otp, expiresAt } = await issueOtp(normalized, 'restaurant_register');
  let delivered: boolean;
  try {
    ({ delivered } = await sendOtpEmail(normalized, otp, 'restaurant_register'));
  } catch (e) {
    await OtpCode.deleteMany({ email: normalized, purpose: 'restaurant_register' });
    throw e;
  }
  const s = smtpStatus();
  res.json({
    message: delivered ? `Verification code sent to ${normalized}` : 'SMTP not configured — code logged on server (dev mode)',
    email: normalized,
    expiresAt,
    emailDelivered: delivered,
    smtpConfigured: s.configured,
    ...(process.env.NODE_ENV !== 'production' && !delivered ? { _devOtp: otp } : {}),
  });
};

/** Step 2 of restaurant registration: verify OTP → create account + tokens. */
export const verifyRestaurantRegister = async (req: Request, res: Response) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ errors: errors.array() });
  let { name, email, phone, password } = req.body;
  const { otp } = req.body;
  const normalized = email.toLowerCase().trim();
  const exists = await User.findOne({ email: normalized });
  if (exists) return res.status(409).json({ message: 'Email already registered — try login instead' });
  try {
    await verifyOtp(normalized, 'restaurant_register', otp);
  } catch (e: any) {
    return res.status(e.status || 400).json({ message: e.message });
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
  if (!email || !['restaurant_register', 'restaurant_login'].includes(purpose)) {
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
  const { otp, expiresAt } = await issueOtp(normalized, purpose);
  let delivered: boolean;
  try {
    ({ delivered } = await sendOtpEmail(normalized, otp, purpose));
  } catch (e) {
    await OtpCode.deleteMany({ email: normalized, purpose });
    throw e;
  }
  const s = smtpStatus();
  res.json({
    message: delivered ? 'New code sent' : 'SMTP not configured — code logged on server (dev mode)',
    expiresAt, emailDelivered: delivered, smtpConfigured: s.configured,
    ...(process.env.NODE_ENV !== 'production' && !delivered ? { _devOtp: otp } : {}),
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
  if (!currentPassword || !newPassword) return res.status(400).json({ message: 'Current and new password required' });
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
  if (!refreshToken) return res.status(401).json({ message: 'Refresh token required' });
  try {
    const payload = verifyRefreshToken(refreshToken);
    const user = await User.findById(payload.id);
    if (!user || user.isDeleted || user.refreshToken !== refreshToken) return res.status(401).json({ message: 'Invalid refresh token' });
    const token = signToken({ id: user._id.toString(), role: user.role });
    const newRefreshToken = signRefreshToken({ id: user._id.toString(), role: user.role });
    user.refreshToken = newRefreshToken;
    await user.save();
    res.json({ token, refreshToken: newRefreshToken });
  } catch {
    res.status(401).json({ message: 'Invalid refresh token' });
  }
};