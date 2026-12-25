import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';

test('private order requests, stock changes, seller decisions and deleted shops', async t => {
  const server = spawn(process.execPath,['server.js','--demo'],{
    cwd:new URL('../',import.meta.url),
    env:{...process.env,PORT:'0',HOST:'127.0.0.1',NO_BROWSER:'1'},
    stdio:['ignore','pipe','inherit'],
  });
  t.after(()=>server.kill());
  let base;
  for await (const line of createInterface({input:server.stdout})) {
    base = line.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
    if (base) break;
  }
  assert.ok(base);
  async function request(path,cookie='',data,expected=200) {
    const response = await fetch(base+'api/'+path,{
      method:data===undefined?'GET':'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(data),
    });
    const body = await response.json();
    if (expected===null) return {status:response.status,body};
    assert.equal(response.status,expected,path+' '+(body.error || ''));
    if (path.startsWith('auth/')) return response.headers.get('set-cookie').split(';')[0];
    return body;
  }
  const login = handle=>request('auth/login','',{handle,password:'CampusDemo24!'});
  const register = handle=>request('auth/register','',{handle,password:'order-test-account'});
  const [owner,buyer,partner,other] = await Promise.all([login('maker'),login('friend'),register('partner'),register('other')]);
  const details = {name:'Printing',category:'Services',description:'Campus printing',contact:'https://example.com/contact'};
  const {id} = await request('listings',owner,details,201);
  const shop = 'listings/'+id;
  await request(shop+'/coowners',owner,{action:'add',handle:'partner'});
  const fields = {name:'Poster',kind:'From',amount:5,description:'A3 poster'};
  const item = await request(shop+'/products',owner,fields,201);
  const product = shop+'/products/'+item._id;
  const order = product+'/orders';
  const terms = {quantity:2,note:'  Pickup at noon  ',price:'Free',status:'completed',buyer:'other'};
  await request('orders','',undefined,401);
  await request(order,'',terms,401);
  for (const user of [owner,partner]) await request(order,user,terms,403);
  for (const quantity of [0,-1,1.2,100,'2',null]) await request(order,buyer,{quantity},400);
  await request(order,buyer,{...terms,note:'x'.repeat(301)},400);
  await request(order,buyer,{...terms,revision:1},409);
  const attempts = await Promise.all([1,2].map(()=>request(order,buyer,terms,null)));
  assert.deepEqual(attempts.map(x=>x.status).sort(),[201,409]);
  const first = attempts.find(x=>x.status===201).body;
  assert.equal(first.buyer,'friend');
  assert.equal(first.note,'Pickup at noon');
  assert.equal(first.price,'From AED 5.00');
  assert.equal(first.status,'pending');
  assert.ok(first.canCancel && !first.canApprove);
  const action = (row,user,name,expected)=>request('orders/'+row.id,user,{action:name},expected);
  assert.equal((await request('desk',partner)).pendingOrders,1);
  const overview=await request('orders',owner);
  assert.equal(overview.pendingCount,1);
  assert.ok(overview.shops.some(shop=>shop.id===id && shop.name===details.name));
  const page='listings/detail?shop='+id;
  assert.equal((await request(page,owner)).business.pendingOrders,1);
  assert.equal((await request(page+'&product='+item._id,partner)).business.pendingOrders,1);
  assert.equal((await request(page,buyer)).business.pendingOrders,undefined);
  assert.equal((await request(page)).business.pendingOrders,undefined);
  const another=await request(shop+'/products',owner,{...fields,name:'Badge'},201);
  assert.equal((await request(page+'&product='+another._id,owner)).business.pendingOrders,0);
  assert.deepEqual(await request('orders',other),{sent:[],received:[],pendingCount:0});
  assert.equal((await request('orders',partner)).received[0].buyerPass,null);
  await request('profile',buyer,{sharePass:true});
  assert.equal((await request('orders',owner)).received[0].buyerName,'Alex');
  await action(first,other,'approve',404);
  await action(first,buyer,'approve',403);
  await action(first,partner,'complete',409);
  await request(product+'/manage',owner,{action:'stock',status:'Sold out',revision:0});
  assert.equal((await request('orders',owner)).received[0].canRestock,true);
  assert.equal((await request('orders',buyer)).sent[0].canRestock,false);
  await request(order,other,terms,409);
  await action(first,partner,'approve',409);
  await request(product+'/manage',owner,{action:'stock',status:'Archived',revision:1});
  await request(order,other,terms,404);
  await request(product+'/edit',owner,{...fields,availability:'Available',amount:12});
  const approved = await action(first,partner,'approve');
  assert.equal(approved.price,'From AED 5.00');
  assert.equal((await request(page,owner)).business.pendingOrders,0);
  assert.ok(approved.canComplete && approved.canCancel);
  await action(first,buyer,'cancel',409);
  await request(order,buyer,terms,409);
  await request(shop+'/coowners',owner,{action:'remove',handle:'partner'});
  await action(first,partner,'complete',404);
  assert.equal((await action(first,owner,'complete')).status,'completed');
  const second = await request(order,buyer,terms,201);
  assert.equal(second.price,'From AED 12.00');
  assert.equal((await action(second,buyer,'cancel')).cancelledBy,'buyer');
  const third = await request(order,buyer,terms,201);
  await action(third,owner,'approve');
  assert.equal((await action(third,owner,'cancel')).cancelledBy,'seller');
  const fourth = await request(order,buyer,terms,201);
  const race = await Promise.all(['approve','decline'].map(name=>action(fourth,owner,name,null)));
  assert.deepEqual(race.map(row=>row.status).sort(),[200,409]);
  const fifth = await request(order,other,terms,201);
  await request(product+'/delete',owner,{});
  const sent = (await request('orders',other)).sent[0];
  assert.equal(sent.productAvailable,false);
  assert.equal(sent.contact,details.contact);
  await action(fifth,owner,'approve',409);
  await action(fifth,owner,'decline');
  const free = await request(shop+'/products',owner,{...fields,kind:'Free'},201);
  const pending = await request(shop+'/products/'+free._id+'/orders',buyer,terms,201);
  await request(shop+'/delete',owner,{});
  const history = (await request('orders',buyer)).sent;
  assert.equal(history.find(row=>row.id===pending.id).cancelledBy,'shop-removed');
  assert.equal(history.find(row=>row.id===first.id).status,'completed');
  assert.ok(history.every(row=>!row.shopAvailable && !row.contact));
  assert.equal((await request('orders',owner)).received.length,0);
});
