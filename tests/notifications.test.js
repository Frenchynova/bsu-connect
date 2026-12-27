import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {registerNotifications} from '../notifications.js';
import {openStore} from '../store.js';

test('existing read orders remain read without changing legacy read times',async()=>{
  const store=await openStore(true);
  const at=day=>'2026-01-0'+day+'T12:00:00.000Z';
  const account=await store.add('users',{_id:'reader',notificationsSeen:at(2),seen:at(5)});
  for(const day of [1,3]){
    await store.add('orders',{_id:'sale'+day,buyer:'reader',status:'approved',updated:at(day)});
  }
  let get;
  const app={get:(_,fn)=>{get=fn;},post:()=>{}};
  registerNotifications({app,store,signed:()=>account._id,privateResponse:res=>res,now:()=>at(6)});
  const fetchFeed=async()=>{
    let feed;
    await get({account,query:{}},{json:data=>{feed=data;}});
    return feed;
  };
  const first=await fetchFeed();
  assert.deepEqual(first.events.map(row=>row.read),[false,true]);
  await store.readOrdersThrough(account._id,first.asOf);
  assert.equal((await fetchFeed()).unreadCount,0);
  assert.equal(account.notificationsSeen,at(2));
  assert.equal(account.seen,at(5));
});

test('order notifications respect the current student and their shop permissions',async t=>{
  const server=spawn(process.execPath,['server.js','--demo'],{
    cwd:new URL('../',import.meta.url),
    env:{...process.env,PORT:'0',HOST:'127.0.0.1',NO_BROWSER:'1'},
    stdio:['ignore','pipe','inherit'],
  });
  t.after(()=>server.kill());
  let base;
  for await(const line of createInterface({input:server.stdout})){
    base=line.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
    if(base)break;
  }
  assert.ok(base);
  async function request(path,cookie='',body,status=200){
    const response=await fetch(base+'api/'+path,{
      method:body===undefined?'GET':'POST',headers:{cookie,'content-type':'application/json'},
      body:JSON.stringify(body),
    });
    const result=await response.json();
    assert.equal(response.status,status,path+' '+(result.error || ''));
    return path==='auth/register'?response.headers.get('set-cookie').split(';')[0]:result;
  }
  assert.equal((await request('me')).demo,true);
  const [owner,buyer,partner,other]=await Promise.all(['owner','buyer','partner','other'].map(handle=>
    request('auth/register','',{handle,password:'local-notification-check'})));
  const feed=(user,type)=>request('notifications'+(type?'?type='+type:''),user);
  const read=(user,...ids)=>request('notifications/read',user,{ids});
  await request('notifications','',undefined,401);
  await request('notifications/read','',{ids:['private']},401);

  await t.test('order alerts follow status changes and shop permissions',async()=>{
    const shop='listings/'+(await request('listings',owner,{name:'Studio',category:'Services',description:'Printing'},201)).id;
    await request(shop+'/coowners',owner,{action:'add',handle:'partner'});
    const item=await request(shop+'/products',owner,{name:'Print',kind:'Free',description:'A4'},201);
    const order=()=>request(shop+'/products/'+item._id+'/orders',buyer,{quantity:1},201);
    const change=(row,user,action)=>request('orders/'+row.id,user,{action});
    const alerts=async(user,row)=>(await feed(user,'orders')).events.filter(event=>event.href.endsWith('#order-'+row.id));
    const first=await order();
    const [pending]=await alerts(owner,first);
    assert.equal(pending.type,'orders');
    assert.match(pending.href,/tab=received/);
    assert.deepEqual((await feed(other)).events,[]);
    assert.deepEqual((await read(other,pending.id)).readIds,[]);
    await read(owner,pending.id);
    assert.equal((await alerts(owner,first))[0].read,true);
    assert.equal((await alerts(partner,first))[0].read,false);
    await request(shop+'/coowners',owner,{action:'remove',handle:'partner'});
    assert.deepEqual(await alerts(partner,first),[]);
    await change(first,buyer,'cancel');
    const [cancelled]=await alerts(owner,first);
    assert.notEqual(cancelled.id,pending.id);
    assert.equal(cancelled.read,false);

    for(const steps of [['approve','complete'],['approve','cancel'],['decline']]){
      const row=await order();
      for(const action of steps){
        await change(row,owner,action);
        const updates=await alerts(buyer,row);
        assert.equal(updates.length,1);
        assert.equal(updates[0].read,false);
        assert.doesNotMatch(updates[0].href,/tab=received/);
        await read(buyer,updates[0].id);
      }
    }
  });

  await t.test('old invitations and plan updates stay private and untouched by order read controls',async()=>{
    const group='groups/'+(await request('groups',owner,{name:'Design studio'},201)).id;
    await request('groups/join',partner,{code:(await request(group,owner)).code});
    const plan={title:'Meet up',place:'Library',time:new Date(Date.now()+86400000).toISOString()};
    await request(group+'/outings',owner,plan,201);
    const club='groups/'+(await request('groups',owner,{name:'Study club'},201)).id;
    const send=(handle,status=201)=>request(club+'/invitations',owner,{handle},status);
    const invites=async user=>(await request('invitations',user)).invitations;
    await send('@partner');
    await send('partner',409);
    const [invite]=await invites(partner);
    assert.ok(!JSON.stringify(invite).includes((await request(club,owner)).code));
    assert.deepEqual(await invites(other),[]);
    await request('invitations/'+invite.id,other,{action:'accept'},404);

    const before=await request('activity',partner);
    assert.equal(before.unreadCount,1);
    const page=await feed(partner);
    assert.deepEqual(page.events,[]);
    assert.deepEqual(page.counts,{orders:0});
    assert.equal(page.unreadCount,0);
    assert.equal(page.latest,'');
    assert.equal((await request('notifications?summary=1',partner)).unreadCount,0);
    for(const category of ['outings','invites']){
      await request('notifications?type='+category,partner,undefined,400);
    }
    assert.deepEqual((await read(partner,'invite:'+invite.id,before.events[0].id)).readIds,[]);
    await request('notifications/read',partner,{through:page.asOf});
    const after=await request('activity',partner);
    assert.equal(after.unreadCount,1);
    assert.equal(after.events[0].read,false);
    assert.deepEqual(await invites(partner),[invite]);

    await request('invitations/'+invite.id,partner,{action:'accept'});
    assert.deepEqual(await invites(partner),[]);
    await request(club+'/invitations',partner,{handle:'other'},403);
    await send('other');
    const [declined]=await invites(other);
    await request('invitations/'+declined.id,other,{action:'decline'});
    await request('invitations/'+declined.id,other,{action:'accept'},404);
    await send('buyer');
    const [revoked]=await invites(buyer);
    await request(club+'/invite/revoke',owner,{});
    assert.deepEqual(await invites(buyer),[]);
    await request('invitations/'+revoked.id,buyer,{action:'accept'},410);
  });

  await t.test('mark all respects the displayed order snapshot across pages and devices',async()=>{
    const shop='listings/'+(await request('listings',other,{name:'Print studio',category:'Art & design',description:'Printing'},201)).id;
    const item=await request(shop+'/products',other,{name:'Poster',kind:'Free',description:'A3'},201);
    const order=()=>request(shop+'/products/'+item._id+'/orders',buyer,{quantity:1},201);
    for(let i=0;i<17;i++){
      const row=await order();
      await request('orders/'+row.id,buyer,{action:'cancel'});
    }
    const first=await feed(other);
    assert.equal(first.events.length,15);
    assert.equal(first.unreadCount,17);
    const second=await request('notifications?before='+encodeURIComponent(first.nextCursor),other);
    assert.equal(new Set([...first.events,...second.events].map(row=>row.id)).size,17);
    assert.equal(second.nextCursor,null);
    await new Promise(resolve=>setTimeout(resolve,5));
    const fresh=await order();
    await request('notifications/read',other,{through:first.asOf,user:'partner'},409);
    await request('notifications/read',other,{through:first.asOf,user:'other'});
    const summary=await request('notifications?summary=1',other);
    assert.equal(summary.unreadCount,1);
    assert.deepEqual(summary.counts,{orders:1});
    assert.equal(summary.events,undefined);
    const unread=(await feed(other)).events.filter(row=>!row.read);
    assert.equal(unread.length,1);
    assert.ok(unread[0].href.endsWith('#order-'+fresh.id));
    await request('notifications/read',other,{through:summary.asOf});
    await request('notifications/read',other,{through:first.asOf});
    assert.equal((await feed(other)).unreadCount,0);
    await request('notifications/read',other,{through:'9999-12-31T00:00:00.000Z'},400);
    await request('notifications?before=oops',other,undefined,400);
  });
});
