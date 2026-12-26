import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';

test('notifications follow the current student and their private groups and shops',async t=>{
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

  await t.test('invites remain private and expire on a decision or revocation',async()=>{
    const group='groups/'+(await request('groups',owner,{name:'Study club'},201)).id;
    const send=(handle,status=201)=>request(group+'/invitations',owner,{handle},status);
    const invites=async user=>(await request('invitations',user)).invitations;
    await send('@partner');
    await send('partner',409);
    const [invite]=await invites(partner);
    const [alert]=(await feed(partner,'invites')).events;
    assert.equal(alert.type,'invites');
    assert.ok(alert.href.endsWith('#invite-'+invite.id));
    assert.ok(!JSON.stringify([invite,alert]).includes((await request(group,owner)).code));
    assert.deepEqual(await invites(other),[]);
    await request('invitations/'+invite.id,other,{action:'accept'},404);
    await read(partner,alert.id);
    assert.equal((await feed(partner,'invites')).events[0].read,true);
    await request('invitations/'+invite.id,partner,{action:'accept'});
    assert.deepEqual((await feed(partner,'invites')).events,[]);
    await request(group+'/invitations',partner,{handle:'other'},403);
    await send('other');
    const [declined]=await invites(other);
    await request('invitations/'+declined.id,other,{action:'decline'});
    await request('invitations/'+declined.id,other,{action:'accept'},404);
    assert.deepEqual((await feed(other)).events,[]);
    await send('buyer');
    const [revoked]=await invites(buyer);
    await request(group+'/invite/revoke',owner,{});
    assert.deepEqual((await feed(buyer,'invites')).events,[]);
    await request('invitations/'+revoked.id,buyer,{action:'accept'},410);

    // Both the bell and the Outings inbox must see the same read receipts.
    const plan={title:'Meet up',place:'Library',time:new Date(Date.now()+86400000).toISOString()};
    const outing=await request(group+'/outings',owner,plan,201);
    const page=await feed(partner);
    assert.equal(page.unreadCount,1);
    const [update]=page.events;
    assert.equal(update.type,'outings');
    assert.ok(update.href.includes(outing._id));
    assert.deepEqual((await feed(other)).events,[]);
    await read(partner,update.id);
    assert.equal((await request('activity',partner)).unreadCount,0);
    await request(group+'/outings/'+outing._id+'/edit',owner,{...plan,place:'Cafe'});
    const changed=(await request('activity',partner)).events.find(event=>!event.read);
    assert.equal((await feed(partner)).unreadCount,1);
    await request('activity/read',partner,{ids:[changed.id]});
    assert.equal((await feed(partner)).unreadCount,0);
    // An alert arriving after the open sheet must survive Mark all read.
    for(let i=0;i<15;i++)await request(group+'/outings',owner,{...plan,title:'Plan '+i},201);
    const first=await feed(partner);
    const second=await request('notifications?before='+encodeURIComponent(first.nextCursor),partner);
    assert.equal(new Set([...first.events,...second.events].map(row=>row.id)).size,17);
    assert.equal(second.nextCursor,null);
    await new Promise(resolve=>setTimeout(resolve,5));
    await request(group+'/outings',owner,{...plan,title:'New plan'},201);
    await request('notifications/read',partner,{through:first.asOf});
    const summary=await request('notifications?summary=1',partner);
    assert.equal(summary.unreadCount,1);
    assert.equal(summary.events,undefined);
    assert.equal((await request('activity',partner)).unreadCount,1);
    await request('notifications/read',partner,{through:'9999-12-31T00:00:00.000Z'},400);
    await request('notifications?before=oops',partner,undefined,400);
    await request(group+'/membership',owner,{action:'remove',target:'partner'});
    assert.deepEqual((await feed(partner,'outings')).events,[]);
  });
});
