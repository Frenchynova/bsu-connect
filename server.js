import express from 'express';
import compression from 'compression';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { randomBytes, scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import {registerAppeals} from './appeals.js';
import {registerDashboard} from './dashboard.js';
import {adminSession, reviewerKey, verifiedReviewer, registerAdminActions, reportTargets} from './moderation.js';
import { openStore } from './store.js';
import { registerInvitations } from './invitations.js';
import { registerNotifications } from './notifications.js';
import { compareActivity } from './inboxStore.js';
import {authSettings,authThrottle,campusMember,googleCampusMember} from './authSettings.js';
import { availability, categories } from './catalog.js';
import { OAuth2Client } from 'google-auth-library';
import sharp from 'sharp';

// ChatGPT and Codex generated and revised parts of this server (OpenAI, 2026).
// REFERENCES.md links the code to its sources and describes how the project used AI.
// Each password gets its own random 16-byte salt before scrypt (Node.js, n.d.).
const hashPassword = promisify(scrypt);
const app = express();
const demo = process.argv.includes('--demo');
const access=authSettings(process.env,demo);
const adminKey=reviewerKey(access,process.env);
app.disable('x-powered-by');
const proxyHops=Number(process.env.TRUST_PROXY_HOPS || 0);
if(access.publicOrigin && Number.isInteger(proxyHops) && proxyHops>0)app.set('trust proxy',proxyHops);
const store = await openStore(demo).catch(() => {
  console.error('Start MongoDB and check .env, or run npm run demo.');
  process.exit(1);
});
if (demo) {
  const {seedDemo}=await import('./demo.js');
  await seedDemo(store,hashPassword);
}
function fail(status, message) { throw Object.assign(new Error(message), { status }); }
function field(value, max, label) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) fail(400, 'Check the ' + label + ' field (up to ' + max + ' characters).');
  return value.trim();
}
const now = () => new Date().toISOString();
const newest = (a, b) => (b.created || '').localeCompare(a.created || '');
const tokenHash = value => createHash('sha256').update(value).digest('hex');
const sessionDays = 7;
const cookie = { httpOnly: true, sameSite: 'strict', path: '/', secure: access.secure };
// Load the session here so each route can check what this student may do (Express, n.d.).
app.use('/api', async (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  if(req.method!=='GET' && req.headers.origin){
    const origin=URL.parse(req.headers.origin);
    if(!origin || (access.publicOrigin?origin.origin!==access.publicOrigin:origin.host!==req.headers.host)){
      fail(403,'Use the app to make changes.');
    }
  }
  const token = /(?:^|;\s*)bsu_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
  if (token) {
    req.sessionKey = tokenHash(token);
    const session = await store.get('sessions', req.sessionKey);
    if (session && new Date(session.expires) > new Date()) {
      const account = await store.get('users',session.handle);
      const current=account && campusMember(account,access.domain) && (account.passwordVersion || 0) === (session.passwordVersion || 0);
      // A ban appeal uses a restricted session. Lifting the ban still requires a fresh sign-in.
      if (current && session.appealOnly && account.banned) req.appealUser=session.handle;
      if (current && !session.appealOnly && !account.banned) {
        req.user = session.handle;
        req.account = account;
        req.admin = adminSession(account,session,adminKey,demo);
      }
    }
  }
  next();
});
app.use('/api/listings/:id/products', (req, res, next) => {
  if (req.method === 'POST') signed(req);
  next();
}, express.json({ limit: '4300kb' }));
app.post('/api/profile', (req, res, next) => {
  signed(req);
  next();
}, express.json({ limit: '8400kb' }));
app.post('/api/canvas/:type/:id', async (req, res, next) => {
  privateResponse(res);
  req.canvasPage = await canvasTarget(req, true);
  next();
}, express.json({ limit: '11mb' }));
app.use('/api', express.json({ limit: '16kb' }));
function signed(req) {
  if (!req.user) fail(401, 'Sign in to continue.');
  return req.user;
}
function needsProfile(account) {
  if (!account) return false;
  if (typeof account.profileComplete === 'boolean') return !account.profileComplete;
  const display = typeof account.display === 'string' ? account.display.trim().toLowerCase() : '';
  const googleAccount = account.provider === 'google' || account._id.startsWith('g.');
  return googleAccount && (!display || display === account._id);
}
const {googleEnabled}=access;
const google = new OAuth2Client(process.env.GOOGLE_CLIENT_ID, process.env.GOOGLE_CLIENT_SECRET, access.redirectUri);
async function startSession(res, handle, remember=true, passwordVersion=0, admin=false, appealOnly=false) {
  const token = randomBytes(32).toString('hex');
  const maxAge = appealOnly ? 30 * 60000 : sessionDays * 86400000;
  await store.add('sessions', { _id: tokenHash(token), handle, passwordVersion, ...(appealOnly && {appealOnly:true}), ...(admin && {adminKey}), expires: new Date(Date.now() + maxAge) });
  res.cookie('bsu_session', token, remember ? {...cookie,maxAge} : cookie);
}
app.get('/api/me', (req, res) => res.json({ user: req.user || null, ...(req.appealUser && {appealOnly:true}), ...(req.admin && {admin:true}), ...(req.account && {identity:passSummary(req.account)}), googleEnabled, demo, needsProfile: needsProfile(req.account), ...(access.domain ? {campusOnly:true} : {}) }));
const stateCookie = { httpOnly: true, sameSite: 'lax', path: '/api/google', secure: access.secure };
app.get('/api/google/start', (req, res) => {
  if (!googleEnabled) fail(503, 'Google sign-in requires project credentials.');
  if (req.headers.host !== new URL(access.redirectUri).host) fail(400, 'Open the registered app address first.');
  const state = randomBytes(32).toString('hex');
  res.cookie('bsu_oauth', state, { ...stateCookie, maxAge: 600000 });
  res.redirect(google.generateAuthUrl({
    scope:access.domain || adminKey?['openid','email']:['openid'],state,prompt:'select_account',
    ...(access.domain?{hd:access.domain}:{})
  }));
});
app.get('/api/google/callback', async (req, res) => {
  // Match the browser's state first, then verify the ID token for this client (Google, 2026a).
  const state = /(?:^|;\s*)bsu_oauth=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
  res.clearCookie('bsu_oauth', stateCookie);
  if (!googleEnabled || !state || state !== req.query.state || typeof req.query.code !== 'string') return res.redirect('/login?google=retry');
  try {
    const { tokens } = await google.getToken(req.query.code);
    const ticket = await google.verifyIdToken({ idToken: tokens.id_token, audience: process.env.GOOGLE_CLIENT_ID });
    const claims=ticket.getPayload();
    if(!googleCampusMember(claims,access.domain))return res.redirect('/login?google=campus');
    const sub = claims?.sub;
    if (!sub) throw new Error('Missing Google identity');
    const handle = 'g.' + tokenHash(sub).slice(0, 24);
    if (!await store.get('users', handle)) {
      try { await store.add('users', { _id: handle, provider: 'google', profileComplete: false, sharePass: false }); }
      catch (err) { if (err.code !== 11000) throw err; }
    }
    const account=await store.get('users',handle);
    if(access.domain)await store.update('users',handle,{campusDomain:access.domain});
    if(account.banned){
      await startSession(res,handle,false,account.passwordVersion||0,false,true);
      return res.redirect('/account?view=appeals');
    }
    await startSession(res, handle, true, account.passwordVersion || 0, verifiedReviewer(claims,adminKey));
    res.redirect('/?signed-in');
  } catch { res.redirect('/login?google=retry'); }
});
app.post('/api/auth/recovery-code', async(req,res)=>{
  const account=await store.get('users',signed(req));
  if (!account?.hash) fail(400,'Use Google to recover this account.');
  const code=randomBytes(16).toString('hex').match(/.{4}/g).join('-');
  if (!await store.revise('users',account,{recoveryHash:tokenHash(code.replaceAll('-',''))})) fail(409,'Try again.');
  res.json({code});
});
const limitAuth=authThrottle();
app.use('/api/auth', (req,res,next)=>{
  if(req.method!=='POST') return next();
  if(access.domain && ['/register','/login','/reset'].includes(req.path.replace(/\/+$/,'').toLowerCase())){
    return res.status(403).json({error:'Use your campus Google account to sign in.'});
  }
  return limitAuth(req,res,next);
});
app.post('/api/auth/reset',async(req,res)=>{
  const handle=field(req.body?.handle,24,'username').toLowerCase();
  const code=field(req.body?.code,64,'recovery code').replaceAll('-','').toLowerCase();
  const password=req.body?.password;
  if (typeof password!=='string' || password.length<8 || password.length>128) fail(400,'Use 8–128 characters for the new password.');
  const account=await store.get('users',handle);
  if (!account?.recoveryHash || !timingSafeEqual(Buffer.from(tokenHash(code),'hex'),Buffer.from(account.recoveryHash,'hex'))) fail(400,'Check your username and recovery code.');
  const salt=randomBytes(16).toString('hex');
  const hash=(await hashPassword(password,salt,64)).toString('hex');
  const passwordVersion=(account.passwordVersion || 0)+1;
  if (!await store.revise('users',account,{salt,hash,passwordVersion,recoveryHash:null})) fail(409,'This code changed. Try your latest code.');
  res.json({ok:true});
});
app.post('/api/auth/password',async(req,res)=>{
  const user=signed(req);
  const account=req.account;
  if(!account.hash || account.provider==='google')fail(400,'Manage this password in your Google account.');
  const {current,password}=req.body || {};
  if(typeof current!=='string' || !current || current.length>128)fail(400,'Enter your current password.');
  if(typeof password!=='string' || password.length<8 || password.length>128 || password===current)fail(400,'Choose a different password with 8–128 characters.');
  const check=await hashPassword(current,account.salt,64);
  if(!timingSafeEqual(check,Buffer.from(account.hash,'hex')))fail(400,'Current password is incorrect.');
  const salt=randomBytes(16).toString('hex');
  const hash=(await hashPassword(password,salt,64)).toString('hex');
  const passwordVersion=(account.passwordVersion || 0)+1;
  if(!await store.revise('users',account,{salt,hash,passwordVersion}))fail(409,'Your account changed. Reload and try again.');
  await store.remove('sessions',req.sessionKey);
  await startSession(res,user,false,passwordVersion);
  res.json({ok:true});
});
app.post('/api/auth/:action', async (req, res) => {
  const { action } = req.params;
  if (action === 'logout') {
    if (req.sessionKey) await store.remove('sessions', req.sessionKey);
    res.clearCookie('bsu_session', cookie).json({ user: null });
    return;
  }
  if (!['register', 'login'].includes(action)) fail(404, 'Unknown action.');
  const handle = field(req.body?.handle, 24, 'username').toLowerCase();
  if (!/^[a-z0-9_]{3,24}$/.test(handle)) fail(400, 'Use 3–24 letters, numbers or underscores for your username.');
  const password = req.body?.password;
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) fail(400, 'Use a password between 8 and 128 characters.');
  const user = await store.get('users', handle);
  const salt = user?.salt || randomBytes(16).toString('hex');
  const hash = await hashPassword(password, salt, 64);
  if (action === 'register') {
    try { await store.add('users', { _id: handle, salt, hash: hash.toString('hex'), profileComplete: false, sharePass: false }); }
    catch (err) { if (err.code === 11000) fail(409, 'That username is taken.'); throw err; }
  } else if (!user || !timingSafeEqual(hash, Buffer.from(user.hash, 'hex'))) fail(401, 'Incorrect username or password.');
  if (user?.banned) {
    await startSession(res,handle,false,user.passwordVersion||0,false,true);
    return privateResponse(res).status(403).json({error:'This account has been banned.',appealOnly:true});
  }
  await startSession(res, handle, req.body.remember === 'on', user?.passwordVersion || 0);
  res.json({ user: handle, needsProfile: action === 'register' || needsProfile(user) });
});

