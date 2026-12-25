const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const secret = () => randomBytes(32).toString('hex');
Object.assign(process.env, {
  NODE_ENV: 'test', EMAIL_PROVIDER: 'smtp', JWT_SECRET: secret(), JWT_REFRESH_SECRET: secret(),
  RATE_LIMIT_MAX: '300', TRUST_PROXY_HOPS: '0', CORS_ORIGIN: 'https://simplecart.me',
  OTP_MAX_ATTEMPTS: '5', RAZORPAY_KEY_ID: 'rzp_test_fixture', RAZORPAY_KEY_SECRET: secret(),
  RAZORPAY_WEBHOOK_SECRET: secret(), MONGODB_URI: 'mongodb+srv://db.example.com/easycart',
});
const app = require('../dist/app').default;
const { renderCheckoutPage } = require('../dist/utils/checkoutPage');
const { signRefreshToken, verifyToken, signToken } = require('../dist/utils/jwt');
const { User } = require('../dist/models/User');
const { OtpCode } = require('../dist/models/OtpCode');
const { verifyOtp } = require('../dist/services/otpService');
let server, base;
before(async () => {
  server = app.listen(0, '127.0.0.1');
  await require('node:events').once(server, 'listening');
  base = 'http://127.0.0.1:' + server.address().port;
});
after(() => server.close());
const post = (path, body) => fetch(base + '/api/' + path, {
  method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body)
});
test('production startup validates configuration without DB access', () => {
  const check = overrides => spawnSync(process.execPath, ['-e', 'require("./dist/config/env")'], {
    cwd: require('node:path').resolve(__dirname, '..'),
    env: { ...process.env, NODE_ENV: 'production', ...overrides }
  }).status;
  assert.equal(check({}), 0);
  for (const bad of [{ JWT_SECRET: 'short' }, { CORS_ORIGIN: 'http://example.com' },
    { TRUST_PROXY_HOPS: 'true' }, { WEBSITE_SITE_NAME: 'site', NODE_ENV: 'development' }])
    assert.equal(check(bad), 1);
});
test('response headers, origin policy and checkout script use', async () => {
  const a = await fetch(base + '/health', { headers: { origin: 'https://simplecart.me' } });
  const b = await fetch(base + '/health', { headers: { origin: 'https://example.org' } });
  assert.equal(a.headers.get('cache-control'), 'no-store');
  assert.equal(a.headers.get('access-control-allow-origin'), 'https://simplecart.me');
  assert.equal(b.headers.get('access-control-allow-origin'), null);
  const csp = a.headers.get('content-security-policy');
  assert.notEqual(csp, b.headers.get('content-security-policy'));
  assert.doesNotMatch(csp, /script-src [^;]*'unsafe-inline'/);
  const nonce = csp.match(/'nonce-([^']+)'/)[1];
  const html = renderCheckoutPage({ nonce, restaurantName: 'A < B', amountPaise: 100, orderNumber: '1' });
  assert.ok(html.includes('nonce="' + nonce + '"'));
  assert.ok(html.includes('postMessage(JSON.stringify(params))'));
  assert.doesNotMatch(html, /A < B/);
});
test('registration, size limits and paused checkout', async () => {
  const form = { name: 'Test', email: 'test@example.org', password: 'example-only', role: 'restaurant' };
  assert.equal((await post('auth/register',form)).status, 403);
  const invalid = await post('auth/register', { ...form, password: 'short' });
  assert.equal(invalid.status, 400);
  assert.doesNotMatch(await invalid.text(), /short/);
  assert.equal((await post('auth/login', { name: 'x'.repeat(140000) })).status, 413);
  assert.equal((await post('orders', {})).status, 403);
});
test('token separation and conditional refresh rotation', async t => {
  const payload = { id: '123', role: 'customer' };
  const refreshToken = signRefreshToken(payload);
  assert.equal(verifyToken(signToken(payload)).id, payload.id);
  assert.throws(() => verifyToken(refreshToken));
  t.mock.method(User,'findById',async () => ({ _id:'123', role:'customer', refreshToken }));
  let used = false;
  t.mock.method(User,'updateOne',async filter => {
    assert.equal(filter.refreshToken, refreshToken);
    if (used) return { modifiedCount: 0 };
    used = true;
    return { modifiedCount: 1 };
  });
  const responses = await Promise.all([1,2].map(() => post('auth/refresh-token',{ refreshToken })));
  assert.deepEqual(responses.map(r => r.status).sort(),[200,401]);
});
test('only one OTP verification succeeds on concurrent consumption', async t => {
  const codeHash = await require('bcryptjs').hash('123456',4);
  t.mock.method(OtpCode,'findOneAndUpdate',async (filter,update) => {
    assert.equal(filter.attempts.$lt, 5);
    assert.equal(update.$inc.attempts,1);
    return { _id: '1', codeHash, attempts: 1 };
  });
  let consumed = false;
  t.mock.method(OtpCode,'updateOne',async filter => {
    assert.equal(filter.consumed,false);
    if (consumed) return { modifiedCount: 0 };
    consumed = true;
    return { modifiedCount: 1 };
  });
  const result = await Promise.allSettled([1,2].map(() => verifyOtp('owner@example.org','restaurant_login','123456')));
  assert.deepEqual(result.map(r=>r.status).sort(),['fulfilled','rejected']);
});

test('webhook requires signed original JSON bytes; no payment operations', async () => {
  const raw = '{ "event": "test.noop" }';
  const sig = require('node:crypto').createHmac('sha256',process.env.RAZORPAY_WEBHOOK_SECRET).update(raw).digest('hex');
  const send = signature => fetch(base + '/api/payments/webhook', {
    method:'POST', headers:{'content-type':'application/json','x-razorpay-signature':signature}, body:raw
  });
  assert.equal((await send('')).status,400);
  assert.equal((await send(sig)).status,200);
});
test('proxy trust defaults to direct connections', () => {
  assert.equal(app.get('trust proxy'),0);
  assert.equal(app.get('trust proxy fn')('127.0.0.1',0),false);
});

test('live checkout remains off and capture confirmation requires matching settled gateway data', () => {
  const { liveCheckoutEnabled, matchesCapture } = require('../dist/services/liveCheckout');
  assert.equal(liveCheckoutEnabled(), false);
  const captured = { id:'pay_fixture',order_id:'order_fixture',amount:2000,currency:'INR',status:'captured' };
  assert.equal(matchesCapture(captured,'order_fixture','pay_fixture',2000),true);
  for(const change of [{status:'authorized'},{amount:1},{currency:'USD'},{order_id:'another'},{id:'another'}])
    assert.equal(matchesCapture({...captured,...change},'order_fixture','pay_fixture',2000),false);
  assert.equal(matchesCapture(null,'order_fixture','pay_fixture',2000),false);
});
