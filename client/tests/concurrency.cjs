const assert = require('node:assert/strict');
const { test, before } = require('node:test');
const vm = require('node:vm');
const path = require('node:path');
const crypto = require('node:crypto');
const esbuild = require('esbuild');
const root = path.resolve(__dirname, '..');
let code;
before(async () => {
 const result = await esbuild.build({stdin:{contents:`export * from './src/features/cart/cart.store'; export * from './src/features/cart/checkout.store'; export * from './src/features/cart/checkoutSubmission'; export * from './src/services/api'; export * from './src/features/auth/account.service'; export * from './src/features/products/product.service'; export * from './src/features/cart/postaCcShipping';`,resolveDir:root,loader:'ts'},tsconfig:path.join(root,'tsconfig.app.json'),bundle:true,write:false,platform:'node',format:'cjs',define:{'import.meta.env.VITE_API_BASE_URL':'"https://api.example.test/api"'},plugins:[{name:'test-transport',setup(build){
  build.onResolve({filter:/^axios$/},()=>({path:'axios-adapter',namespace:'test'}));
  build.onLoad({filter:/.*/,namespace:'test'},()=>({contents:`import axios from ${JSON.stringify(path.join(root,'node_modules/axios/index.js'))}; const originalCreate=axios.create.bind(axios); axios.create=(options)=>{const client=originalCreate(options); client.defaults.adapter=globalThis.__adapter; return client;}; export default axios;`,resolveDir:root,loader:'js'}));
 }}]}); code=result.outputFiles[0].text;
});
function environment(adapter) {
 const data=new Map(), windows=[], locks=new Map();
 const lockManager={request:async(name,options,fn)=>{
  const prior=locks.get(name)??Promise.resolve();let release;const held=new Promise(r=>{release=r});
  const tail=prior.catch(()=>{}).then(()=>held);locks.set(name,tail);
  await prior.catch(()=>{});
  try {if(options.signal?.aborted)throw new Error('aborted');return await fn({name});}
  finally {release();if(locks.get(name)===tail)locks.delete(name);}
 }};
 function tab() {
  const listeners=new Map();const window={addEventListener:(key,fn)=>{const entries=listeners.get(key)??[];entries.push(fn);listeners.set(key,entries)},removeEventListener:()=>{}};windows.push(listeners);
  const localStorage={getItem:key=>data.get(key)??null,setItem:(key,value)=>{
   const next=String(value);if(data.get(key)===next)return;data.set(key,next);
   for(const target of windows)if(target!==listeners)queueMicrotask(()=>{for(const fn of target.get('storage')??[])fn({key,newValue:next})});
  },removeItem:key=>data.delete(key)};
  const module={exports:{}};
  const context=vm.createContext({module,exports:module.exports,require,console,process,Buffer,URL,URLSearchParams,TextEncoder,Uint8Array,AbortController,AbortSignal,setTimeout,clearTimeout,queueMicrotask,crypto:crypto.webcrypto,localStorage,window,navigator:{locks:lockManager},__dirname:root,__filename:__filename,__adapter:adapter});
  vm.runInContext(code,context);return module.exports;
 }
 return {tab,data};
}
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function response(config,data,status=200,headers={}) {
 if(status>=400){const error=new Error('HTTP '+status);Object.assign(error,{isAxiosError:true,config,response:{status,data,headers,config},code:'ERR_BAD_RESPONSE'});return Promise.reject(error);}
 return Promise.resolve({status,data,headers,config,statusText:'OK'});
}
const body=()=>({items:[{productId:1,quantity:1}],paymentMethod:'cash',shippingMethod:'delivery',customerName:'Test User',customerEmail:'test@example.invalid',customerPhone:'060111222',addressLine:'Test 12',city:'Novi Sad',postalCode:'21000',countryCode:'RS',termsAccepted:true});
function ordersBackend(){
 let refreshes=0,valid=true,orders=new Map(),requests=[],loseFirst=false;
 const adapter=async c=>{
  requests.push(c);
  if(c.url==='/auth/me'||c.url==='/protected')return response(c,valid?{user:{id:1}}:{message:'Expired'},valid?200:401);
  if(c.url==='/auth/refresh'){refreshes++;await delay(15);valid=true;return response(c,{user:{id:1}});}
  if(c.url==='/orders'){
   await delay(15);const key=c.headers.get('Idempotency-Key');if(!orders.has(key))orders.set(key,{order:{id:orders.size+1,orderNumber:crypto.randomUUID()},items:[]});
   if(loseFirst){loseFirst=false;return response(c,{message:'Response lost'},503);}return response(c,orders.get(key));
  }
  return response(c,{});
 };
 return {adapter,orders,requests,expire:()=>{valid=false},dropResponse:()=>{loseFirst=true},get refreshes(){return refreshes}};
}
test('two tab stores preserve concurrent adds, quantity increments and cross-tab clear',async()=>{
 const env=environment(c=>response(c,{})),a=env.tab(),b=env.tab();
 await Promise.all([a.useCartStore.getState().addItem(1),b.useCartStore.getState().addItem(2)]);
 assert.deepEqual(JSON.parse(env.data.get(a.CART_STORAGE_KEY)).state.items.map(x=>x.productId),[1,2]);
 await Promise.all([a.useCartStore.getState().adjustQuantity(1,null,1),b.useCartStore.getState().adjustQuantity(1,null,1)]);
 assert.equal(a.useCartStore.getState().items[0].quantity,3);assert.equal(b.useCartStore.getState().items[0].quantity,3);
 await a.useCartStore.getState().clearCart();await b.useCartStore.getState().addItem(3);
 assert.deepEqual(JSON.parse(env.data.get(a.CART_STORAGE_KEY)).state.items.map(x=>x.productId),[3]);
});
test('parallel 401 responses in two tabs refresh once, keeping replay protection usable',async()=>{
 const backend=ordersBackend();backend.expire();const env=environment(backend.adapter),a=env.tab(),b=env.tab();
 await Promise.all([a.api.get('/protected'),a.api.get('/protected'),b.api.get('/protected')]);assert.equal(backend.refreshes,1);
});
test('parallel checkouts create one order; a queued add survives checkout completion',async()=>{
 const backend=ordersBackend(),env=environment(backend.adapter),a=env.tab(),b=env.tab();
 await a.useCartStore.getState().addItem(1);
 const expectedA=a.readCartSnapshot(),expectedB=b.readCartSnapshot();
 const first=a.submitCheckout(body(),1,expectedA);
 const second=b.submitCheckout(body(),1,expectedB);
 const rejected=assert.rejects(second,/Korpa je promenjena/);
 const added=b.useCartStore.getState().addItem(2);
 await first;await rejected;await added;
 assert.equal(backend.orders.size,1);assert.equal(backend.requests.filter(c=>c.url==='/orders').length,1);
 assert.deepEqual(JSON.parse(env.data.get(a.CART_STORAGE_KEY)).state.items.map(x=>x.productId),[2]);
});
test('uncertain response retries the same intent from another tab; a new purchase gets a new intent',async()=>{
 const backend=ordersBackend(),env=environment(backend.adapter),a=env.tab(),b=env.tab();
 await a.useCartStore.getState().addItem(1);backend.dropResponse();
 await assert.rejects(()=>a.submitCheckout(body(),1,a.readCartSnapshot()));
 await b.submitCheckout(body(),1,b.readCartSnapshot());assert.equal(backend.orders.size,1);
 const keys=backend.requests.filter(c=>c.url==='/orders').map(c=>c.headers.get('Idempotency-Key'));assert.equal(keys[0],keys[1]);
 await a.useCartStore.getState().addItem(1);await a.submitCheckout(body(),1,a.readCartSnapshot());assert.equal(backend.orders.size,2);
});
test('checkout refuses an account changed in another tab',async()=>{
 const backend=ordersBackend(),env=environment(backend.adapter),a=env.tab();await a.useCartStore.getState().addItem(1);
 await assert.rejects(()=>a.submitCheckout(body(),2,a.readCartSnapshot()),/Nalog je promenjen/);assert.equal(backend.orders.size,0);assert.equal(a.readCartSnapshot().items.length,1);
});
test('HTTP 429 preserves cart and its Retry-After blocks immediate requests in other tabs',async()=>{
 let calls=0;const env=environment(c=>{calls++;return response(c,{message:'Limited'},429,{'retry-after':'60'})}),a=env.tab(),b=env.tab();
 await a.useCartStore.getState().addItem(1);
 await assert.rejects(()=>a.getProductsByIds([1]));const before=calls;
 await assert.rejects(()=>b.getProductsByIds([1]));assert.equal(calls,before);assert.ok(calls<=2);
 assert.equal(a.readCartSnapshot().items.length,1);assert.equal(b.readCartSnapshot().items.length,1);
});
test('product reads have bounded concurrency and cancellation drains queued work',async()=>{
 let active=0,max=0,calls=0;
 const env=environment(async c=>{active++;calls++;max=Math.max(max,active);await delay(10);active--;return c.url.endsWith('/images')?response(c,{images:[]}):response(c,{product:{id:Number(c.url.split('/').pop()),price:'1',stock:1,category:'test',categories:['test'],isActive:true,variants:[]}})}),a=env.tab();
 await a.getProductsByIds(Array.from({length:10},(_,i)=>i+1));assert.ok(max<=4);assert.equal(calls,20);
 const controller=new AbortController();const pending=a.getProductsByIds(Array.from({length:30},(_,i)=>i+20),controller.signal);controller.abort();await assert.rejects(()=>pending);await delay(30);assert.equal(active,0);
});

