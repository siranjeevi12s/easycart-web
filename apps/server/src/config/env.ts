import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config();

export const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  TRUST_PROXY_HOPS: Number(process.env.TRUST_PROXY_HOPS || '0'),
  PORT: parseInt(process.env.PORT || '5000', 10),
  MONGODB_URI: process.env.MONGODB_URI || 'mongodb://localhost:27017/easycart',
  JWT_SECRET: process.env.JWT_SECRET || 'dev-jwt-secret-change-me-32-chars-min',
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'dev-jwt-refresh-secret-change-me-32-chars',
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || 'rzp_test_dummy',
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || 'dummy_secret',
  RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  RAZORPAY_ROUTE_ENABLED: (process.env.RAZORPAY_ROUTE_ENABLED || 'false') === 'true',
  PLATFORM_FEE_PERCENT: Number(process.env.PLATFORM_FEE_PERCENT || '0'),
  APP_DEEP_SCHEME: process.env.APP_DEEP_SCHEME || 'easycart',
  RATE_LIMIT_WINDOW: parseInt(process.env.RATE_LIMIT_WINDOW || '900000', 10),
  RATE_LIMIT_MAX: parseInt(process.env.RATE_LIMIT_MAX || '300', 10),
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:5173',
  CORS_ORIGIN: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(','),
  EMAIL_PROVIDER: (process.env.EMAIL_PROVIDER || 'smtp').trim().toLowerCase(),
  GMAIL_CLIENT_ID: process.env.GMAIL_CLIENT_ID?.trim() || '',
  GMAIL_CLIENT_SECRET: process.env.GMAIL_CLIENT_SECRET?.trim() || '',
  GMAIL_REFRESH_TOKEN: process.env.GMAIL_REFRESH_TOKEN?.trim() || '',
  GMAIL_SENDER_EMAIL: process.env.GMAIL_SENDER_EMAIL?.trim() || '',
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: parseInt(process.env.SMTP_PORT || '587', 10),
  SMTP_SECURE: (process.env.SMTP_SECURE || 'false') === 'true',
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  SMTP_FROM: process.env.SMTP_FROM || process.env.SMTP_USER || 'no-reply@easycart.local',
  OTP_EXPIRES_MINUTES: parseInt(process.env.OTP_EXPIRES_MINUTES || '10', 10),
  OTP_MAX_ATTEMPTS: parseInt(process.env.OTP_MAX_ATTEMPTS || '5', 10),
  OTP_RESEND_COOLDOWN_SEC: parseInt(process.env.OTP_RESEND_COOLDOWN_SEC || '60', 10),
};

// Production fail-fast: booting with dev-default secrets means anyone holding
// this repo can forge tokens or payment webhooks. Crash loudly instead of running insecure.
if (!['gmail_api', 'smtp'].includes(env.EMAIL_PROVIDER)) {
  throw new Error('[env] EMAIL_PROVIDER must be gmail_api or smtp');
}
if (env.EMAIL_PROVIDER === 'gmail_api') {
  for (const name of ['GMAIL_CLIENT_ID', 'GMAIL_CLIENT_SECRET', 'GMAIL_REFRESH_TOKEN', 'GMAIL_SENDER_EMAIL'] as const) {
    if (!env[name]) throw new Error(`[env] Missing ${name} for gmail_api`);
  }
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(env.GMAIL_SENDER_EMAIL)) {
    throw new Error('[env] Invalid GMAIL_SENDER_EMAIL');
  }
}
if (!Number.isInteger(env.TRUST_PROXY_HOPS) || env.TRUST_PROXY_HOPS < 0 || env.TRUST_PROXY_HOPS > 10) {
  throw new Error('[env] Invalid TRUST_PROXY_HOPS');
}
if (![env.RATE_LIMIT_MAX, env.RATE_LIMIT_WINDOW].every(n => Number.isSafeInteger(n) && n > 0)) {
  throw new Error('[env] Rate limits must be positive integers');
}
if (!['development', 'test', 'production'].includes(env.NODE_ENV) ||
    ((process.env.WEBSITE_SITE_NAME || process.env.RENDER_SERVICE_ID) && env.NODE_ENV !== 'production')) {
  throw new Error('[env] Azure and Render hosting require NODE_ENV=production');
}
if (env.NODE_ENV === 'production') {
  if (env.JWT_SECRET.trim().length < 32 || env.JWT_REFRESH_SECRET.trim().length < 32) {
    throw new Error('[env] Both JWT secrets must have at least 32 characters');
  }
  for (const origin of env.CORS_ORIGIN) {
    const url = new URL(origin.trim());
    if (url.protocol !== 'https:' || url.origin !== origin.trim() || url.hostname.includes('*')) {
      throw new Error('[env] CORS_ORIGIN requires exact HTTPS origins in production');
    }
  }
  const required: Array<[string, string]> = [
    ['JWT_SECRET', env.JWT_SECRET],
    ['JWT_REFRESH_SECRET', env.JWT_REFRESH_SECRET],
    ['MONGODB_URI', env.MONGODB_URI],
    ['RAZORPAY_KEY_ID', env.RAZORPAY_KEY_ID],
    ['RAZORPAY_KEY_SECRET', env.RAZORPAY_KEY_SECRET],
    ['RAZORPAY_WEBHOOK_SECRET', env.RAZORPAY_WEBHOOK_SECRET],
  ];
  for (const [name, value] of required) {
    if (!value || /dev-|dummy|change-me|changeme|placeholder|localhost/.test(value)) {
      throw new Error(`[env] ${name} must be set to a real value in production (refusing to boot with dev default)`);
    }
  }
  if (env.JWT_SECRET === env.JWT_REFRESH_SECRET) {
    throw new Error('[env] JWT_SECRET and JWT_REFRESH_SECRET must differ in production');
  }
  // Real Razorpay key ids always look like rzp_test_xxx / rzp_live_xxx — dummy
  // values would silently enable mock payment mode (accept-anything signatures).
  if (!/^rzp_(test|live)_/.test(env.RAZORPAY_KEY_ID)) {
    throw new Error('[env] RAZORPAY_KEY_ID must be a real rzp_test_/rzp_live_ key in production (mock mode forbidden)');
  }
  if (env.RAZORPAY_KEY_SECRET.length < 8) {
    throw new Error('[env] RAZORPAY_KEY_SECRET looks too short for production');
  }
  // Webhook secret signs every payment.captured callback. Without it the
  // webhook handler cannot authenticate Razorpay and must refuse to run.
  if (env.RAZORPAY_WEBHOOK_SECRET.trim().length < 16) {
    throw new Error('[env] RAZORPAY_WEBHOOK_SECRET must be set (min 16 chars) in production — unverified webhooks are rejected');
  }
}
