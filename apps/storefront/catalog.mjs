import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))

// Keep merchant records (including payout fields) out of the public bundle.
// Only include the two demo menus with curated descriptions and photos.
const origin = 'https://easycart-api-bsbmhmhceaencqh5.indiasouthcentral-01.azurewebsites.net'
const demo = new Map([
  ['Burger Hub', ['Classic Veg Burger','French Fries','Chicken Wings']],
  ['Spice Paradise', ['Butter Chicken','Chicken Burger','Paneer Tikka']]
])
const restaurants = []
const res = await fetch(origin + '/api/restaurants', {signal:AbortSignal.timeout(120000)})
if (!res.ok) throw Error('Catalog unavailable: ' + res.status)
for (const {name,_id,address,isOpen,payoutEnabled} of await res.json()) {
  if (demo.has(name) && /^[a-f0-9]{24}$/.test(_id)) {
    restaurants.push({name,_id,address,open:Boolean(isOpen && payoutEnabled),dishes:demo.get(name)})
  }
}
if (!restaurants.length) throw Error('No approved demo restaurants')
await mkdir('public',{recursive:true})
await writeFile('public/catalog.json',JSON.stringify(restaurants))

const template = await readFile('../../privacy-policy.html','utf8')
const pages = {
  'about': ['About EasyCart', 'EasyCart connects customers with restaurants for pickup. Browse menus, compare prices and choose a restaurant. After placing an order, check its progress and show the order number at the counter when it is ready.', 'This website is currently in test mode. The sample menus demonstrate the ordering process. No food is prepared for these orders.'],
  'contact': ['Contact us', 'For questions about an order, payment or your account, email <a href="mailto:siranjeevi12stech@simplecart.me">siranjeevi12stech@simplecart.me</a>. Include the restaurant, order number and date where relevant.', 'Never send passwords, OTPs, UPI PINs or full card details.'],
  'pricing': ['Menu prices and fees', 'See <a href="/#menu">the menu</a> for prices per item in Indian rupees. The cart shows the item subtotal, tax and total before checkout. The current backend calculates tax at 2% of the restaurant subtotal, rounded to the nearest rupee.', 'Pickup only. There is no delivery charge. The restaurant share and platform fee are settled separately. The test checkout does not collect real money.'],
  'refund-policy': ['Cancellations and refunds', 'Use the cancellation option in Orders while available. Once the restaurant marks the order ready, standard cancellation closes. For missing, incorrect or unsafe items, <a href="/contact">contact support</a> with the restaurant, date and order number.', 'For a cancelled paid order, EasyCart attempts a full refund through the payment provider. Refund processing and cancellation are separate. A failed automatic refund requires manual review. Bank processing times vary. Contact support with your payment reference if the credit is missing. Test payments do not move funds.'],
  'pickup-policy': ['Pickup policy', 'EasyCart is a pickup service. We do not ship or deliver orders. Check the restaurant address before confirming. For live orders, wait for Ready status before travelling, then show your order number or QR code at the counter. Check your items before leaving.', 'This site is in test mode. Please do not travel to collect a test order.']
}
for (const [slug,[title,...paragraphs]] of Object.entries(pages)){
  const html=template.split('<body>')[0].replace('EasyCart Privacy Policy', title+' · EasyCart')+
    '<body><main class="container"><header><a href="/">← EasyCart</a><h1>'+title+'</h1></header>'+
    paragraphs.map(p=>'<p>'+p+'</p>').join('')+
    '<footer><a href="/privacy-policy">Privacy Policy</a> · <a href="/terms-and-conditions">Terms and Conditions</a></footer></main></body></html>'
  await writeFile('public/'+slug+'.html',html)
}
for (const slug of ['privacy-policy','terms-and-conditions']){
  const html=await readFile('../../'+slug+'.html','utf8')
  await writeFile('public/'+slug+'.html',html.replace('<header>','<header><a href="/">← EasyCart</a>'))
}
const routes=['auth/login','auth/register','restaurants/:id/menu','orders','orders/:id/status','payments/create','payments/verify','payments/status/:id']
const rules=routes.map(path=>'/api/'+path+'  '+origin+'/api/'+path+'  200!')
for(const page of [...Object.keys(pages),'privacy-policy','terms-and-conditions'])rules.push('/'+page+'  /'+page+'.html  200!')
await writeFile('public/_redirects',rules.join('\n')+'\n')