test('stale rendered payload cannot clear newer cart items even with a fresh store snapshot',async()=>{
 const backend=ordersBackend(),env=environment(backend.adapter),a=env.tab();
 await a.useCartStore.getState().addItem(1);await a.useCartStore.getState().addItem(2);
 await assert.rejects(()=>a.submitCheckout(body(),1,a.readCartSnapshot()),/Korpa je promenjena/);
 assert.equal(backend.orders.size,0);assert.equal(a.readCartSnapshot().items.length,2);
});

test('free shipping starts at exactly 5,000 RSD while carrier limits still apply',async()=>{
 const env=environment(c=>response(c,{})),a=env.tab();
 assert.equal(a.calculatePostaCcCodShipping(4999.99,2000),572.73);
 assert.equal(a.calculatePostaCcCodShipping(5000,2000),0);
 assert.equal(a.calculatePostaCcCodShipping(5000.01,2000),0);
 assert.equal(a.calculatePostaCcCodShipping(5000,31501),null);
 assert.equal(a.calculatePostaCcCodShipping(50000.01,2000),null);
});

test('checkout form is reset when its account scope changes',async()=>{
 const env=environment(c=>response(c,{})),a=env.tab();
 a.useCheckoutStore.getState().bindAccount(1,{firstName:'Ana',lastName:'A',email:'ana@example.invalid'});
 a.useCheckoutStore.getState().update({phone:'060111111',address:'Adresa A 1',city:'Novi Sad',postalCode:'21000',termsAccepted:true});
 a.useCheckoutStore.getState().bindAccount(2,{firstName:'Boris',lastName:'B',email:'boris@example.invalid'});
 const state=a.useCheckoutStore.getState();
 assert.equal(state.accountId,2);assert.equal(state.firstName,'Boris');assert.equal(state.email,'boris@example.invalid');
 assert.equal(state.phone,'');assert.equal(state.address,'');assert.equal(state.city,'');assert.equal(state.postalCode,'');assert.equal(state.termsAccepted,false);
});

