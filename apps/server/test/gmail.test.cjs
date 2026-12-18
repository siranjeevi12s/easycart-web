// Run after building the backend. No Google account or database is used.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
Object.assign(process.env, {
  NODE_ENV: 'test', EMAIL_PROVIDER: 'gmail_api', GMAIL_CLIENT_ID: 'test-id',
  GMAIL_CLIENT_SECRET: 'test-secret', GMAIL_REFRESH_TOKEN: 'test-refresh',
  GMAIL_SENDER_EMAIL: 'sender@example.com', OTP_EXPIRES_MINUTES: '10',
});
const { sendOtpEmail } = require('../dist/services/emailService');
const recipient = 'owner@example.com';
const send = (purpose = 'restaurant_login') => sendOtpEmail(recipient, '123456', purpose);

test('sends MIME via HTTPS, shares refresh, retries only a 401 and sanitizes errors', async t => {
  let tokens = 0, calls = 0;
  const requests = [];
  const statuses = [200, 200, 401, 200, 403, 401, 401];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.method, 'POST');
    if (url === 'https://oauth2.googleapis.com/token') {
      const form = new URLSearchParams(options.body);
      assert.equal(form.get('grant_type'), 'refresh_token');
      assert.equal(form.get('refresh_token'), 'test-refresh');
      assert.equal(form.get('client_secret'), 'test-secret');
      assert.equal(form.get('client_id'), 'test-id');
      return Response.json({ access_token: 'access' + (++tokens), expires_in: 3600 });
    }
    assert.equal(url, 'https://gmail.googleapis.com/gmail/v1/users/me/messages/send');
    assert.equal(options.headers.Authorization, 'Bearer access' + tokens);
    const { raw } = JSON.parse(options.body);
    assert.match(raw, /^[a-zA-Z0-9_-]+$/);
    requests.push(Buffer.from(raw, 'base64url').toString().replace(/=\r?\n/g, ''));
    return Response.json({ id: 'message', error: 'private details' }, { status: statuses[calls++] });
  });
  const results = await Promise.all([send(), send('restaurant_register')]);
  assert.ok(results.every(r => r.delivered));
  assert.equal(tokens, 1);
  for (const mime of requests) {
    assert.match(mime, /From: EasyCart <sender@example.com>/);
    assert.match(mime, /To: owner@example.com/);
    assert.match(mime, /123456/);
    assert.match(mime, /10 minutes/);
    assert.match(mime, /multipart\/alternative/);
  }
  assert.ok(requests.some(m => m.includes('Verify your restaurant account')));
  assert.ok(requests.some(m => m.includes('Your restaurant login code')));
  await send();
  assert.equal(tokens, 2);
  assert.equal(calls, 4);
  const failure = { status: 503, message: 'OTP email delivery failed' };
  await assert.rejects(send(), failure);
  assert.equal(calls, 5);
  await assert.rejects(send(), failure);
  assert.equal(calls, 7);
});

test('incomplete Gmail setup fails at startup', () => {
  const result = spawnSync(process.execPath, ['-e', "require('./dist/config/env')"], {
    cwd: require('node:path').resolve(__dirname, '..'),
    env: { ...process.env, GMAIL_REFRESH_TOKEN: '' }, encoding: 'utf8',
  });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Missing GMAIL_REFRESH_TOKEN/);
});