function listing(row) {
  return { id: String(row._id), name: row.name, category: row.category, description: row.description, coverProduct:row.coverProduct,cover:row.cover,story:row.story,contact: row.contact || null, owner: row.owner || null };
}
const shopHandles = shop => [shop.owner, ...(shop.coOwners || [])].filter(Boolean);
function canManage(shop, user) {
  return Boolean(shop && user && (shop.owner === user || shop.coOwners?.includes(user)));
}
function shopSummary(shop, products, owners, viewer) {
  const photos = products.filter(product => product.hasPhoto && availability(product) !== 'Archived');
  const manager = canManage(shop, viewer);
  const team = shop.coOwners || [];
  // Managers need handles to revoke access. Other students see only shared passes.
  const coOwners = team.map(handle => ({ handle, pass: visiblePassSummary(owners.get(handle), viewer) }))
    .filter(member => manager || member.pass);
  return {
    ...listing(shop),
    canManage: manager, coOwnerCount: team.length, coOwners,
    ...(manager && {revision: shop.revision ?? 0}),
    coverProduct: photos.find(product => product._id === shop.coverProduct)?._id || null,
    latestPhoto: photos[0]?._id || null,
    ownerPass: visiblePassSummary(owners.get(shop.owner), viewer),
    products,
  };
}
function productSummary({ photo, moderated, ...product }, saved, owner) {
  const status = availability(product);
  return { ...product, ...(owner && moderated && {moderated:true}), availability: status, saved, hasPhoto: Boolean(product.hasPhoto && (status !== 'Archived' || owner)) };
}
app.get('/api/listings', async (req, res) => {
  const [shops, products] = await Promise.all([store.find('listings'), store.find('products', {}, { photo: 0 })]);
  const [bookmarks, owners] = req.user ? await Promise.all([
    store.find('bookmarks', {user:req.user}),
    passAccounts(shops.flatMap(shopHandles)),
  ]) : [[], new Map()];
  const marks = new Set(bookmarks.map(b=>b.product));
  const managed = new Set(shops.filter(shop => canManage(shop, req.user)).map(shop => shop._id));
  const owns = p => managed.has(p.shop);
  const summaries = products.filter(p=>availability(p)!=='Archived' || owns(p) || marks.has(p._id))
    .map(p=>productSummary(p, marks.has(p._id), owns(p)));
  const byShop = Map.groupBy(summaries.sort(newest), p => p.shop);
  const businesses = shops.sort(newest).map(shop => shopSummary(shop, byShop.get(String(shop._id)) || [], owners, req.user));
  privateResponse(res).json({ categories, demo, businesses });
});
app.get('/api/listings/detail', async (req, res) => {
  const shopId = typeof req.query.shop === 'string' ? req.query.shop : '';
  const productId = typeof req.query.product === 'string' ? req.query.product : '';
  const [linkedProduct] = !shopId && productId ? await store.find('products', { _id: productId }, { photo: 0 }) : [];
  const id = shopId || linkedProduct?.shop;
  const shop = id ? await store.get('listings', id) : null;
  if (!shop) return privateResponse(res).json({ categories, demo, business: null, product: null });
  const owner = canManage(shop, req.user);
  const [products, owners, pending] = await Promise.all([
    linkedProduct ? [linkedProduct] : store.find('products', {
      shop: shop._id, ...(productId ? { _id: productId } : {}),
    }, { photo: 0 }),
    req.user ? passAccounts(shopHandles(shop)) : new Map(),
    owner ? store.pendingOrders([shop._id],req.user,productId) : 0,
  ]);
  const bookmarks = req.user && products.length ? await store.find('bookmarks', {
    user: req.user, product: { $in: products.map(p=>p._id) },
  }) : [];
  const marks = new Set(bookmarks.map(b=>b.product));
  const visible = products.sort(newest)
    .filter(p=>availability(p)!=='Archived' || owner || (p._id === productId && marks.has(p._id)))
    .map(p=>productSummary(p, marks.has(p._id), owner));
  const business = shopSummary(shop, visible, owners, req.user);
  if(owner) business.pendingOrders = pending;
  privateResponse(res).json({ categories, demo, business, product: visible.find(p=>p._id === productId) || null });
});
// Following a topic adds a private shortcut. It leaves the student’s public bio unchanged.
function interestList(account) {
  return categories.filter(name => account?.followedInterests?.includes(name));
}
app.get('/api/interests', (req, res) => {
  privateResponse(res).json({ categories, following: interestList(req.account) });
});
app.post('/api/interests', async (req, res) => {
  const user = signed(req);
  const { category, follow } = req.body || {};
  if (!categories.includes(category) || typeof follow !== 'boolean') fail(400, 'Choose a listed interest.');
  const profile = await store.followInterest(user, category, follow);
  privateResponse(res).json({ categories, following: interestList(profile) });
});