test('profile update is refused before PATCH when another account owns the session',async()=>{
 let currentId=2,patches=0;
 const adapter=async c=>{
  if(c.url==='/auth/me')return response(c,{user:{id:currentId}});
  if(c.url==='/account/profile'&&String(c.method).toLowerCase()==='patch'){patches++;return response(c,{user:{id:currentId,name:'B',lastname:'B',username:'b',email:'b@example.invalid',avatarUrl:null,role:'user',emailVerifiedAt:null,mfaEnabled:false}});}
  return response(c,{});
 };
 const env=environment(adapter),a=env.tab();
 await assert.rejects(()=>a.updateProfile(1,{name:'Stari nalog'}),/Nalog je promenjen/);
 assert.equal(patches,0);
 await a.updateProfile(2,{name:'Novi nalog'});assert.equal(patches,1);
});


test('mixed packages retain composition across tabs and concurrent package increments',async()=>{
 const env=environment(c=>response(c,{})),a=env.tab(),b=env.tab();
 await a.useCartStore.getState().addPack(1,'mixed',12,[{variantId:11,quantity:4},{variantId:12,quantity:8}],1);
 const id=a.readCartSnapshot().items[0].pack.id;
 await Promise.all([a.useCartStore.getState().adjustPackCount(id,1),b.useCartStore.getState().adjustPackCount(id,1)]);
 const items=a.readCartSnapshot().items;
 assert.deepEqual(JSON.parse(JSON.stringify(items.map(x=>x.quantity))),[12,24]);assert.ok(items.every(x=>x.pack.count===3&&x.pack.id===id));
 await b.useCartStore.getState().removePack(id);assert.equal(a.readCartSnapshot().items.length,0);
});
test('B2B checkout preserves pack grouping in the submitted payload and retry identity',async()=>{
 const backend=ordersBackend(),env=environment(backend.adapter),a=env.tab(),b=env.tab();
 await a.useCartStore.getState().addPack(1,'mixed',12,[{variantId:11,quantity:4},{variantId:12,quantity:8}],2);
 const snapshot=a.readCartSnapshot(),payload={...body(),items:snapshot.items};
 backend.dropResponse();await assert.rejects(a.submitCheckout(payload,1,snapshot));
 await b.submitCheckout(payload,1,b.readCartSnapshot());
 const requests=backend.requests.filter(c=>c.url==='/orders');
 const sent=JSON.parse(requests[0].data);assert.equal(sent.items[0].pack.id,sent.items[1].pack.id);assert.equal(sent.items[0].quantity,8);assert.equal(sent.items[1].quantity,16);
 assert.equal(requests[0].headers.get('Idempotency-Key'),requests[1].headers.get('Idempotency-Key'));assert.equal(backend.orders.size,1);
});
test('changing package contents after review prevents stale checkout from clearing the cart',async()=>{
 const backend=ordersBackend(),env=environment(backend.adapter),a=env.tab();
 await a.useCartStore.getState().addPack(1,'fixed',12,[{variantId:11,quantity:12}],1);
 const expected=a.readCartSnapshot(),payload={...body(),items:expected.items};
 await a.useCartStore.getState().adjustPackCount(expected.items[0].pack.id,1);
 await assert.rejects(a.submitCheckout(payload,1,a.readCartSnapshot()),/Korpa je promenjena/);
 assert.equal(a.readCartSnapshot().items[0].quantity,24);assert.equal(backend.orders.size,0);
});
