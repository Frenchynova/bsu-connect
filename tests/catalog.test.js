import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import sharp from 'sharp';
import { browseCatalog } from '../catalog.js';

test('service prices sort across ties and keep unpriced offers last', async () => {
  const listings = [{_id:'a', name:'Studio', category:'Services'}, {_id:'b', name:'Other', category:'Services'}];
  const products = Array.from({length:28}, (_,i) => ({
    _id:String(i).padStart(2,'0'), shop:'a', name:'Portrait',
    ...(i < 14 ? {currency:'AED', amount:i < 12 ? 60 : 100} : {}),
  }));
  products.push({_id:'free', name:'Portrait', shop:'b', currency:'AED', amount:0});
  const tables = key => key === 'products' ? products : listings;
  const find = filters => browseCatalog(null,tables,{section:'services',...filters});
  const filters = {sort:'price-desc'};
  const first = await find(filters);
  const second = await find({...filters, productsAfter:first.products.next});
  const last = await find({...filters, productsAfter:second.products.next});
  assert.deepEqual([...first.products.items, ...second.products.items, ...last.products.items].map(row=>row._id),
    [...products.slice(0,14).reverse(), products.at(-1), ...products.slice(14,28).reverse()].map(row=>row._id));
  assert.equal(last.products.next, null);
  await assert.rejects(find({sort:'price', productsAfter:first.products.next}), {status:400});
  const budget = await find({...filters,price:'under-100'});
  assert.equal(budget.products.items.length,12);
  assert.ok(budget.products.items.every(item=>item.amount===60));
  const free = await find({price:'free'});
  assert.deepEqual(free.products.items.map(item=>item._id),['free']);
  assert.deepEqual(free.sellers.items.map(shop=>shop._id),['b']);
  assert.deepEqual((await find({section:'shopping'})).products.items,[]);
});