app.get('/api/listings/catalog', async (req, res) => {
  const result = await store.browseCatalog(req.query);
  const sellerCard = row => ({
    id: row._id, name: row.name, category: row.category, description: row.description,
    cover: row.cover, coverProduct: row.coverProduct, latestPhoto: row.latestPhoto, story: row.story,
  });
  const productCard = ({ seller, ...product }) => ({
    _id: product._id, shop: product.shop, name: product.name, price: product.price,
    availability: availability(product), hasPhoto: Boolean(product.hasPhoto), alt: product.alt,
    sellerName: seller.name, category:seller.category,
  });
  const payload = { categories, demo };
  if (result.sellers) payload.sellers = { ...result.sellers, items: result.sellers.items.map(sellerCard) };
  if (result.products) payload.products = { ...result.products, items: result.products.items.map(productCard) };
  if (result.hasShops !== undefined) {
    payload.hasShops = result.hasShops;
    if (result.picks) payload.picks = result.picks.map(p => ({
      ...productCard(p), bestseller: p.units > 0
    }));
    payload.stories = result.stories.map(({ _id, name, category, story, cover, coverProduct, latestPhoto }) =>
      ({ id: _id, name, category, story, cover, coverProduct, latestPhoto }));
    // Support tabs opened before the rotating spotlight was deployed.
    payload.spotlight = payload.stories[Math.floor(Math.random() * payload.stories.length)] || null;
    payload.pickups = result.pickups.map(({ seller, ...product }) => ({
      _id: product._id, shop: product.shop, name: product.name, pickupDate: product.pickupDate, sellerName: seller.name,
    }));
  }
  privateResponse(res).json(payload);
});
// Sellers and admins validate the same shop fields. Each route checks access separately.
async function businessFields(input, shopId) {
  const { name, category, description } = input || {};
  if (!categories.includes(category)) fail(400, 'Choose a listed category.');
  const fields = {name: field(name, 70, 'business name'), category, description: field(description, 240, 'description')};
  if(typeof input.cover === 'string' && input.cover.startsWith('product:')){
    const id=input.cover.slice(8),item=await store.get('products',id);
    if(!item?.hasPhoto || availability(item)==='Archived' || !shopId || item.shop!==shopId) fail(400,'Choose an active product photo from this shop.');
    fields.coverProduct=id;
    fields.cover='';
  } else {
    fields.coverProduct=null;
    if (input.cover && !['art.jpg','food.jpg','fashion.jpg','studio.webp'].includes(input.cover)) fail(400,'Choose a shop cover.');
    fields.cover=input.cover || '';
  }
  fields.story=input.feature==='on' ? field(input.story,240,'maker story') : '';
  if (input.contact !== undefined) {
    fields.contact = '';
    if (input.contact) {
      const url = URL.parse(field(input.contact, 500, 'contact link'));
      if (!url || url.protocol !== 'https:' || url.username || url.password) fail(400,'Enter an HTTPS contact link.');
      fields.contact = url.href;
    }
  }
  return fields;
}
app.post(['/api/listings', '/api/listings/:id/edit'], async (req, res) => {
  const owner = signed(req);
  const fields = await businessFields(req.body || {},req.params.id);
  if (req.params.id) {
    const row = await managedBusiness(req);
    if (req.body.revision !== undefined && req.body.revision !== (row.revision ?? 0)) {
      fail(409, 'Business changed. Refresh before editing again.');
    }
    if(!await store.revise('listings',row,fields))fail(409,'Business changed. Refresh and retry.');
    return res.json(listing({...row, ...fields}));
  }
  const row = await store.add('listings', { owner, ...fields, created: now() });
  res.status(201).json(listing(row));
});
async function managedBusiness(req) {
  const user = signed(req);
  const shop = await store.get('listings',req.params.id);
  if (!shop) fail(404,'Business unavailable.');
  if (!canManage(shop, user)) fail(403,'Only the shop team can do this.');
  return shop;
}
app.post('/api/listings/:id/coowners', async (req,res) => {
  const shop = await managedBusiness(req);
  const {action, handle} = req.body || {};
  const team = shop.coOwners || [];
  if (action !== 'leave' && shop.owner !== req.user) fail(403, 'Only the owner can manage co-owners.');
  if (!['add','remove','leave'].includes(action)) fail(400, 'Choose a team action.');
  const target = action === 'leave' ? req.user : field(handle, 27, 'username').replace(/^@/, '').toLowerCase();
  if (!/^(?:[a-z0-9_]{3,24}|g\.[a-f0-9]{24})$/.test(target)) fail(400, 'Enter the exact username.');
  if (target === shop.owner) fail(400, 'The owner cannot be added or removed.');
  if (action === 'add') {
    if (team.includes(target)) fail(409, 'This student is already a co-owner.');
    if (team.length >= 5) fail(400, 'You can add up to five co-owners.');
    const [account] = await store.find('users', {_id:target}, {provider:1, campusDomain:1});
    if (!account || !campusMember(account,access.domain)) fail(404, 'Check the username and try again.');
  } else if (!team.includes(target)) fail(404, 'Co-owner unavailable.');
  const coOwners = action === 'add' ? [...team,target] : team.filter(member => member !== target);
  if (!await store.revise('listings',shop,{coOwners})) fail(409, 'Shop changed. Refresh and retry.');
  res.json({ok:true});
});
app.post('/api/listings/:id/delete', async (req,res) => {
  const shop = await managedBusiness(req);
  if (shop.owner !== req.user) fail(403, 'Only the owner can delete a business.');
  if (!await store.deleteBusiness(shop._id,req.user)) fail(404,'Business unavailable.');
  res.json({ok:true});
});
app.post('/api/listings/:id/products/:product/delete', async (req,res) => {
  const shop = await managedBusiness(req);
  if (!await store.deleteProduct(shop._id,req.params.product)) fail(404,'Product unavailable.');
  res.json({ok:true});
});
const stockOptions=['Available','Sold out','Archived'];
// Shelf controls only change stock or the shop cover. They never resubmit a product form.
app.post('/api/listings/:id/products/:product/manage', async (req,res) => {
  const shop=await managedBusiness(req);
  const id=req.params.product;
  const [item]=await store.find('products',{_id:id,shop:shop._id},{photo:0});
  if(!item)fail(404,'Product unavailable.');
  if(item.moderated)fail(403,'This product was archived by a moderator.');
  const {action,status,revision}=req.body || {};
  if(revision!==(item.revision ?? 0))fail(409,'This product changed. Refresh and retry.');
  if(action==='stock'){
    if(!stockOptions.includes(status))fail(400,'Choose a stock status.');
    if(availability(item)!==status && !await store.revise('products',item,{availability:status,stockChanged:now()})){
      fail(409,'This product changed. Refresh and retry.');
    }
    if(status==='Archived')await store.clearCover(shop._id,id);
  }else if(action==='feature'){
    if(!item.hasPhoto || availability(item)==='Archived')fail(400,'Choose a visible product with a photo.');
    if(!await store.revise('listings',shop,{coverProduct:id,cover:''}))fail(409,'Shop changed. Refresh and retry.');
    // Deletion, photo removal or moderation can complete while the cover is being saved.
    const [latest]=await store.find('products',{_id:id,shop:shop._id},{hasPhoto:1,availability:1,moderated:1});
    if(!latest?.hasPhoto || latest.moderated || availability(latest)==='Archived'){
      await store.clearCover(shop._id,id);
      fail(409,'This photo is no longer available.');
    }
  }else if(action==='unfeature'){
    await store.clearCover(shop._id,id);
  }else fail(400,'Choose a listing action.');
  res.json({ok:true});
});
app.get('/api/products/:id/image', async (req,res) => {
  privateResponse(res);
  const product = await store.get('products',req.params.id);
  if (!product?.photo) fail(404,'Image unavailable.');
  const shop = await store.get('listings', product.shop);
  if (!shop || (availability(product)==='Archived' && !canManage(shop,req.user))) fail(404, 'Image unavailable.');
  res.type('image/webp').send(Buffer.from(product.photo, 'base64'));
});
app.post(['/api/listings/:id/products','/api/listings/:id/products/:product/edit'], async (req, res) => {
  const shop = await managedBusiness(req);
  const { name, description, price } = req.body || {};
  const previous = req.params.product && await store.get('products',req.params.product);
  if (req.params.product && previous?.shop !== shop._id) fail(404,'Product unavailable.');
  if (previous?.moderated) fail(403,'This product was archived by a moderator and cannot be edited.');
  if(previous && req.body.revision!==undefined && req.body.revision!==(previous.revision ?? 0)){
    fail(409,'This product changed since you opened it. Refresh before editing again.');
  }
  const fields = {name: field(name, 70, 'product name'), description: field(description, 240, 'description'), price: req.body.kind ? '' : field(price, 30, 'price')};
  if(req.body.kind){
    const kind=req.body.kind,amount=kind==='Free'?0:Number(req.body.amount);
    if(!['Fixed','From','Free'].includes(kind)|| (kind!=='Free' && !String(req.body.amount??'').trim()) || !Number.isFinite(amount)||amount<0||amount>1000000) fail(400,'Enter a valid AED amount.');
    Object.assign(fields,{kind,amount:Math.round(amount*100)/100,currency:'AED',price:kind==='Free'?'Free':(kind==='From'?'From ':'')+'AED '+amount.toFixed(2)});
  }
  if(req.body.pickupDate!==undefined){
    if(req.body.pickupDate && !/^\d{4}-\d{2}-\d{2}$/.test(req.body.pickupDate)) fail(400,'Check pickup date.');
    fields.pickupDate=req.body.pickupDate;
  }
  if(req.body.pickup!==undefined) fields.pickup=req.body.pickup?field(req.body.pickup,200,'pickup or turnaround'):'';
  if(previous && availability(previous)!==req.body.availability && req.body.availability) fields.stockChanged=now();
  if (req.body.availability !== undefined) {
    if (!stockOptions.includes(req.body.availability)) fail(400,'Choose a stock status.');
    fields.availability = req.body.availability;
  }
  if (req.body.photo === null) {
    Object.assign(fields,{photo:null,hasPhoto:false,alt:''});
  } else if (req.body.photo) {
    const match = typeof req.body.photo === 'string' && /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(req.body.photo);
    if (!match) fail(400,'Choose a JPEG, PNG or WebP photo.');
    const bytes = Buffer.from(match[2],'base64');
    if (bytes.length > 3 * 1024 * 1024) fail(413,'Choose an image smaller than 3 MB.');
    try {
      const image = sharp(bytes, { limitInputPixels: 25000000 });
      if ((await image.metadata()).format !== match[1]) throw Error();
      // Rotate phone photos before WebP export strips the orientation tag (sharp, n.d.).
      fields.photo = (await image.rotate().resize({width:1100,height:1100,fit:'inside',withoutEnlargement:true}).webp({quality:82}).toBuffer()).toString('base64');
    } catch { fail(400,'Choose a readable JPEG, PNG or WebP photo under 25 megapixels.'); }
    fields.hasPhoto = true;
  }
  if (fields.hasPhoto ?? previous?.hasPhoto) fields.alt = field(req.body.alt,180,'photo description');
  // The owner could have removed this co-owner while the server resized the photo.
  if (shop.owner !== req.user) await managedBusiness(req);
  if (previous) {
    if (!await store.revise('products',previous,fields)) fail(409,'Product changed. Refresh and retry.');
    if (fields.hasPhoto===false || fields.availability==='Archived') await store.clearCover(shop._id,previous._id);
    return res.json({id:previous._id});
  }
  const product = await store.add('products', { shop: shop._id, ...fields, created: now() });
  // A large upload can finish after the seller deletes the shop in another tab.
  if (!await store.get('listings',shop._id)) {
    await store.remove('products',product._id);
    fail(404,'Business unavailable.');
  }
  const {photo, ...summary} = product;
  res.status(201).json(summary);
});

