# EasyCart server security rollout

Build from apps/server and use npm start to run dist/server.js. Exclude .env files, development scripts, seed data and old deployment archives. Existing ZIPs predate these changes.

## Before routing traffic to Azure

- Set NODE_ENV=production. Store secrets outside the repository and ZIP. Supply independent random JWT_SECRET and JWT_REFRESH_SECRET values of at least 32 characters each. Rotating either invalidates the corresponding existing tokens.
- Set CORS_ORIGIN to https://simplecart.me,https://www.simplecart.me,https://admin.simplecart.me,https://restaurent.simplecart.me with no trailing slashes. Only add verified frontend origins. CORS does not replace authentication.
- Use HTTPS only. Keep TRUST_PROXY_HOPS=0 until the actual path is verified. Behind a proxy this can group all users under the proxy IP for rate limits. Before cutover, verify forwarding headers are overwritten at the trusted boundary, check every ingress path has the same trusted hop count, configure that count and test client separation. Use a shared rate limit store or gateway when scaling beyond one process.
- Set MONGODB_URI for the intended easycart database with TLS and a database-specific user. Allow only verified outbound addresses. Verify the OTP collection has one expiresAt TTL index with expireAfterSeconds 0. Changing the schema does not migrate an existing index.
- Transfer Gmail settings securely. Keep SHOW_DEV_OTP=false. Test restaurant registration and sign-in using a controlled staging mailbox.
- Keep checkout paused. Production startup still requires the existing Razorpay settings, including a separate RAZORPAY_WEBHOOK_SECRET of at least 16 characters. Use test mode in staging. Verify signed event delivery before changing production callbacks.
- From the repository root run npm run build --workspace @easycart/server and node --test apps/server/test/*.test.cjs. Check /health and a database-backed read in staging. Confirm storefront and portal sign-in, OTP, refresh, image uploads and socket updates. Keep the old service available for rollback until these checks pass.

Local tests cover middleware and mocked database operations. They do not verify real Azure networking, Atlas indexes, payment processing or external delivery.
