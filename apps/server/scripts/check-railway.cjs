// Run with the service environment injected. Never print variable values.
const required = [
  'JWT_SECRET', 'JWT_REFRESH_SECRET', 'MONGODB_URI', 'RAZORPAY_KEY_ID',
  'RAZORPAY_KEY_SECRET', 'RAZORPAY_WEBHOOK_SECRET', 'CORS_ORIGIN', 'CLIENT_URL',
  'GMAIL_CLIENT_ID', 'GMAIL_CLIENT_SECRET', 'GMAIL_REFRESH_TOKEN', 'GMAIL_SENDER_EMAIL',
];
const problems = required.filter(key => !process.env[key]?.trim());
if (process.env.NODE_ENV !== 'production') problems.push('NODE_ENV (expected production)');
if (process.env.EMAIL_PROVIDER !== 'gmail_api') problems.push('EMAIL_PROVIDER (expected gmail_api)');
if (problems.length) {
  console.error('Missing or incorrect Railway settings:', problems.join(', '));
  process.exitCode = 1;
} else {
  // Apply the same credential and secret checks used at server startup.
  require('../dist/config/env');
  console.log('Railway settings present. External services still need live checks.');
}
