import { acceptingOrders, merchantId } from './services/liveCheckout';
import { randomBytes } from 'crypto';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env';
import { isAllowedOrigin } from './config/origins';

import authRoutes from './routes/auth';
import restaurantRoutes from './routes/restaurants';
import menuRoutes from './routes/menu';
import orderRoutes from './routes/orders';
import paymentRoutes from './routes/payments';
import promoRoutes from './routes/promos';
import adminRoutes from './routes/admin';
import { notFound, errorHandler } from './middleware/error';

const app = express();

app.set('trust proxy', env.TRUST_PROXY_HOPS);
app.set('query parser', 'simple');
app.use((_req, res, next) => {
  res.locals.nonce = randomBytes(18).toString('base64');
  res.setHeader('Cache-Control', 'no-store');
  next();
});
app.use(helmet({
  crossOriginResourcePolicy: false,
  // Our hosted checkout pages run inline scripts + load the Razorpay SDK
  // and bank/3DS frames. Helmet's default script-src 'self' would
  // silently kill them (dead Pay button, no error on screen).
  contentSecurityPolicy: {
    directives: {
      ...helmet.contentSecurityPolicy.getDefaultDirectives(),
      'script-src': ["'self'", (_req, res) => "'nonce-" + (res as express.Response).locals.nonce + "'", 'https://checkout.razorpay.com'],
      'connect-src': ["'self'", 'https://checkout.razorpay.com', 'https://api.razorpay.com'],
      'frame-src': ["'self'", 'https://checkout.razorpay.com', 'https://api.razorpay.com'],
      'form-action': ["'self'", 'https://checkout.razorpay.com'],
      'img-src': ["'self'", 'data:', 'https:'],
    },
  },
}));
app.use(cors({
  origin: (origin, cb) => cb(null, isAllowedOrigin(origin)),
  credentials: false,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Authorization', 'Content-Type'],
}));
const limiter = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW,
  max: env.RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests, please try again later' },
});
app.use(limiter);

// Credential endpoints get their own tight bucket. Only FAILURES count —
// legitimate users log in once and never trip it; password spraying (all 401/400)
// burns through 30 attempts per 15min per IP and gets cut off.
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { message: 'Too many auth attempts, please try again in 15 minutes' },
});
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);
app.use('/api/auth/restaurant/register-otp', authLimiter);
app.use('/api/auth/restaurant/register-verify', authLimiter);
app.use('/api/auth/restaurant/login-verify', authLimiter);
app.use('/api/auth/restaurant/otp-resend', authLimiter);

app.use('/api/auth/change-password', authLimiter);
app.use('/api/auth/refresh-token', authLimiter);

// Limit traffic before reading bodies. Only image-capable routes need large JSON.
app.use('/api/payments/webhook', express.raw({ type: 'application/json', limit: '1mb', inflate: false }));
const imageBody = express.json({ limit: '10mb', inflate: false });
app.post(['/api/restaurants', '/api/restaurants/:id/menu'], imageBody);
app.put(['/api/restaurants/:id', '/api/menu/:id', '/api/auth/me'], imageBody);
app.use(express.json({ limit: '128kb', inflate: false }));
app.use(express.urlencoded({ extended: false, limit: '32kb', parameterLimit: 50, inflate: false }));

app.get('/health', (_req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

app.get('/api/checkout', async (_req, res, next) => {
  try { res.json({ restaurantId: await acceptingOrders() ? merchantId : null }); }
  catch (err) { next(err); }
});
const requireLive: express.RequestHandler = async (_req, res, next) => {
  try {
    if (await acceptingOrders()) return next();
    res.status(403).json({ code: 'CHECKOUT_PAUSED', message: 'Checkout is unavailable.' });
  } catch (err) { next(err); }
};
app.post(['/api/orders', '/api/payments/create'], requireLive);
app.get('/api/payments/checkout/:rzpOrderId', requireLive);

app.use('/api/auth', authRoutes);
app.use('/api/restaurants', restaurantRoutes);
app.use('/api', menuRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/promos', promoRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
