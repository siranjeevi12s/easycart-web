# EasyCart restaurant OTP email on Railway Free

Only the EasyCart sender account authorizes Gmail. Restaurant owners receive ordinary email. Use a dedicated mailbox. Never put its credentials in Git, Expo, Vite, chat, screenshots or shared Playground links.

## Connect Google once

1. Create or select a project in [Google Cloud](https://console.cloud.google.com/). [Enable Gmail API](https://console.cloud.google.com/apis/library/gmail.googleapis.com) for that same project.
2. Open [Google Auth Platform](https://console.cloud.google.com/auth/overview). Choose **Get started** if prompted. Enter EasyCart, a support email and contact email. For personal Gmail choose **External**. While testing, add the sending Gmail address under **Audience → Test users**.
3. In **Data Access → Add or remove scopes**, add only `https://www.googleapis.com/auth/gmail.send` and save. Under **Clients → Create client**, choose **Web application**. Add this exact authorized redirect URI with no trailing slash.

   `https://developers.google.com/oauthplayground`

4. Create the client. Save its ID and secret privately. Copy the secret when it is displayed. For ongoing use switch **Audience** to **In production** before issuing the lasting refresh token and follow any Google verification requirements. [External testing tokens for Gmail expire after seven days](https://developers.google.com/identity/protocols/oauth2#expiration). If you tested first, authorize again after publishing.
5. Open [Google OAuth Playground](https://developers.google.com/oauthplayground/). In the gear panel use server-side flow, offline access, prompt consent and **Use your own OAuth credentials**. Enter your web client ID and secret. The default Playground credentials lead to token revocation after 24 hours.
6. Close settings. In Step 1 paste the exact send scope from step 3. Click **Authorize APIs**. Sign in as the sender, check the project and permission, and grant send access. In Step 2 click **Exchange authorization code for tokens**. Save the **refresh token** privately. The backend obtains short-lived access tokens automatically. No Railway redirect route is needed.

## Configure the backend

1. Deploy the updated source, including the new server files, with your usual workflow. For a shared repository-root npm build use `npm run build --workspace=apps/server` and `npm run start --workspace=apps/server`. Install dev dependencies for the build. Keep existing working server-only build settings if already configured.
2. In the [Railway dashboard](https://railway.com/dashboard) choose the correct project, environment and backend service. Open [Variables](https://docs.railway.com/variables) and add these values individually or merge them in the raw editor. Replace the examples. Preserve database, JWT, Razorpay and other existing variables.

   ```dotenv
   NODE_ENV=production
   EMAIL_PROVIDER=gmail_api
   GMAIL_CLIENT_ID=your-web-client-id
   GMAIL_CLIENT_SECRET=your-web-client-secret
   GMAIL_REFRESH_TOKEN=your-refresh-token
   GMAIL_SENDER_EMAIL=your-sender@gmail.com
   ```

3. Apply staged changes and deploy. Gmail mode ignores SMTP settings. Without EMAIL_PROVIDER the server retains the existing SMTP default. A new production service also needs the MongoDB URI, distinct JWT secrets and Razorpay credentials listed in [the server template](../apps/server/.env.example). Let Railway assign PORT.
4. Check the deployed service's `/health`. This checks startup only. Both mobile clients, the web proxies and the restaurant socket use https://easycart-web-production.up.railway.app. Rebuild and distribute the clients after merging the changes. Remove stale hosting overrides for VITE_API_URL.
5. With an inbox you control, request a restaurant signup code. Check Inbox and Spam, verify the latest code, then test restaurant login and resend after the cooldown. Check Gmail Sent. A successful send means Google accepted the message, not guaranteed inbox placement.

## Diagnostics

- Redirect mismatch usually means the redirect URI differs or the wrong client was selected.
- Missing refresh token usually means offline access or consent was omitted. Repeat authorization with both enabled.
- A token 400 or 401 in Railway logs suggests a revoked or expired grant or mismatched client credentials. Reauthorize with the same client and update Railway.
- A send 403 can indicate a disabled Gmail API, incorrect scope, account policy or quota. For 429 wait before retrying.
- If a credential leaks, revoke the grant, rotate affected credentials and redeploy.
- [Railway outbound networking](https://docs.railway.com/networking/outbound-networking) allows HTTPS email APIs on Free. [Gmail sending](https://developers.google.com/workspace/gmail/api/guides/sending) uses a base64url MIME message.

Run offline checks from the repository root with `npm run build --workspace=apps/server` followed by `node --test apps/server/test/gmail.test.cjs`.
