# EasyCart — Restaurant Pre-Order & Quick Pickup Platform

> **Order before you arrive. Pick up without waiting.**

Traditional takeaway: Arrive → Order → Wait → Pickup  
**EasyCart:** Order remotely → Pay → Restaurant prepares → READY notification → Arrive → Instant Pickup

No delivery. No waiting.

---

## Architecture

```
Customer App (React Native + Expo) ──HTTPS/REST──┐
                                                 ▼
                                          Node.js API (Express + TS + Socket.IO) ──► MongoDB Atlas
                                                 ▲                                              │
Restaurant Portal (React + Vite) ──REST/Socket───┘                                              │
                                                 ◄── Socket.IO realtime ───────────────────────┘
```

## Monorepo

```
EasyCart/
├── apps/
│   ├── server/       # Node + Express + TS + Socket.IO
│   ├── restaurant/   # React + Vite + MUI + Tailwind
│   └── customer/     # React Native + Expo + TS
├── packages/
│   ├── shared-types/
│   └── shared-utils/
├── .env.example
└── package.json
```

## Railway deployment

The four clients use [EasyCart on Railway](https://easycart-web-production.up.railway.app). This includes local development builds. Use test accounts and avoid real payments during checks. The separate scripts in `scripts/` still target local test servers by default.

1. Deploy the backend from `main` with service root `apps/server` and config file `/railway.json` at the repository root. Run `npm run build` and `npm start` within the service root. Include development dependencies during compilation. The readiness endpoint is `/health`.
2. Preserve existing service secrets. Check [the template](apps/server/.env.example) and [Gmail instructions](docs/gmail-railway.md). JWT_REFRESH_SECRET must be independent of JWT_SECRET. Set CORS_ORIGIN to the comma-separated web origins, including scheme and no trailing slash. Set CLIENT_URL to the restaurant portal. With the service variables injected, run `node scripts/check-railway.cjs` inside apps/server after building. The check only reports variable names.
3. Verify [health](https://easycart-web-production.up.railway.app/health) returns HTTP 200. Confirm the payment provider webhook points to `https://easycart-web-production.up.railway.app/api/payments/webhook`. Verify login and email delivery before releasing clients.
4. Build the Netlify sites from the repository root with `npm run build --workspace=apps/admin` and `npm run build --workspace=apps/restaurant`. Publish their respective `dist` directories. Remove any stale hosted VITE_API_URL override. Both sites include Railway proxy rules.
5. Rebuild both Expo apps from their respective directories. Existing APKs retain their old settings. Use production signing credentials for distribution. Verify a restaurant receives a new order and the customer receives the ready event.

## Quick Start

### 1. Backend
```bash
cd apps/server
npm install
cp .env.example .env  # configure local development values before starting
npm run dev  # http://localhost:5000
```

### 2. Restaurant Portal
```bash
cd apps/restaurant
npm install
npm run dev  # http://localhost:5173
```

### 3. Customer App
```bash
cd apps/customer
npm install
npx expo start
```

## Core Workflow

```
Customer: Search → Add to Cart → Pay (Razorpay Test) → PAID → Wait → READY notification → Show QR → PICKED_UP
Restaurant: New Order → ACCEPT → PREPARING → READY → Verify QR → PICKED_UP
```

Order States: `PENDING_PAYMENT → PAID → ACCEPTED → PREPARING → READY → PICKED_UP` (+ `CANCELLED`)

## Test Scenario

See `scripts/test-workflow.js` or follow phase 10 in spec.

## Tech

- Backend: Express, Mongoose, JWT, bcrypt, Socket.IO, Razorpay (Test Mode isolated service), express-validator, helmet, cors
- Frontend: MUI v6 + Tailwind, React Router, Axios, Socket.IO-Client, QRCode
- Mobile: Expo, React Navigation, Axios, Socket.IO-Client, expo-barcode-scanner (QR)

## Environment

Copy `.env.example` → `.env` . Never commit `.env`.

## License

MIT