app.get('/api/bookmarks', async (req,res) => {
  const user = signed(req);
  const marks = await store.find('bookmarks',{user},{product:1});
  privateResponse(res).json(marks.map(mark=>mark.product));
});

app.post('/api/products/:id/bookmark', async (req,res) => {
  const user = signed(req), product = req.params.id;
  const key = user + ':' + product;
  if (req.body?.saved === true) {
    const item = await store.get('products',product);
    if (!item || availability(item)==='Archived') fail(404,'Product unavailable.');
    await store.put('bookmarks',key,{user,product});
    if (!await store.get('products',product)) {
      await store.remove('bookmarks',key);
      fail(404,'Product unavailable.');
    }
  }
  else if (req.body?.saved === false) await store.remove('bookmarks',key);
  else fail(400,'Choose a bookmark state.');
  res.json({saved:req.body.saved});
});

// Keep the price the buyer saw, but check the shop’s current team and stock before allowing changes.
function orderAvailability(shop, item) {
  if (!shop?.owner || !item || item.shop !== shop._id) return 'Unavailable';
  return item.moderated ? 'Archived' : availability(item);
}
async function orderViews(orders,user) {
  if (!orders.length) return [];
  const ids = key => ({$in:[...new Set(orders.map(row=>row[key]))]});
  const [shops,items,accounts] = await Promise.all([
    store.find('listings',{_id:ids('shop')},{owner:1,coOwners:1,contact:1}),
    store.find('products',{_id:ids('product')},{shop:1,availability:1,moderated:1,hasPhoto:1}),
    passAccounts(orders.map(row=>row.buyer)),
  ]);
  const byShop = new Map(shops.map(shop=>[shop._id,shop]));
  const byItem = new Map(items.map(item=>[item._id,item]));
  return orders.flatMap(row => {
    const shop = byShop.get(row.shop);
    const buyer = row.buyer === user;
    const seller = !buyer && canManage(shop,user);
    if (!buyer && !seller) return [];
    const item = byItem.get(row.product);
    const stock = orderAvailability(shop,item);
    const productAvailable = stock==='Available' || stock==='Sold out';
    const buyerPass = visiblePassSummary(accounts.get(row.buyer),user);
    const pending = row.status === 'pending', approved = row.status === 'approved';
    return [{
      id:row._id, shop:row.shop, shopName:row.shopName, product:row.product, productName:row.productName,
      price:row.price, quantity:row.quantity, note:row.note, created:row.created, updated:row.updated,
      status:row.status, cancelledBy:row.cancelledBy, contact:shop?.contact || null, buyer:row.buyer,
      buyerName:buyerPass?.display || passDisplay(null,row.buyer), buyerPass,
      availability:stock, shopAvailable:Boolean(shop), productAvailable,
      hasPhoto:productAvailable && Boolean(item?.hasPhoto),
      canRestock:seller && pending && !item?.moderated && (stock==='Archived' || stock==='Sold out'),
      canApprove:seller && pending && stock==='Available', canDecline:seller && pending,
      canCancel:(buyer && pending) || (seller && approved), canComplete:seller && approved,
    }];
  });
}
app.post('/api/listings/:id/products/:product/orders', async (req,res) => {
  const buyer = signed(req);
  const {quantity,note='',revision} = req.body || {};
  if (!Number.isInteger(quantity) || quantity<1 || quantity>99) fail(400,'Choose a quantity from 1 to 99.');
  if (typeof note!=='string' || note.trim().length>300) fail(400,'Use up to 300 characters for the note.');
  const [shop,[item]] = await Promise.all([
    store.get('listings',req.params.id),
    store.find('products',{_id:req.params.product,shop:req.params.id},{photo:0}),
  ]);
  if (canManage(shop,buyer)) fail(403,'You cannot order from your own shop.');
  const stock = orderAvailability(shop,item);
  if (stock==='Sold out') fail(409,'This item has sold out.');
  if (stock!=='Available') fail(404,'This item is unavailable.');
  if (revision!==undefined && revision!==(item.revision ?? 0)) fail(409,'This listing changed. Refresh to see the latest details.');
  const created = now();
  const order = await store.requestOrder({
    buyer, shop:shop._id, shopName:shop.name, product:item._id, productName:item.name,
    price:item.price, quantity, note:note.trim(), created, updated:created,
  });
  if (!order) fail(409,'You already have an open request for this item. Check your orders.');
  const [view] = await orderViews([order],buyer);
  if (view.availability!=='Available') {
    // A seller could have deleted the listing between the stock check and saving this order.
    await store.changeOrder(order,{status:'cancelled',cancelledBy:'shop-removed',updated:now()});
    fail(409,'This listing is no longer available.');
  }
  privateResponse(res).status(201).json(view);
});
app.get('/api/orders', async (req,res) => {
  const user = signed(req);
  const [sent,shops] = await Promise.all([store.find('orders',{buyer:user}),store.managedShops(user)]);
  const incoming = shops.length ? await store.find('orders',{shop:{$in:shops.map(shop=>shop._id)}}) : [];
  const rows = [...sent,...incoming.filter(order=>order.buyer!==user)].sort(newest);
  const orders = await orderViews(rows,user);
  const received = orders.filter(order=>order.buyer!==user);
  privateResponse(res).json({
    sent:orders.filter(order=>order.buyer===user),received,
    ...(shops.length && {shops:shops.map(shop=>({id:shop._id,name:shop.name}))}),
    pendingCount:received.filter(order=>order.status==='pending').length,
  });
});
const orderActions = {
  approve:['canApprove','approved'], decline:['canDecline','declined'],
  cancel:['canCancel','cancelled'], complete:['canComplete','completed'],
};
app.post('/api/orders/:id', async (req,res) => {
  const user = signed(req), action = req.body?.action;
  if (typeof action!=='string' || !Object.hasOwn(orderActions,action)) fail(400,'Choose an order action.');
  const order = await store.get('orders',req.params.id);
  if (!order) fail(404,'Order unavailable.');
  const [view] = await orderViews([order],user);
  if (!view) fail(404,'Order unavailable.');
  const [permission,status] = orderActions[action];
  if (!view[permission]) {
    if (order.buyer===user && action!=='cancel') fail(403,'Only the shop team can do this.');
    if (action==='approve' && view.canDecline) fail(409,'Only an available item can be approved.');
    fail(409,'This action is unavailable. Refresh your orders.');
  }
  const changes = {status,updated:now()};
  if (status==='cancelled') changes.cancelledBy = order.buyer===user ? 'buyer' : 'seller';
  if (!await store.changeOrder(order,changes)) fail(409,'This order changed. Refresh your orders.');
  const [updated] = await orderViews([{...order,...changes}],user);
  if (!updated) fail(404,'Order unavailable.');
  privateResponse(res).json(updated);
});

async function roster(g){
  return g.roster || [...new Set([g.owner,...(await store.find('members',{group:g._id})).map(m=>m.user)])];
}
async function groupFor(req){
  const user=signed(req),g=await store.get('groups',req.params.id);
  if (!g || !(await roster(g)).includes(user)) fail(404,'Group unavailable.');
  return g;
}
const groupInfo=(group,user)=>({id:group._id,name:group.name,isOwner:group.owner===user});
// The dashboard only needs this student's shops, saved items and upcoming plans.
app.get('/api/desk',async(req,res)=>{
  const user=signed(req);
  const [own,marks,groups]=await Promise.all([
    store.managedShops(user),
    store.find('bookmarks',{user},{product:1}),
    store.memberGroups(user),
  ]);
  const group={$in:groups.map(g=>g._id)};
  const [products,plans,declined,pendingOrders]=await Promise.all([
    store.find('products',{_id:{$in:marks.map(m=>m.product)}},{photo:0}),
    store.find('outings',{group},{activity:0,note:0}),
    store.find('rsvps',{group,user,answer:'Declined'},{outing:1}),
    store.pendingOrders(own.map(shop=>shop._id),user),
  ]);
  const shopNames=new Map((await store.find('listings',{_id:{$in:products.map(p=>p.shop)}},{name:1})).map(s=>[s._id,s.name]));
  const ignored=new Set(declined.map(r=>r.outing));
  const time=Date.now();
  const next=plans.filter(p=>!p.pollOpen && !p.cancelled && !ignored.has(p._id) && Date.parse(p.time)>time)
    .sort((a,b)=>Date.parse(a.time)-Date.parse(b.time))[0];
  privateResponse(res).json({
    pendingOrders,
    groups:groups.sort(newest).map(g=>groupInfo(g,user)),
    shops:own.sort(newest).map(s=>({id:s._id,name:s.name,category:s.category,isCoOwner:s.owner!==user})),
    saved:products.filter(p=>shopNames.has(p.shop)).sort(newest).map(p=>({
      _id:p._id,shop:p.shop,name:p.name,price:p.price,availability:availability(p),
      stockChanged:p.stockChanged,hasPhoto:p.hasPhoto && availability(p)!=='Archived',shopName:shopNames.get(p.shop)
    })),
    next:next && {id:next._id,group:next.group,title:next.title,time:next.time,place:next.place},
    polls:plans.filter(p=>p.pollOpen && pollStatus(p,time)==='open' && !p.ballots.some(v=>v.user===user))
      .map(p=>({id:p._id,group:p.group,title:p.title})),
  });
});
app.get('/api/groups',async(req,res)=>{
  const user=signed(req);
  const groups=await store.memberGroups(user);
  res.json(groups.sort(newest).map(group=>groupInfo(group,user)));
});
app.post('/api/groups/:id/rename',async(req,res)=>{
  const group=await groupFor(req);
  if (group.owner!==req.user) fail(403,'Only the group owner can rename this group.');
  const name=field(req.body?.name,60,'group name');
  if (!await store.revise('groups',group,{name})) fail(409,'Group changed. Refresh and retry.');
  res.json(groupInfo({...group,name},req.user));
});
app.post('/api/groups/:id/delete',async(req,res)=>{
  const group=await groupFor(req);
  if (group.owner!==req.user) fail(403,'Only the group owner can delete this group.');
  if (!await store.deleteGroup(group._id,req.user)) fail(409,'Group changed. Refresh and retry.');
  res.json({ok:true});
});