test('market catalog pages both shelves and keeps archived photos off public covers', async t => {
  const server = spawn(process.execPath, ['server.js', '--demo'], {
    cwd: new URL('../', import.meta.url),
    env: { ...process.env, PORT: '0', HOST: '127.0.0.1', NO_BROWSER: '1' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  t.after(() => server.kill());
  let base;
  for await (const line of createInterface({ input: server.stdout })) {
    base = line.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
    if (base) break;
  }
  assert.ok(base, 'demo server started');

  async function request(path, data, cookie = '') {
    const response = await fetch(base + 'api/' + path, {
      method: data === undefined ? 'GET' : 'POST',
      headers: { 'content-type': 'application/json', cookie },
      body: JSON.stringify(data),
    });
    return {
      status: response.status, body: await response.json(),
      cookie: response.headers.get('set-cookie')?.split(';')[0],
    };
  }

  async function login(handle) {
    const result = await request('auth/login', { handle, password: 'CampusDemo24!' });
    assert.equal(result.status, 200);
    return result.cookie;
  }

  function catalog(filters = {}) {
    return request('listings/catalog?' + new URLSearchParams(filters));
  }

  assert.equal((await catalog()).body.hasShops, false);
  const [owner, visitor] = await Promise.all([login('maker'), login('friend')]);
  const follow = { category: 'Food', follow: true };
  assert.equal((await request('interests', follow)).status, 401);
  assert.equal((await request('interests', { ...follow, category:'invalid' }, owner)).status, 400);
  await request('interests', follow, owner);
  assert.deepEqual((await request('interests', follow, owner)).body.following, ['Food']);
  assert.deepEqual((await request('interests', undefined, visitor)).body.following, []);
  assert.deepEqual((await request('interests', { ...follow, follow:false }, owner)).body.following, []);
  const studio = { name: 'Paper [a+b] studio', description: 'Campus workshop', category: 'Art & design' };
  const created = await request('listings', studio, owner);
  assert.equal(created.status, 201);
  const shop = created.body;
  const productPath = 'listings/' + shop.id + '/products';
  const photo = 'data:image/png;base64,' + (await sharp({
    create: { width: 12, height: 12, channels: 3, background: 'tan' },
  }).png().toBuffer()).toString('base64');
  async function product(fields) {
    const result = await request(productPath, { description: 'Handmade fixture', ...fields }, owner);
    assert.equal(result.status, 201);
    return result.body;
  }
  const newestPhoto = await product({ name: 'Needle* print', kind: 'Fixed', amount: 25, photo, alt: 'Print' });
  const oldCover = await product({ name: 'Cover', kind: 'Free', photo, alt: 'Cover' });
  const legacy = await product({ name: 'Legacy', price: 'Ask the maker' });
  await product({ name: 'Sold', kind: 'Fixed', amount: 3, availability: 'Sold out' });
  const priced = await Promise.all(Array.from({ length: 13 }, (_, index) => product({
    name: 'Price ' + index, kind: 'Fixed', amount: index + 30,
  })));
  await product({ name: 'Budget boundary', kind: 'Fixed', amount: 50 });
  await Promise.all(Array.from({ length: 13 }, (_, index) => request(
    'listings', { name: 'Other shop ' + index, description: 'Campus food', category: 'Food' }, owner,
  )));
  assert.equal((await request('products/' + oldCover._id + '/bookmark', { saved: true }, visitor)).status, 200);
  assert.deepEqual((await request('bookmarks',undefined,visitor)).body,[oldCover._id]);
  assert.deepEqual((await request('bookmarks',undefined,owner)).body,[]);
  assert.equal((await request('bookmarks')).status,401);
  assert.equal((await request('listings/' + shop.id + '/edit', { ...studio, cover: 'product:' + oldCover._id }, owner)).status, 200);
  assert.equal((await request(productPath + '/' + oldCover._id + '/edit', {
    name: 'Cover', description: 'Handmade fixture', kind: 'Free', alt: 'Cover', availability: 'Archived',
  }, owner)).status, 200);
  assert.equal((await request('listings/' + shop.id + '/edit', { ...studio, cover: 'product:' + oldCover._id }, owner)).status, 400);

  const filters = { q: '[a+b]', category: 'Art & design', stock: 'available', sort: 'price' };
  const first = (await catalog(filters)).body;
  assert.equal(first.hasShops, true);
  assert.equal(first.products.items.length, 12);
  assert.ok(first.products.next);
  assert.equal(first.products.items[0]._id, newestPhoto._id);
  assert.equal(first.products.items[0].availability, 'Available');
  assert.equal(first.products.items[0].photo, undefined);
  assert.equal(first.sellers.items[0].coverProduct, null);
  assert.equal(first.sellers.items[0].latestPhoto, newestPhoto._id);
  const continuation = {
    ...filters, shelf: 'products', productsAfter: first.products.next,
  };
  const second = (await catalog(continuation)).body;
  assert.equal(second.sellers, undefined);
  assert.equal(second.products.next, null);
  const results = [...first.products.items, ...second.products.items];
  assert.equal(new Set(results.map(row => row._id)).size, 16);
  assert.deepEqual(results.slice(1, 14).map(row => row._id), priced.map(row => row._id));
  assert.equal(results.at(-1)._id, legacy._id);
  assert.equal((await catalog({ ...continuation, category: 'Food' })).status, 400);
  assert.equal((await catalog({ ...filters, price: 'under-50' })).body.products.items.some(row => row._id === legacy._id), false);
  const byProduct = (await catalog({ q: 'Needle*' })).body;
  assert.deepEqual(byProduct.products.items.map(row => row._id), [newestPhoto._id]);
  assert.deepEqual(byProduct.sellers.items.map(row => row.id), [shop.id]);
  const byPhrase = (await catalog({ q: 'Needle* print Handmade' })).body;
  assert.deepEqual(byPhrase.products.items.map(row => row._id), [newestPhoto._id]);
  assert.deepEqual(byPhrase.sellers.items.map(row => row.id), [shop.id]);
  const mixed = (await catalog({ q: 'PRINT   [a+b]   needle*', stock: 'available', price: 'under-50' })).body;
  assert.deepEqual(mixed.products.items.map(row => row._id), [newestPhoto._id]);
  assert.deepEqual(mixed.sellers.items.map(row => row.id), [shop.id]);
  // The matching text, price and availability must all apply to the same published product.
  for (const filters of [{q:'Paper Sold',stock:'available'}, {q:'Paper boundary',price:'under-50'},
    {q:'Paper',price:'free'}, {q:'Needle* boundary'}]) {
    const result = (await catalog(filters)).body;
    assert.deepEqual(result.products.items, []);
    assert.deepEqual(result.sellers.items, []);
  }
  const noMatches = (await catalog({ q: 'Cover' })).body;
  assert.deepEqual(noMatches.products.items, []);
  assert.deepEqual(noMatches.sellers.items, []);

  const sellerPage = (await catalog()).body.sellers;
  const moreSellers = (await catalog({ shelf: 'sellers', sellersAfter: sellerPage.next })).body.sellers;
  assert.equal(sellerPage.items.length, 12);
  assert.equal((await catalog({stock:'available',sellersAfter:sellerPage.next})).status,400);
  assert.equal(moreSellers.next, null);
  assert.equal(new Set([...sellerPage.items, ...moreSellers.items].map(row => row.id)).size, 14);
  const detail = (await request('listings/detail?product=' + newestPhoto._id)).body;
  assert.equal(detail.business.id, shop.id);
  assert.equal(detail.product._id, newestPhoto._id);
  const archivePath = 'listings/detail?shop=' + shop.id + '&product=' + oldCover._id;
  assert.equal((await request(archivePath)).body.product, null);
  assert.equal((await request(archivePath, undefined, visitor)).body.product.hasPhoto, false);
  assert.equal((await request(archivePath, undefined, owner)).body.product.hasPhoto, true);
  const existing = (await request('listings', undefined, visitor)).body.businesses.find(row => row.id === shop.id);
  assert.equal(existing.latestPhoto, newestPhoto._id);
  assert.equal(existing.products.find(row => row._id === oldCover._id).saved, true);

  // The shelf never needs to resend a photo or a price to change stock.
  const manage = productPath + '/' + newestPhoto._id + '/manage';
  const pin = {action:'feature', revision:0};
  assert.equal((await request(manage, pin, visitor)).status,403);
  assert.equal((await request(manage, pin, owner)).status,200);
  const lookup = 'listings/detail?shop=' + shop.id + '&product=' + newestPhoto._id;
  assert.equal((await request(lookup)).body.business.coverProduct,newestPhoto._id);
  assert.equal((await request(manage,{action:'stock',status:'Archived',revision:0},owner)).status,200);
  assert.equal((await request(lookup)).body.product,null);
  assert.equal((await request(manage,pin,owner)).status,409);
  assert.equal((await request(manage,{action:'feature',revision:1},owner)).status,400);
  assert.equal((await request(manage,{action:'stock',status:'Available',revision:1},owner)).status,200);
  const restored = (await request(lookup)).body;
  assert.equal(restored.business.coverProduct,null);
  assert.equal(restored.product.price,newestPhoto.price);
  assert.equal(restored.product.hasPhoto,true);
  assert.equal(restored.product.alt,'Print');
});

test('interest highlights rank available listings by completed orders, with a labelled fallback', async () => {
  const tables = {
    listings: [{_id:'a',category:'Food'}, {_id:'b',category:'Art & design'}],
    products: [
      {_id:'d',shop:'a',availability:'Sold out'},
      {_id:'c',shop:'a',availability:'Archived'},
      {_id:'b',shop:'b'},
      {_id:'a',shop:'a'},
      {_id:'e',shop:'a'},
    ],
    orders: [
      {product:'a',status:'completed',quantity:3},
      {product:'a',status:'completed',quantity:2},
      {product:'e',status:'completed',quantity:4},
      {product:'e',status:'approved',quantity:12},
      {product:'d',status:'completed',quantity:60},
      {product:'c',status:'completed',quantity:80},
    ],
  };
  const browse = filters => browseCatalog(null, name => tables[name], {section:'shopping',...filters});
  const page = await browse({});
  assert.deepEqual(page.picks.map(p => [p._id,p.units]), [['b',0],['a',5]]);
  assert.equal((await browse({q:'Art'})).picks, undefined);
});
