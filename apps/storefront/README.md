# EasyCart customer site

The Netlify project `easycart-demo-dev` hosts the customer storefront at https://simplecart.me. The admin and restaurant sites have separate Netlify projects.

## Local development and publishing

Run these from the repository root with Node 20 or newer and the workspace dependencies installed.

```sh
npm run build --workspace=apps/storefront
npm run dev --workspace=apps/storefront
```

The build reads the Render restaurant directory, copies selected fields for the two demonstration restaurants into a public catalog and generates the information pages, policy copies and Netlify rewrites. The dev server and preview use the same Render backend as the deployed site. Registration and order creation write to that backend. Use a dedicated test customer.

For Netlify builds use the repository root as the base, the build command above and `apps/storefront/dist` as the publish directory. For manual deployment upload only that directory. The generated `_redirects` file must be included.

## Checkout boundaries

- The catalog uses a build-time restaurant selection. Dish prices and availability load at runtime from Render. Rebuild after changing participating locations or restaurant availability.
- One restaurant per cart. The API calculates totals. The client stops for review if the server returns a different price.
- The site accepts only Razorpay test intents. It sends the payment result to Render for verification. No private payment keys are needed in the browser or on Netlify.
- Orders shown here are from the current tab session. A test order still creates a record on Render. Do not use real payment details.
- Before any live release, replace sample sellers with verified businesses, review policies, confirm gateway approval and test end-to-end settlement and refunds. Disable the dedicated review account when it is no longer needed.