const defaultInviteHours=168;
function newInvite(hours=defaultInviteHours){
  return {code:randomBytes(12).toString('hex'),inviteExpiresAt:new Date(Date.now()+hours*3600000).toISOString()};
}
function inviteStatus(group){
  return {
    active:Boolean(group.code && (!group.inviteExpiresAt || Date.parse(group.inviteExpiresAt)>Date.now())),
    expiresAt:group.inviteExpiresAt || null,
  };
}
async function validInvite(value){
  const code=field(value,24,'invite code').toLowerCase();
  const [group]=await store.find('groups',{code});
  if(!group)fail(404,'This invitation is invalid or has been replaced.');
  if(!inviteStatus(group).active)fail(410,'This invitation expired. Ask the group owner for a new link.');
  return group;
}
app.post('/api/groups/:id/membership',async(req,res)=>{
  const g=await groupFor(req),members=await roster(g), {action,target}=req.body || {};
  if(!members.includes(target)) fail(400,'Choose a group member.');
  if(action==='leave' ? target!==req.user : req.user!==g.owner) fail(403,'Action unavailable.');
  if(!['leave','remove','transfer'].includes(action)||target===g.owner) fail(400,'Transfer ownership before leaving.');
  const changes=action==='transfer'?{owner:target,roster:members}:{roster:members.filter(m=>m!==target)};
  if(inviteStatus(g).active)changes.code=randomBytes(12).toString('hex');
  if(!await store.revise('groups',g,changes)) fail(409,'Group changed. Refresh and retry.');
  res.json({ok:true});
});
app.post('/api/invite-preview',async(req,res)=>{
  const user=signed(req);
  const group=await validInvite(req.body?.code);
  res.json({name:group.name,expiresAt:inviteStatus(group).expiresAt,alreadyMember:(await roster(group)).includes(user)});
});
app.post('/api/groups', async (req, res) => {
  const owner = signed(req);
  const group = await store.add('groups', {
    owner, roster:[owner], name:field(req.body?.name,60,'group name'), created:now(), ...newInvite(),
  });
  res.status(201).json(groupInfo(group,owner));
});
app.post('/api/groups/join', async (req, res) => {
  const user = signed(req);
  const group=await validInvite(req.body?.code);
  const members=await roster(group);
  if (!members.includes(user) && !await store.revise('groups',group,{roster:[...members,user]})) fail(409,'Group changed. Retry joining.');
  res.json(groupInfo(group,user));
});

// Record who made each change. The current organiser may take over someone else's plan.
function eventLine(actor,kind,text){return {id:randomBytes(12).toString('hex'),actor,kind,text,at:now()};}
function appendActivity(plan,actor,kind,text){
  return [...(plan.activity || []),eventLine(actor,kind,text)];
}
function eventSummary(group,row,event,id=event.id){
  const groupUrl='/groups?id='+encodeURIComponent(group._id);
  const subject=encodeURIComponent(row._id);
  const href=row.pollOpen?groupUrl+'#poll-'+subject:groupUrl+'&outing='+subject;
  return {
    id,
    kind:event.kind || 'outing-updated',
    text:event.text,at:event.at,groupId:group._id,groupName:group.name,href,
  };
}
function eventRows(group,row){
  return (row.activity || []).map((event,index)=>eventSummary(group,row,event,event.id || row._id+':'+index));
}
registerInvitations({
  app,store,signed,field,fail,groupFor,roster,inviteStatus,groupInfo,now,privateResponse,
  passAccounts,visiblePassSummary,canInvite:account=>campusMember(account,access.domain),
});
registerNotifications({app,store,signed,fail,privateResponse,now});

app.get('/api/activity',async(req,res)=>{
  const user=signed(req);
  const limit=req.query.limit===undefined?20:Number(req.query.limit);
  if(!Number.isInteger(limit) || limit<1 || limit>50)fail(400,'Choose 1 to 50 updates per page.');
  const before=req.query.before;
  if(before!==undefined && (typeof before!=='string' || !before.length || before.length>90)){
    fail(400,'The update list changed. Refresh it to continue.');
  }
  const groups=await store.memberGroups(user);
  const groupById=new Map(groups.map(group=>[group._id,group]));
  const page=await store.activityPage([...groupById.keys()],{user,seen:req.account?.seen || '',before,limit:limit+1});
  if(!page)fail(400,'The update list changed. Refresh it to continue.');
  const events=page.events.slice(0,limit);
  res.json({
    events:events.map(row=>({...eventSummary(groupById.get(row.group),row,row),read:row.read})),
    unreadCount:page.unreadCount,
    nextCursor:page.events.length>limit?events.at(-1).id:null,
  });
});
app.post('/api/activity/read',async(req,res)=>{
  const user=signed(req),ids=req.body?.ids;
  if(!Array.isArray(ids) || ids.length>50 || ids.some(id=>typeof id!=='string' || !id.length || id.length>90)) {
    fail(400,'Choose up to 50 updates to mark as read.');
  }
  const groups=await store.memberGroups(user);
  const result=await store.markActivityRead(groups.map(group=>group._id),{user,seen:req.account?.seen || '',ids});
  res.json({ok:true,...result});
});

