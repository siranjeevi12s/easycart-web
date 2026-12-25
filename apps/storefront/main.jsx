import React, {useState, useEffect, useRef} from 'react'
import {flushSync} from 'react-dom'
import {createRoot} from 'react-dom/client'
import './style.css'

const money = n => Number.isFinite(n) ? '₹'+n.toLocaleString('en-IN') : '—'
const read = (key, fallback) => {
  try { return JSON.parse(sessionStorage.getItem(key)) ?? fallback } catch { return fallback }
}
const save = (key, value) => sessionStorage.setItem(key,JSON.stringify(value))
const icons = {
  bag:'M4 7h16l1 14H3L4 7ZM8 9V6a4 4 0 0 1 8 0v3',
  search:'M17 17l5 5M18 10a8 8 0 1 0-16 0 8 8 0 0 0 16 0',
  user:'M4 21v-2a8 6 0 0 1 16 0v2M16 6a4 4 0 1 0-8 0 4 4 0 0 0 8 0',
  pin:'M20 10q0 5-8 12Q4 15 4 10a8 8 0 0 1 16 0M15 10a3 3 0 1 0-6 0 3 3 0 0 0 6 0',
  close:'M6 6l12 12M18 6L6 18',plus:'M5 12h14M12 5v14',minus:'M5 12h14'
}
function Icon({name}) {
  return <svg aria-hidden="true" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d={icons[name]}/></svg>
}
function Logo(){return <a className="logo" href="/"><img src="/bag.svg" alt="" width="38"/>EasyCart</a>}
async function request(path,body,token,method){
  const endpoint=import.meta.env.PROD?'https://easycart-api-bsbmhmhceaencqh5.indiasouthcentral-01.azurewebsites.net/api/':'/api/'
  const res=await fetch(endpoint+path,{
    method:method || (body?'POST':'GET'),cache:'no-store',signal:AbortSignal.timeout(120000),
    headers:{...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},
    body:body?JSON.stringify(body):undefined
  })
  const data=await res.json().catch(()=>null)
  if(!res.ok || !data) throw Object.assign(new Error(res.status>=500?'Service unavailable. Try again shortly.':data?.message || data?.errors?.[0]?.msg || 'Unable to complete request.'),{status:res.status})
  return data
}
async function getMenu(){
  const shops=await (await fetch('/catalog.json')).json()
  const results=await Promise.allSettled(shops.map(async shop=>{
    const rows=await request('restaurants/'+shop._id+'/menu')
    return rows.filter(d=>d?._id && d.isAvailable && d.price>0 && Number.isFinite(d.price) && shop.dishes.includes(d.name))
      .map(d=>({...d,shop}))
  }))
  if(results.every(r=>r.status==='rejected')) throw Error('Menu unavailable')
  return results.flatMap(r=>r.value || []).sort((a,b)=>a.shop.dishes.indexOf(a.name)-b.shop.dishes.indexOf(b.name))
}
function checkoutSdk(){
  if(window.Razorpay)return Promise.resolve()
  return new Promise((resolve,reject)=>{
    const tag=document.createElement('script')
    tag.src='https://checkout.razorpay.com/v1/checkout.js'
    tag.onload=resolve
    tag.onerror=()=>reject(Error('Razorpay could not load. Retry from Orders.'))
    document.head.appendChild(tag)
  })
}
function App(){
  const [dishes,setDishes]=useState([])
  const [loading,setLoading]=useState(true)
  const [query,setQuery]=useState('')
  const [shop,setShop]=useState('')
  const [account,setAccount]=useState(()=>read('ec-user',null))
  const [cart,setCart]=useState(()=>read('ec-cart',{}))
  const [view,setView]=useState('')
  const [message,setMessage]=useState('')
  const [busy,setBusy]=useState(false)
  const [orders,setOrders]=useState([])
  const modal=useRef(null)
  const checkout=useRef(false)
  const orderKey='ec-orders-'+account?.id
  const items=dishes.filter(d=>cart[d._id]>0)
  const count=items.reduce((t,d)=>t+cart[d._id],0)
  const subtotal=items.reduce((t,d)=>t+d.price*cart[d._id],0)
  const tax=Math.round(subtotal*.02)
  const shops=[...new Set(dishes.map(d=>d.shop.name))]
  const visible=dishes.filter(d=>(!shop || shop===d.shop.name) && [d.name,d.category,d.shop.name,d.description].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  function open(page){setMessage('');setView(page)}
  useEffect(()=>{
    if(view){if(!modal.current.open)modal.current.showModal()}
    else modal.current.close()
  },[view])
  useEffect(()=>{getMenu().then(setDishes).catch(()=>setDishes([])).finally(()=>setLoading(false))},[])
  useEffect(()=>{save('ec-cart',cart)},[cart])
  useEffect(()=>{setOrders(read(orderKey,[]))},[orderKey])
  function change(d,delta){
    if(items.length && d.shop._id!==items[0].shop._id){
      open('Cart');setMessage('Check out or clear your cart before choosing another restaurant.');return
    }
    const n=Math.min(99,Math.max(0,(cart[d._id]||0)+delta))
    setCart({...cart,[d._id]:n})
  }
  function quantity(d){
    return cart[d._id]>0?<div className="step"><button aria-label={'Remove one '+d.name} onClick={()=>change(d,-1)}><Icon name="minus"/></button>{cart[d._id]}<button disabled={cart[d._id]>=99} aria-label={'Add one '+d.name} onClick={()=>change(d,1)}><Icon name="plus"/></button></div>:
    <button className="add" disabled={!d.shop.open} aria-label={'Add '+d.name} onClick={()=>change(d,1)}>{d.shop.open?'Add':'Closed'}{d.shop.open&&<Icon name="plus"/>}</button>
  }
  function logout(){sessionStorage.removeItem('ec-user');setAccount(null);setOrders([]);setCart({});open('')}
  async function run(fn){
    if(busy)return
    setBusy(true);setMessage('')
    try{await fn()}catch(e){
      if(e.status===401 && account){logout();open('Sign in');setMessage('Session expired. Sign in again.')}
      else setMessage(e.message || 'Try again shortly.')
    }finally{setBusy(false)}
  }
  function auth(e){
    e.preventDefault()
    const fields=Object.fromEntries(new FormData(e.currentTarget))
    const register=view==='Create account'
    run(async()=>{
      const {token,user}=await request(register?'auth/register':'auth/login',{...fields,role:'customer'})
      if(!token || user?.role!=='customer' || !user.id)throw Error('Please use a customer account.')
      const session={id:user.id,name:user.name,token}
      save('ec-user',session);setAccount(session);open(count?'Cart':'')
    })
  }
  function remember(list){save(orderKey,list);setOrders(list)}
  async function refresh(){
    const latest=await Promise.all(read(orderKey,[]).map(async o=>{
      const data=await request('payments/status/'+o.id,null,account.token)
      return {...o,status:data.orderStatus,payment:data.paymentStatus,total:data.total}
    }))
    remember(latest)
  }
  function history(){open('Orders');run(refresh)}
  async function pay(order){
    const orderIds=[order.id]
    const intent=await request('payments/create',{orderIds,batchId:order.batchId},account.token)
    if(intent.mode!=='test' || !/^rzp_test_[A-Za-z0-9]+$/.test(intent.keyId) || !intent.razorpayOrderId || intent.currency!=='INR' || intent.amount!==Math.round(order.total*100))
      throw Error('Test checkout is unavailable or the total changed. No payment was taken. Refresh your order.')
    await checkoutSdk()
    const gateway=new window.Razorpay({
      key:intent.keyId,order_id:intent.razorpayOrderId,amount:intent.amount,currency:'INR',
      name:'EasyCart',description:'Test pickup • '+order.number,theme:{color:'#ffcf32'},
      handler:async({razorpay_payment_id,razorpay_order_id,razorpay_signature})=>{
        open('Orders');setBusy(true)
        try{
          const verified=await request('payments/verify',{orderIds,razorpay_payment_id,razorpay_order_id,razorpay_signature},account.token)
          if(verified.order?.paymentStatus!=='PAID')throw Error()
          await refresh();setMessage('Test payment verified. No pickup is required.')
        }catch{setMessage('Payment confirmation pending. Refresh Orders before retrying.')}
        finally{setBusy(false)}
      },
      modal:{ondismiss:()=>{open('Orders');setMessage('Checkout closed. Refresh the order before retrying.')}}
    })
    flushSync(()=>setView(''))
    try { gateway.open() } catch {
      open('Orders');throw Error('Unable to open Razorpay. Retry from Orders.')
    }
  }
  function place(){
    if(!account){open('Sign in');return}
    if(checkout.current || !count)return
    checkout.current=true
    run(async()=>{
      try{
        const batch=await request('orders',{items:items.map(d=>({restaurantId:d.shop._id,menuItemId:d._id,quantity:cart[d._id]}))},account.token)
        const o=batch.orders?.[0]
        if(!o?._id)throw Error('Order not confirmed. Check with support before retrying.')
        const order={id:o._id,batchId:batch.batchId,number:o.orderNumber,total:o.totalAmount,status:o.orderStatus,payment:o.paymentStatus,shop:items[0].shop.name}
        remember([order,...orders]);setCart({});open('Orders')
        if(order.total!==subtotal+tax)throw Error('The price changed. Review the new total before continuing.')
        await pay(order)
      }finally{checkout.current=false}
    })
  }
  return <>
    <header><div className="wrap bar"><Logo/><span className="mode">Test mode</span><div className="spacer"/>
      {account?<button onClick={history}>Orders</button>:<button onClick={()=>open('Sign in')}><Icon name="user"/>Sign in</button>}
      <button className="dark cart" onClick={()=>open('Cart')}><Icon name="bag"/><span>Cart</span><b>{count}</b></button>
    </div></header>
    <main className="wrap">
      <section className="hero"><div><div className="eyebrow"><Icon name="pin"/>Pune · Pickup only</div>
        <h1>Order ahead.<br/>Skip the wait.</h1>
        <p>Choose your food, pay online and pick it up at the counter.</p>
        <a className="dark" href="#menu">Browse menu <span>↓</span></a></div>
        <img src="/pickup.svg" alt=""/>
      </section>
      <section id="menu">
        <div className="row"><h2>Explore the menu</h2><label className="search"><Icon name="search"/><input type="search" placeholder="Search dishes or restaurants" aria-label="Search menu" value={query} onChange={e=>setQuery(e.target.value)}/></label></div>
        <div className="filters">{['',...shops].map(s=><button key={s} aria-pressed={s===shop} onClick={()=>setShop(s)}>{s||'All restaurants'}</button>)}</div>
        <p className="notice">Sample menus · Test payments only. No real charges or food pickup.</p>
        <div className="grid">{visible.map(d=><article key={d._id}>
          <div className="photo"><img alt={d.name} src={d.image} onError={e=>{if(!e.currentTarget.src.endsWith('/pickup.svg'))e.currentTarget.src='/pickup.svg'}}/></div>
          <div className="details"><small>{d.shop.name}</small><h3>{d.name}</h3><p>{d.description}</p>
          <div className="row"><strong>{money(d.price)}</strong>{quantity(d)}</div></div>
        </article>)}</div>
        {!visible.length&&<p role="status">{loading?'Loading menus…':dishes.length?'No matching dishes. Try another search.':'No menu available. '} {!loading&&<a href="/">Reset menu</a>}</p>}
      </section>
      <section className="steps"><h2>How pickup works</h2><div className="grid">{['Choose one restaurant and add dishes to your cart.','Sign in, check your total and pay through Razorpay.','When your order is ready, show the order number at pickup.'].map((s,i)=><div key={s}><b>{i+1}</b>{s}</div>)}</div></section>
    </main>
    <footer><div className="wrap"><Logo/><nav>{Object.entries({about:'About us',contact:'Contact us',pricing:'Pricing','pickup-policy':'Pickup policy','refund-policy':'Cancellations & refunds','privacy-policy':'Privacy Policy','terms-and-conditions':'Terms and Conditions'}).map(([url,name])=><a key={url} href={'/'+url}>{name}</a>)}<a href="https://restaurent.simplecart.me/">Restaurant portal ↗</a></nav></div></footer>
    <dialog ref={modal} aria-labelledby="title" onCancel={e=>{e.preventDefault();if(!busy)open('')}}>
      <div className="row"><h2 id="title">{view}</h2><button disabled={busy} aria-label="Close" onClick={()=>open('')}><Icon name="close"/></button></div>
      {message&&<p role="alert">{message}</p>}
      {view==='Cart'&&(count?<><h3>{items[0].shop.name}</h3><p>{items[0].shop.address}</p>
        {items.map(d=><div className="line row" key={d._id}><div>{d.name}<br/>{money(d.price*cart[d._id])}</div>{quantity(d)}</div>)}
        <p className="row">Subtotal <b>{money(subtotal)}</b></p><p className="row">Tax (2%) <b>{money(tax)}</b></p>
        <h3 className="row">Total <span>{money(subtotal+tax)}</span></h3>
        <p>Demo menu only. Ordering and payment are unavailable.</p>
        <button className="dark full" disabled>Checkout unavailable</button>
        <button className="full" disabled={busy} onClick={()=>setCart({})}>Clear cart</button></>:<p>Your cart is empty. Add a dish to get started.</p>)}
      {['Sign in','Create account'].includes(view)&&<form key={view} onSubmit={auth}>
        {view==='Create account'&&<label>Name<input name="name" autoComplete="name" required maxLength="80"/></label>}
        <label>Email<input type="email" name="email" autoComplete="email" required/></label>
        <label>Password<input type="password" name="password" autoComplete={view==='Sign in'?'current-password':'new-password'} minLength="6" required/></label>
        {view==='Create account'&&<label className="agree"><input type="checkbox" required/> I agree to the <a href="/terms-and-conditions" target="_blank" rel="noopener">Terms and Conditions</a> and have read the <a href="/privacy-policy" target="_blank" rel="noopener">Privacy Policy</a>.</label>}
        <button className="dark full" disabled={busy}>{view}</button>
        <button className="full" type="button" disabled={busy} onClick={()=>open(view==='Sign in'?'Create account':'Sign in')}>{view==='Sign in'?'Create account':'Already registered? Sign in'}</button>
      </form>}
      {view==='Orders'&&<><div className="row"><p>{account?.name}</p><button disabled={busy} onClick={logout}>Sign out</button></div>
        <small>Test orders from this browser session</small>
        {orders.map(o=><section key={o.id} className="line"><h3>{o.shop} · {money(o.total)}</h3><p>{o.number} · {o.status?.replaceAll('_',' ')} · {o.payment}</p>
        {o.status==='PENDING_PAYMENT'&&o.payment!=='PAID'&&<div className="row"><button className="dark" disabled>Checkout unavailable</button><button disabled={busy} onClick={()=>run(async()=>{await request('orders/'+o.id+'/status',{status:'CANCELLED'},account.token,'PATCH');await refresh()})}>Cancel order</button></div>}</section>)}
        {!orders.length&&<p>No orders yet.</p>}<button className="full" disabled={busy} onClick={history}>Refresh orders</button></>}
      {busy&&<p role="status">Please wait…</p>}
    </dialog>
  </>
}
createRoot(document.getElementById('root')).render(<App/>)
