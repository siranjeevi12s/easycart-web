// Hosted Razorpay Checkout page (served by backend, no secret inside).
// Why hosted? The Expo customer app has no native Razorpay SDK, and adding
// one requires dev-client rebuilds. This page loads Razorpay checkout.js with
// the PUBLIC key_id + razorpay order_id, then deep-links the result back:
//   easycart://payment-callback?orderId=...&razorpay_order_id=...&razorpay_payment_id=...&razorpay_signature=...
// The mobile app (authenticated) then calls POST /payments/verify, and the
// webhook independently confirms. Amount/signature are always verified server-side.
import { env } from '../config/env';

export interface CheckoutPageParams {
  nonce: string;
  keyId: string;
  razorpayOrderId: string;
  amountPaise: number;
  currency: string;
  restaurantName: string;
  orderNumber: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  appOrderId: string;
  // Multi-seller batch: every sibling order covered by this one payment
  batchOrderIds?: string[];
}

const scriptValue = (v: unknown) => JSON.stringify(v ?? null).replace(/</g, '\\u003c');

const esc = (s: string) =>
  String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function renderCheckoutPage(p: CheckoutPageParams): string {
  const scheme = env.APP_DEEP_SCHEME || 'easycart';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Pay • ${esc(p.restaurantName)} • EasyCart</title>
<script src="https://checkout.razorpay.com/v1/checkout.js"></script>
<style>
  body { font-family: system-ui, sans-serif; background: #FFFFFF; margin: 0; padding: 24px; color: #191919; }
  .card { max-width: 420px; margin: 8vh auto; background: #fff; border-radius: 16px; padding: 24px; box-shadow: 0 8px 30px rgba(0,0,0,.08); text-align: center; }
  .amt { font-size: 32px; font-weight: 800; color: #9A6B0A; margin: 8px 0; }
  .btn { background: #F5C923; color: #191919; border: 0; border-radius: 14px; padding: 14px 20px; font-size: 16px; font-weight: 700; width: 100%; cursor: pointer; }
  .ghost { background: #fff; color: #666; border: 1px solid #eee; margin-top: 8px; }
  .muted { color: #666; font-size: 13px; }
</style>
</head>
<body>
<div class="card">
  <div style="font-weight:800;font-size:18px">EasyCart • ${esc(p.restaurantName)}</div>
  <div class="muted">Order ${esc(p.orderNumber)}</div>
  <div class="amt">₹${(p.amountPaise / 100).toFixed(p.amountPaise % 100 === 0 ? 0 : 2)}</div>
  <p class="muted">Secure payment via Razorpay (UPI • Cards • Netbanking)</p>
  <button class="btn" id="pay">Pay now</button>
  <button class="btn ghost" id="cancel">Cancel</button>
  <p class="muted" id="status"></p>
</div>
<script nonce="${esc(p.nonce)}">
(function () {
  var appOrderId = ${scriptValue(p.appOrderId)};
  var batchOrderIds = ${scriptValue(p.batchOrderIds || [p.appOrderId])};
  var scheme = ${scriptValue(scheme)};
  function backToApp(params) {
    // Always attach the full batch so one payment verifies every sibling order
    params.orderIds = batchOrderIds;
    var q = Object.keys(params).map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(params[k] || ''); }).join('&');
    var deep = scheme + '://payment-callback?' + q;
    if (window.ReactNativeWebView) { window.ReactNativeWebView.postMessage(JSON.stringify(params)); return; }
    window.location.href = deep;
  }
  document.getElementById('cancel').onclick = function () {
    backToApp({ orderId: appOrderId, cancelled: '1' });
  };
  var options = {
    key: ${scriptValue(p.keyId)},
    amount: ${Number(p.amountPaise)},
    currency: ${scriptValue(p.currency)},
    order_id: ${scriptValue(p.razorpayOrderId)},
    name: 'EasyCart',
    description: ${scriptValue('Order ' + p.orderNumber + ' • ' + p.restaurantName)},
    prefill: { name: ${scriptValue(p.customerName || '')}, email: ${scriptValue(p.customerEmail || '')}, contact: ${scriptValue(p.customerPhone || '')} },
    theme: { color: '#F5C923' },
    handler: function (resp) {
      document.getElementById('status').textContent = 'Payment received — returning to EasyCart…';
      backToApp({ orderId: appOrderId, razorpay_order_id: resp.razorpay_order_id, razorpay_payment_id: resp.razorpay_payment_id, razorpay_signature: resp.razorpay_signature });
    },
    modal: { ondismiss: function () { document.getElementById('status').textContent = 'Checkout closed — you can retry or cancel.'; } }
  };
  document.getElementById('pay').onclick = function () {
    if (!window.Razorpay) { document.getElementById('status').textContent = 'Razorpay failed to load. Check connection and retry.'; return; }
    new window.Razorpay(options).open();
  };
  // Auto-open for fastest flow; user can still cancel
  window.onload = function () { setTimeout(function(){ document.getElementById('pay').click(); }, 600); };
})();
</script>
</body>
</html>`;
}