function pollIsExpired(option,at=Date.now()){return Date.parse(option.time)<=at;}
function pollStatus(poll,at=Date.now()){
  if(poll.pollClosed)return 'closed';
  return poll.options.every(option=>pollIsExpired(option,at))?'expired':'open';
}
function canTakeOver(group,row,user,members){
  return group.owner===user && !members.includes(row.owner);
}
async function takeOverPlan(group,row,user){
  if(group.owner!==user)fail(403,'Only the group owner can take over a plan.');
  if(row.owner===user)return;
  if(!canTakeOver(group,row,user,await roster(group)))fail(409,'The organiser is still in this group.');
  const kind=row.pollOpen?'poll-taken-over':'outing-taken-over';
  const activity=appendActivity(row,user,kind,'@'+user+' took over '+row.title);
  if(!await store.revise('outings',row,{owner:user,activity}))fail(409,'The plan changed. Refresh and retry.');
}
app.get('/api/groups/:id', async (req, res) => {
  const group = await groupFor(req);
  const query = { group: group._id };
  const [rows, replies, handles] = await Promise.all([
    store.find('outings', query), store.find('rsvps', query), roster(group),
  ]);
  const current = new Set(handles);
  const outings = rows.map(row=>row.pollOpen ? {...row,ballots:row.ballots.filter(v=>current.has(v.user))} : row);
  const accounts = await passAccounts(handles);
  const profiles = Object.fromEntries(handles.map(handle => [handle, passDisplay(accounts.get(handle), handle)]));
  const passes = Object.fromEntries(handles.map(handle => [handle, visiblePassSummary(accounts.get(handle), req.user)]));
  const isOwner=group.owner===req.user,invite=inviteStatus(group),at=Date.now();
  privateResponse(res).json({ ...groupInfo(group,req.user), owner:group.owner, profiles, passes, invite:isOwner?invite:undefined,
    code:isOwner && invite.active ? group.code : undefined,
    members:handles, activity:outings.flatMap(row=>eventRows(group,row)).sort(compareActivity), polls: outings.filter(o=>o.pollOpen).map(o=>{
      const status=pollStatus(o,at),totals=pollTotals(o);
      const highest=Math.max(0,...totals.filter((_,i)=>!pollIsExpired(o.options[i],at)));
      const ballot=o.ballots.find(v=>v.user===req.user);
      return {
        id:o._id,title:o.title,owner:o.owner,product:o.product,status,
        canTakeOver:canTakeOver(group,o,req.user,handles),
        options:o.options.map((option,i)=>{
          const expired=pollIsExpired(option,at);
          return {...option,expired,canConfirm:req.user===o.owner && status==='open' && !expired && highest>0 && totals[i]===highest};
        }),
        mine:ballot?.choice,answers:ballot?.answers || {},
        maybe:o.options.map((_,i)=>o.ballots.filter(v=>v.answers?.[i]==='Maybe').length),totals,
      };
    }), outings: outings.filter(o=>!o.pollOpen).sort((a,b) => a.time.localeCompare(b.time)).map(o => ({
    ...o,ballots:undefined,options:undefined,activity:undefined,
    canTakeOver:!o.cancelled && Date.parse(o.time)>at && canTakeOver(group,o,req.user,handles),
    replies:replies.filter(r=>r.outing===o._id && current.has(r.user)),
  })) });
});
function pollTotals(o){return o.options.map((_,i)=>o.ballots.filter(v=>v.answers?v.answers[i]==='Works':v.choice===i).length);}
function pollOption(option) {
  const place = field(option?.place,140,'meeting place');
  const date = new Date(field(option?.time,32,'date'));
  if (!Number.isFinite(+date) || +date<=Date.now()) fail(400,'Choose future dates for the poll.');
  return {place,time:date.toISOString()};
}
function pollOptions(candidate){
  if(!Array.isArray(candidate) || ![2,3].includes(candidate.length))fail(400,'Add two or three options.');
  const options=candidate.map(pollOption);
  if(new Set(options.map(option=>option.place.toLowerCase()+option.time)).size!==options.length) {
    fail(400,'Give each option a different place or time.');
  }
  return options;
}
app.post('/api/groups/:id/polls', async(req,res)=>{
  const group=await groupFor(req);
  const title=field(req.body?.title,80,'outing name');
  const poll=await store.add('outings',{
    group:group._id,owner:req.user,title,product:req.body?.product?field(req.body.product,80,'product'):null,
    options:pollOptions(req.body?.options),ballots:[],pollOpen:true,revision:0,
    activity:[eventLine(req.user,'poll-opened',title+' opened for voting')],
  });
  res.status(201).json({id:poll._id});
});
app.post('/api/groups/:id/polls/:poll/:action', async(req,res)=>{
  const group=await groupFor(req);
  const row=await store.get('outings',req.params.poll);
  if (!row || row.group!==group._id) fail(404,'Poll unavailable.');
  if (!row.pollOpen) fail(409,'This plan is already confirmed.');
  const action=req.params.action;
  if(action==='takeover'){
    await takeOverPlan(group,row,req.user);
    return res.json({ok:true});
  }
  if(action==='close' || action==='reschedule'){
    if(row.owner!==req.user)fail(403,'Only the organiser can change the poll schedule.');
    if(action==='close' && row.pollClosed)return res.json({ok:true});
    const changes=action==='close'?{pollClosed:true}:{pollClosed:false,ballots:[],options:pollOptions(req.body?.options)};
    if(action==='reschedule' && !row.pollClosed && row.options.length===changes.options.length &&
      changes.options.every((option,i)=>option.place===row.options[i].place && option.time===row.options[i].time)){
      return res.json({ok:true});
    }
    const activity=action==='close'?appendActivity(row,req.user,'poll-closed',row.title+' closed'):
      appendActivity(row,req.user,'poll-rescheduled',row.title+' has new times to vote on');
    if(!await store.revise('outings',row,{...changes,activity})) {
      fail(409,'The poll changed. Refresh and retry.');
    }
    return res.json({ok:true});
  }
  if(action!=='vote' && action!=='confirm')fail(404,'Action unavailable.');
  if(row.pollClosed)fail(409,'This poll is closed.');
  const choice=req.body?.choice;
  if (!Number.isInteger(choice) || !row.options[choice]) fail(400,'Select a proposal.');
  const at=Date.now();
  if(pollIsExpired(row.options[choice],at))fail(409,'This proposed time has passed.');
  let changes;
  if (action==='vote') {
    const answer=req.body.answer || 'Works';
    if(!['Works','Maybe','Cannot'].includes(answer)) fail(400,'Choose availability.');
    const old=row.ballots.find(v=>v.user===req.user);
    const answers={...(old?.answers || (old?{[old.choice]:'Works'}:{})),[choice]:answer};
    changes={ballots:[...row.ballots.filter(v=>v.user!==req.user),{user:req.user,choice,answers}]};
  } else {
    if (row.owner!==req.user) fail(403,'Only the organiser can confirm the plan.');
    const current=new Set(await roster(group));
    const counts=pollTotals({...row,ballots:row.ballots.filter(v=>current.has(v.user))});
    const available=counts.filter((_,i)=>!pollIsExpired(row.options[i],at));
    if (!counts[choice] || counts[choice]!==Math.max(...available)) fail(409,'Confirm a leading future option with at least one vote.');
    const activity=appendActivity(row,req.user,'outing-confirmed',row.title+' confirmed at '+row.options[choice].place);
    changes={...pollOption(row.options[choice]),pollOpen:false,ballots:[],activity};
  }
  if (!await store.revise('outings',row,changes)) fail(409,'The poll just changed. Refresh and try again.');
  res.json({ok:true});
});
async function groupOuting(req){
  const group=await groupFor(req);
  const outing=await store.get('outings',req.params.outing);
  if (!outing || outing.group!==group._id) fail(404,'Outing unavailable.');
  return {group,outing};
}
app.post('/api/groups/:id/outings/:outing/cancel',async(req,res)=>{
  const {outing: row}=await groupOuting(req);
  if (row.pollOpen) fail(404,'Outing unavailable.');
  if (row.owner!==req.user) fail(403,'Only the organiser can cancel.');
  if(row.cancelled)return res.json({cancelled:true});
  const activity=appendActivity(row,req.user,'outing-cancelled',row.title+' cancelled');
  if (!await store.revise('outings',row,{cancelled:true,activity})) fail(409,'Plan changed. Refresh and retry.');
  res.json({cancelled:true});
});
app.post('/api/groups/:id/outings/:outing/takeover',async(req,res)=>{
  const {group,outing: row}=await groupOuting(req);
  if(row.pollOpen)fail(404,'Outing unavailable.');
  if(row.cancelled || Date.parse(row.time)<=Date.now())fail(409,'This outing is no longer upcoming.');
  await takeOverPlan(group,row,req.user);
  res.json({ok:true});
});
app.post('/api/groups/:id/rotate', async (req,res) => {
  const group = await groupFor(req);
  if (group.owner !== req.user) fail(403,'Only the group creator can replace invitations.');
  const hours=req.body?.ttlHours ?? defaultInviteHours;
  if(!Number.isInteger(hours) || hours<1 || hours>720)fail(400,'Set an invitation lifetime between 1 and 720 hours.');
  const replacement=newInvite(hours);
  if(!await store.revise('groups',group,replacement))fail(409,'The group changed. Refresh and retry.');
  res.json({code:replacement.code,invite:inviteStatus(replacement)});
});
app.post('/api/groups/:id/invite/revoke',async(req,res)=>{
  const group=await groupFor(req);
  if(group.owner!==req.user)fail(403,'Only the group owner can revoke invitations.');
  const disabled={code:null,inviteExpiresAt:null};
  if(group.code && !await store.revise('groups',group,disabled))fail(409,'The group changed. Refresh and retry.');
  res.json({invite:inviteStatus(disabled)});
});
app.post(['/api/groups/:id/outings','/api/groups/:id/outings/:outing/edit'], async (req, res) => {
  const group = await groupFor(req);
  const { title, place, time } = req.body || {};
  const date = new Date(field(time, 32, 'date'));
  if (!Number.isFinite(+date) || +date <= Date.now()) fail(400, 'Choose a future date and time.');
  const fields = { note:req.body.note?field(req.body.note,200,'meeting note'):'',title: field(title, 80, 'outing name'), place: field(place, 140, 'meeting place'), time: date.toISOString() };
  if (req.params.outing) {
    const outing = await store.get('outings',req.params.outing);
    if (outing?.group !== group._id || outing.owner !== req.user) fail(403,'Only the organiser can edit this outing.');
    if (outing.cancelled || outing.pollOpen) fail(409,'This outing cannot be edited.');
    if(Object.entries(fields).every(([key,value])=>(outing[key] || '')===value))return res.json(outing);
    const change=outing.place!==fields.place?' · '+outing.place+' → '+fields.place:'';
    const activity=appendActivity(outing,req.user,'outing-updated',fields.title+' updated by @'+req.user+change);
    if (!await store.revise('outings',outing,{...fields,activity})) fail(409,'Plan changed. Refresh and retry.');
    return res.json({...outing,...fields});
  }
  const activity=[eventLine(req.user,'outing-created',fields.title+' planned at '+fields.place)];
  const outing = await store.add('outings', { group: group._id, owner: req.user, ...fields, activity });
  res.status(201).json(outing);
});
app.post('/api/groups/:id/outings/:outing/rsvp', async (req, res) => {
  const { group, outing } = await groupOuting(req);
  if (outing.cancelled || outing.pollOpen || Date.parse(outing.time)<=Date.now()) fail(409,'RSVP is closed.');
  const answer = req.body?.answer;
  if (!['Going', 'Maybe', 'Declined'].includes(answer)) fail(400, 'Choose an RSVP.');
  await store.put('rsvps', outing._id + ':' + req.user, { group: group._id, outing: outing._id, user: req.user, answer });
  res.json({ answer });
});
function moderator(user){return Boolean(user && ((demo && user==='maker') || (process.env.MODERATOR_HANDLES || '').split(',').map(x=>x.trim()).includes(user)));}

const profileImages = {
  avatar: { width: 384, height: 384, label: 'profile photo' },
  cover: { width: 1440, height: 520, label: 'cover photo' },
};

function privateResponse(res) {
  return res.set('Cache-Control', 'private, no-store').vary('Cookie');
}

function profileImageUrl(account, asset, path) {
  if (!account[asset]) return null;
  const version = account[`${asset}Version`];
  return `${path}/${asset}${version ? `?v=${encodeURIComponent(version)}` : ''}`;
}

const profileText = value => typeof value === 'string' ? value : '';

function passDisplay(account, handle) {
  const display = profileText(account?.display).trim();
  if (handle.startsWith('g.') && (!display || display.toLowerCase() === handle)) return 'Campus member';
  return display || handle;
}

function passPath(account) {
  return `/api/passes/${encodeURIComponent(account._id)}`;
}

function passSummary(account) {
  return {
    handle: account._id,
    display: passDisplay(account, account._id),
    avatarUrl: profileImageUrl(account, 'avatar', passPath(account)),
  };
}

function canReadPass(account, viewer) {
  return Boolean(account && !account.banned && viewer && (account._id === viewer || (account.sharePass === true && !account.passHidden)));
}

function visiblePassSummary(account, viewer) {
  return canReadPass(account, viewer) ? passSummary(account) : null;
}

async function hiddenPasses(handles) {
  const holds = await store.find('reports', { kind: 'pass', status: 'Hidden', pass: { $in: handles } }, { pass: 1 });
  return new Set(holds.map(report => report.pass));
}

async function passWithVisibility(account) {
  if (!account) return null;
  const hidden = await hiddenPasses([account._id]);
  return { ...account, passHidden: hidden.has(account._id) };
}

async function passAccounts(handles) {
  if (!handles.length) return new Map();
  const unique = [...new Set(handles)];
  const [accounts, hidden] = await Promise.all([
    store.find('users', { _id: { $in: unique } }, { display: 1, banned: 1, sharePass: 1, avatar: 1, avatarVersion: 1 }),
    hiddenPasses(unique),
  ]);
  return new Map(accounts.map(account => [account._id, { ...account, passHidden: hidden.has(account._id) }]));
}

async function readablePass(req, handle = req.params.handle) {
  const viewer = signed(req);
  const account = await passWithVisibility(handle === viewer ? req.account : await store.get('users', handle));
  if (!canReadPass(account, viewer)) fail(404, 'Campus pass unavailable.');
  return account;
}

function sendProfileImage(res, account, asset) {
  if (!account[asset]) fail(404, 'Image unavailable.');
  res.type('image/webp').send(Buffer.from(account[asset], 'base64'));
}

async function profile(user) {
  const account = await passWithVisibility(user);
  return {
    display: account.display || '',
    interest: account.interest || '',
    bio: account.bio || '',
    course: account.course || '',
    avatarUrl: profileImageUrl(account, 'avatar', '/api/profile'),
    coverUrl: profileImageUrl(account, 'cover', '/api/profile'),
    sharePass: account.sharePass === true,
    passHidden: account.passHidden,
    moderator: moderator(account._id),
    recovery: Boolean(account.recoveryHash),
    seen: account.seen || '',
    needsProfile: needsProfile(account)
  };
}
function optionalProfileField(value, max, label) {
  return value === null || (typeof value === 'string' && !value.trim()) ? '' : field(value, max, label);
}
async function profileImage(asset, value) {
  const version = `${asset}Version`;
  if (value === null) return { [asset]: null, [version]: null };
  const image = await resizedWebp(value, profileImages[asset]);
  return { [asset]: image, [version]: randomBytes(8).toString('hex') };
}
async function resizedWebp(value, {width, height, label, limitMB = 3, fit = 'cover'}) {
  const match = typeof value === 'string' && /^data:image\/(jpeg|png|webp);base64,([a-z0-9+/]+={0,2})$/i.exec(value);
  if (!match || match[2].length % 4 !== 0) fail(400, `Choose a JPEG, PNG or WebP ${label}.`);
  const bytes = Buffer.from(match[2], 'base64');
  if (bytes.length > limitMB * 1024 * 1024) fail(413, `Choose a ${label} of ${limitMB} MB or less.`);
  try {
    const image = sharp(bytes, { limitInputPixels: 25000000 });
    if ((await image.metadata()).format !== match[1].toLowerCase()) throw new Error('Image format does not match.');
    const resized = await image.autoOrient().resize(width, height, { fit, withoutEnlargement: fit === 'inside' }).webp({ quality: 82 }).toBuffer();
    return resized.toString('base64');
  } catch {
    fail(400, `Choose a readable JPEG, PNG or WebP ${label} under 25 megapixels.`);
  }
}

async function canvasTarget(req, write = false) {
  const {type, id} = req.params;
  const owner = write ? signed(req) : null;
  if (type === 'profile') {
    if (write && id !== owner) fail(403, 'Only the profile owner can edit this canvas.');
    if (!write) await readablePass(req, id);
  } else if (type === 'shop') {
    const shop = await store.get('listings', id);
    if (!shop) fail(404, 'Shop unavailable.');
    if (write && !canManage(shop,owner)) fail(403, 'Only the shop team can edit this canvas.');
  } else {
    fail(404, 'Canvas unavailable.');
  }
  return {key: `${type}:${id}`, path: `/api/canvas/${type}/${encodeURIComponent(id)}`};
}

const stickerPresets = new Set(['spark', 'star', 'heart', 'burst', 'image', 'title']);
const canvasBackground = {width: 1440, height: 960, label: 'canvas background', limitMB: 2, fit: 'inside'};
const canvasSticker = {width: 560, height: 560, label: 'sticker image', limitMB: 1, fit: 'inside'};
const roundCanvas = number => Math.round(number * 100) / 100;

function canvasSummary(canvas, path) {
  const revision = canvas?.revision || 0;
  const imageUrl = name => `${path}/image/${name}?v=${revision}`;
  return {
    revision,
    ...(canvas?.theme && {theme: canvas.theme}),
    ...(canvas?.font && {font: canvas.font}),
    ...(canvas?.position && {position: canvas.position}),
    ...(canvas?.detailsFirst && {detailsFirst:true}),
    color: canvas?.color || null,
    backgroundUrl: canvas?.background ? imageUrl('background') : null,
    stickers: (canvas?.stickers || []).map(({image, ...sticker}) => ({
      ...sticker,
      imageUrl: image ? imageUrl('sticker-' + sticker.id) : null,
    })),
  };
}

async function canvasChanges(body, current, type) {
  const { color, background, stickers } = body || {};
  // Legacy clients omit these keys. Keep the saved style until the owner changes it.
  const {theme = current?.theme || 'plain', font = current?.font || 'default',
    position = current?.position || 'middle', detailsFirst = current?.detailsFirst ?? false} = body || {};
  if (typeof detailsFirst !== 'boolean' || !['plain','press','studio','night'].includes(theme)
    || (!['default','serif','sans','mono'].includes(font) && !(type==='shop' && font==='young'))
    || !['top','middle','bottom'].includes(position)) {
    fail(400, 'Choose a page style and layout from the editor.');
  }
  if (color !== null && (typeof color !== 'string' || !/^#[a-f\d]{6}$/i.test(color))) {
    fail(400, 'Choose a canvas colour.');
  }
  if (!Array.isArray(stickers) || stickers.length > 6) fail(400, 'Use up to six stickers.');
  const previous = new Map((current?.stickers || []).map(sticker => [sticker.id, sticker]));
  const ids = new Set();
  const layout = [];
  for (const sticker of stickers) {
    const {id, preset, image, x, y, size, angle = 0} = sticker || {};
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(id) || ids.has(id) || !stickerPresets.has(preset)) {
      fail(400, 'Check the stickers on your canvas.');
    }
    if (![x,y,size,angle].every(Number.isFinite) || Math.abs(angle) > 180 || x < 0 || x > 100 || y < 0 || y > 100 || size < 6 || size > 40) {
      fail(400, 'Keep sticker positions and sizes within the canvas controls.');
    }
    ids.add(id);
    const saved = {id, preset, x: roundCanvas(x), y: roundCanvas(y), size: roundCanvas(size), angle: roundCanvas(angle)};
    if (preset === 'image') {
      saved.image = image === undefined ? previous.get(id)?.image : await resizedWebp(image, canvasSticker);
      if (!saved.image) fail(400, 'Choose an image for this sticker.');
    }
    layout.push(saved);
  }
  return {
    theme, font, position, detailsFirst,
    color: color?.toUpperCase() || null,
    background: background === undefined ? current?.background || null
      : background === null ? null : await resizedWebp(background, canvasBackground),
    stickers: layout,
  };
}

app.get('/api/canvas/:type/:id', async (req, res) => {
  privateResponse(res);
  const {key, path} = await canvasTarget(req);
  res.json(canvasSummary(await store.get('canvases', key), path));
});
app.get('/api/canvas/:type/:id/image/:asset', async (req, res) => {
  privateResponse(res);
  const {key} = await canvasTarget(req);
  const canvas = await store.get('canvases', key);
  const {asset} = req.params;
  const image = asset === 'background' ? canvas?.background
    : asset.startsWith('sticker-') ? canvas?.stickers?.find(sticker => sticker.id === asset.slice(8))?.image : null;
  if (!image) fail(404, 'Image unavailable.');
  res.type('image/webp').send(Buffer.from(image, 'base64'));
});
app.post('/api/canvas/:type/:id', async (req, res) => {
  const {key, path} = req.canvasPage;
  const current = await store.get('canvases', key);
  const revision = req.body?.revision;
  if (!Number.isSafeInteger(revision) || revision < 0) fail(400, 'Reload this canvas before saving.');
  if (revision !== (current?.revision || 0)) fail(409, 'This canvas changed. Reload it before saving again.');
  const fields = await canvasChanges(req.body, current, req.params.type);
  // Recheck after the upload, before committing background or sticker changes.
  if (req.params.type === 'shop') await managedBusiness(req);
  if (current) {
    if (!await store.revise('canvases', current, fields)) fail(409, 'This canvas changed. Reload it before saving again.');
  } else {
    try { await store.add('canvases', { _id: key, ...fields, revision: 1 }); }
    catch (error) {
      if (error.code === 11000) fail(409, 'This canvas changed. Reload it before saving again.');
      throw error;
    }
  }
  res.json(canvasSummary({...fields, revision: revision + 1}, path));
});

app.get('/api/profile', async (req, res) => {
  privateResponse(res);
  signed(req);
  res.json(await profile(req.account));
});
for (const asset of Object.keys(profileImages)) {
  app.get(`/api/profile/${asset}`, (req, res) => {
    privateResponse(res);
    signed(req);
    sendProfileImage(res, req.account, asset);
  });
}
app.get('/api/passes/:handle', async (req, res) => {
  privateResponse(res);
  const account = await readablePass(req);
  res.json({
    ...passSummary(account),
    course: profileText(account.course),
    interest: profileText(account.interest),
    bio: profileText(account.bio),
    coverUrl: profileImageUrl(account, 'cover', passPath(account)),
    ...(account._id === req.user && { passHidden: account.passHidden }),
  });
});
app.get('/api/passes/:handle/:asset', async (req, res) => {
  privateResponse(res);
  const account = await readablePass(req);
  const { asset } = req.params;
  if (!Object.hasOwn(profileImages, asset)) fail(404, 'Image unavailable.');
  sendProfileImage(res, account, asset);
});
app.post('/api/profile', async (req, res) => {
  privateResponse(res);
  const user = signed(req);
  const { display, interest, bio, course, avatar, cover, sharePass, seen } = req.body || {};
  if (seen) {
    const fields = { seen: now() };
    await store.update('users', user, fields);
    return res.json(fields);
  }
  const fields = {};
  if (display !== undefined) fields.display = field(display, 40, 'display name');
  if (interest !== undefined) fields.interest = optionalProfileField(interest, 60, 'interest');
  if (bio !== undefined) fields.bio = optionalProfileField(bio, bio===req.account.bio ? 160 : 50, 'bio');
  if (course !== undefined) fields.course = optionalProfileField(course, 70, 'course');
  if (sharePass !== undefined) {
    if (typeof sharePass !== 'boolean') fail(400, 'Choose whether to share your campus pass.');
    fields.sharePass = sharePass;
  }
  if (avatar !== undefined) Object.assign(fields, await profileImage('avatar', avatar));
  if (cover !== undefined) Object.assign(fields, await profileImage('cover', cover));
  if (!Object.keys(fields).length) fail(400, 'Enter a profile detail to save.');
  await store.update('users', user, { ...fields, profileComplete: true });
  res.json(await profile(await store.get('users', user)));
});
app.post('/api/profile/skip', async (req, res) => {
  privateResponse(res);
  const user = signed(req);
  await store.update('users', user, { profileComplete: true });
  res.json(await profile(await store.get('users', user)));
});

async function filePassReport(user, handle, reason) {
  if (handle === user) fail(400, 'You can only report another student’s pass.');
  const account = await passWithVisibility(await store.get('users', handle));
  if (!canReadPass(account, user)) fail(404, 'Campus pass unavailable.');

  const id = 'pass:' + handle + ':' + user;
  const fields = { name: passDisplay(account, handle), reason, created: now(), status: 'Open' };
  try {
    await store.add('reports', { _id: id, kind: 'pass', pass: handle, user, ...fields });
  } catch (error) {
    if (error.code !== 11000) throw error;
    const existing = await store.get('reports', id);
    if (existing.status === 'Open') return;
    if (existing.status !== 'Resolved' || !await store.revise('reports', existing, fields)) {
      fail(409, 'This report changed. Refresh the campus pass and try again.');
    }
  }
}

app.post('/api/reports', async (req, res) => {
  privateResponse(res);
  const user = signed(req);
  const { pass, product, shop:shopId, reason: input } = req.body || {};
  if ([pass,product,shopId].filter(value=>value!==undefined).length!==1) fail(400, 'Choose one report target.');
  const reason = field(input, 200, 'reason');
  if (pass !== undefined) {
    await filePassReport(user, field(pass, 26, 'campus pass'), reason);
  } else {
    const item = typeof product === 'string' && await store.get('products', product);
    if (product !== undefined && (!item || availability(item)==='Archived')) fail(404, 'Listing unavailable.');
    const id = item ? item.shop : shopId;
    const shop = typeof id === 'string' && await store.get('listings', id);
    if (!shop) fail(404,'Business unavailable.');
    if (canManage(shop,user)) fail(400,'You can only report another seller.');
    const reportId = (item ? item._id : 'shop:' + shop._id) + ':' + user;
    const fields = {
      kind: item ? 'product' : 'shop', ...(item && {product:item._id}),
      shop:shop._id, owner:shop.owner, shopName:shop.name, name:item ? item.name : shop.name,
      user, reason, status:'Open', created:now(), resolution:null,
    };
    try { await store.add('reports',{_id:reportId,...fields}); }
    catch (error) {
      if (error.code !== 11000) throw error;
      const existing = await store.get('reports',reportId);
      if (existing.status !== 'Open' && !await store.revise('reports',existing,fields)) {
        fail(409,'This report changed. Please try again.');
      }
    }
  }
  res.json({ ok: true });
});

registerAppeals(app,{store,signed,field,fail,now,privateResponse,passDisplay});
registerDashboard(app,{store,signed,field,fail,now,privateResponse,passDisplay,hiddenPasses,businessFields,listing});
registerAdminActions(app,{store,signed,field,fail,now,privateResponse});
app.get('/api/reports', async (req, res) => {
  privateResponse(res);
  const actor = signed(req);
  if (req.admin) {
    const reports = await store.find('reports', req.query.history === '1' ? {} : {status:'Open'});
    return res.json(await reportTargets(store,reports.sort(newest),actor,passDisplay));
  }
  if (!moderator(actor)) fail(403, 'Moderator access required.');
  const [open, passReports] = await Promise.all([
    store.find('reports', { status: 'Open' }),
    req.query.history === '1' ? store.find('reports', { kind: 'pass' }) : null,
  ]);
  const reports = passReports ? [...open.filter(report => report.kind !== 'pass'), ...passReports] : open;
  res.json(reports.sort(newest));
});

app.post('/api/reports/:id/resolve', async (req, res) => {
  privateResponse(res);
  const actor = signed(req);
  if (!req.admin && !moderator(actor)) fail(403, 'Moderator access required.');
  const report = await store.get('reports', req.params.id);
  if (!report) fail(404, 'Report unavailable.');

  if (report.kind === 'pass') {
    const { action, reason: input, revision } = req.body || {};
    const actions = { Open: ['dismiss', 'hide'], Hidden: ['restore'] };
    if (!actions[report.status]?.includes(action) || (revision !== undefined && revision !== (report.revision ?? 0))) {
      fail(409, 'This report changed. Refresh the queue and try again.');
    }
    const reason = field(input, 200, 'review reason');
    const decisions = [...(report.decisions || []), { action, reason, actor, at: now(), reportedReason: report.reason }];
    const status = action === 'hide' ? 'Hidden' : 'Resolved';
    if (!await store.revise('reports', report, { status, decisions })) fail(409, 'This report changed. Refresh the queue and try again.');
    return res.json({ ok: true, report: { ...report, status, decisions, revision: (report.revision ?? 0) + 1 } });
  }

  const { archive, revision } = req.body || {};
  if (typeof archive !== 'boolean' || (archive && !report.product)) fail(400, 'Choose a valid review action.');
  if (revision !== undefined && revision !== (report.revision ?? 0)) fail(409,'Refresh this report.');
  if (report.status !== 'Open') fail(409, 'This report has already been reviewed.');
  const action = archive ? 'archive' : 'dismiss';
  const reason = req.body.reason ? field(req.body.reason,200,'review reason') : '';
  const decision={actor,action,reason,at:now(),reportedReason:report.reason};
  if (archive) {
    const item=await store.get('products',report.product);
    if (!item || item.shop!==report.shop || availability(item)==='Archived') fail(409,'Listing changed. Refresh before archiving.');
    if (!reason) decision.reason='A moderator archived this listing after reviewing a report. You can request another review.';
    await store.moderateListing(item,{availability:'Archived',moderated:true,previousStock:availability(item),stockChanged:decision.at},decision,report);
    return res.json({ok:true});
  }
  const decisions = [...(report.decisions || []),decision];
  if (!await store.revise('reports', report, {status:'Resolved',resolution:action,decisions})) fail(409,'Refresh this report.');
  res.json({ ok: true });
});
app.use('/api', (err, req, res, next) => {
  const status = err.status || 503;
  res.status(status).json({ error: status < 500 ? err.message : 'Could not complete the request. Please try again.' });
});
app.use(compression());
app.use('/chunks',express.static(fileURLToPath(new URL('./public/chunks/',import.meta.url)),{immutable:true,maxAge:'1y'}));
app.use(express.static(fileURLToPath(new URL('./public/', import.meta.url))));
app.get('/groups', (_req, res) => res.redirect('/?section=shopping'));
app.get(['/login','/register','/account','/welcome','/pass','/pass/:handle'], (req, res) => res.sendFile(fileURLToPath(new URL('./public/index.html', import.meta.url))));
const server = app.listen(Number(process.env.PORT || 0), process.env.HOST || '127.0.0.1', error => {
  if (error) { console.error(error.message); process.exit(1); }
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  console.log('Open ' + url + ' and keep this terminal open.');
  if (process.platform === 'win32' && !process.env.NO_BROWSER) {
    const browser = spawn('explorer.exe', [url], { detached: true, stdio: 'ignore' });
    browser.on('error', () => console.log('Open the address above in your browser.'));
    browser.unref();
  }
});
