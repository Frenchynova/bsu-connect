import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createInterface} from 'node:readline';

test('two students discover a product, plan a visit, vote and manage group access',async t=>{
 const server=spawn(process.execPath,['server.js','--demo'],{cwd:new URL('../',import.meta.url),env:{...process.env,PORT:'0',HOST:'127.0.0.1',NO_BROWSER:'1'},stdio:['ignore','pipe','inherit']});
 t.after(()=>server.kill());
 let base;
 for await(const line of createInterface({input:server.stdout})){base=line.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];if(base)break;}
 assert.ok(base,'demo server started');
 async function request(path,cookie='',data){
  const response=await fetch(base+'api/'+path,{method:data===undefined?'GET':'POST',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(data)});
  return {code:response.status,body:await response.json(),cookie:response.headers.get('set-cookie')?.split(';')[0]};
 }
 async function actor(handle){const r=await request('auth/login','',{handle,password:'CampusDemo24!'});assert.equal(r.code,200);return r.cookie;}
 const owner=await actor('maker'),friend=await actor('friend');
 assert.equal((await request('listings',friend)).body.businesses.length,0);
 const shop=(await request('listings',owner,{name:'Test paper studio',category:'Art & design',description:'Test fixture'})).body;
 const p=(await request('listings/'+shop.id+'/products',owner,{name:'Test print',description:'Test fixture',kind:'Fixed',amount:20,availability:'Available'})).body;
 assert.equal(p.currency,'AED');assert.equal(p.amount,20);
 assert.equal((await request('products/'+p._id+'/bookmark',friend,{saved:true})).code,200);
 const group=(await request('groups',owner)).body[0],prefix='groups/'+group.id;
 const outsider=(await request('auth/register','',{handle:'visitor',password:'local-test-visitor'})).cookie;
 assert.equal((await request(prefix,outsider)).code,404);
 const originalInvite=(await request(prefix,owner)).body.code;
 const replacement=(await request(prefix+'/rotate',owner,{ttlHours:24})).body;
 assert.equal(replacement.invite.active,true);
 assert.equal((await request('invite-preview',outsider,{code:originalInvite})).code,404);
 assert.equal((await request('invite-preview',outsider,{code:replacement.code})).body.name,group.name);
 assert.equal((await request(prefix+'/invite/revoke',owner,{})).body.invite.active,false);
 assert.equal((await request('groups/join',outsider,{code:replacement.code})).code,404);
 assert.equal((await request('listings/'+shop.id+'/edit',friend,{name:'Other',description:'Other',category:'Food'})).code,403);
 const options=[1,2].map(n=>({place:'Studio '+n,time:new Date(Date.now()+n*86400000).toISOString()}));
 const poll=(await request(prefix+'/polls',owner,{title:'Studio visit',product:p._id,options})).body;
 for(const choice of [0,0,1])assert.equal((await request(prefix+'/polls/'+poll.id+'/vote',friend,{choice,answer:'Works'})).code,200);
 const result=(await request(prefix,owner)).body.polls.find(x=>x.id===poll.id);
 assert.deepEqual(result.totals,[1,1]);
 assert.equal((await request(prefix+'/polls/'+poll.id+'/confirm',owner,{choice:1})).code,200);
 const plan=(await request(prefix,friend)).body.outings.find(o=>o._id===poll.id);
 assert.equal(plan.product,p._id);assert.equal(plan.replies.length,0);
 assert.equal((await request(prefix+'/outings/'+plan._id+'/rsvp',friend,{answer:'Going'})).code,200);
 const updates=(await request('activity',friend)).body.events;
 const confirmed=updates.find(event=>event.kind==='outing-confirmed');
 assert.equal(confirmed.href,'/groups?id='+group.id+'&outing='+plan._id);
 assert.equal(confirmed.read,false);
 assert.deepEqual((await request('activity',outsider)).body.events,[]);
 assert.equal((await request('activity/read',friend,{ids:[confirmed.id]})).code,200);
 const readEvents=(await request('activity',friend)).body.events;
 assert.equal(readEvents.find(event=>event.id===confirmed.id).read,true);
 assert.equal(readEvents.find(event=>event.kind==='poll-opened' && event.href===confirmed.href).read,false);
 await t.test('marks two displayed pages and keeps later and older updates unread',async()=>{
  for(let i=1;i<=43;i++){
   assert.equal((await request(prefix+'/polls',owner,{title:'Inbox fixture '+i,options})).code,201);
  }
  const first=(await request('activity',friend)).body;
  const nextPage=cursor=>request('activity?before='+encodeURIComponent(cursor),friend);
  const second=(await nextPage(first.nextCursor)).body;
  const third=(await nextPage(second.nextCursor)).body;
  const shown=[...first.events,...second.events];
  assert.equal(shown.length,40);
  assert.equal(new Set(shown.map(event=>event.id)).size,40);
  assert.ok(third.events.length>0);
  const ids=shown.filter(event=>!event.read).map(event=>event.id);

  assert.equal((await request(prefix+'/polls',owner,{title:'Update after pages loaded',options})).code,201);
  const denied=await request('activity/read',outsider,{ids});
  assert.deepEqual(denied.body,{ok:true,readIds:[],unreadCount:0});
  const marked=await request('activity/read',friend,{ids});
  assert.equal(marked.code,200);
  assert.deepEqual(new Set(marked.body.readIds),new Set(ids));
  assert.equal(marked.body.unreadCount,first.unreadCount+1-ids.length);
  assert.deepEqual((await nextPage(second.nextCursor)).body.events,third.events);
  const refreshed=(await request('activity?limit=50',friend)).body;
  assert.equal(refreshed.events.find(event=>event.text==='Update after pages loaded opened for voting').read,false);
  assert.ok(refreshed.events.filter(event=>ids.includes(event.id)).every(event=>event.read));
 });
 assert.equal((await request('reports',friend,{product:p._id,reason:'Incorrect information'})).code,200);
 assert.equal((await request('reports',friend)).code,403);
 const report=(await request('reports',owner)).body[0];
 assert.equal((await request('reports/'+encodeURIComponent(report._id)+'/resolve',owner,{archive:false})).code,200);
 assert.equal((await request(prefix+'/membership',owner,{action:'transfer',target:'friend'})).code,200);
 assert.equal((await request(prefix+'/membership',friend,{action:'remove',target:'maker'})).code,200);
 assert.equal((await request(prefix,owner)).code,404);
});

test('activity keeps legacy membership, old read markers and tied timestamps',async()=>{
 const {openStore}=await import('../store.js');
 const store=await openStore(true);
 const user='reader',seen='2026-11-01T00:00:00.000Z',tied='2026-11-02T00:00:00.000Z';
 await store.add('groups',{_id:'legacy',owner:'organiser'});
 await store.add('groups',{_id:'left',owner:'organiser',roster:['organiser']});
 for(const group of ['legacy','left'])await store.add('members',{group,user});
 await store.add('outings',{_id:'legacy-outing',group:'legacy',activity:[
  {at:seen,text:'Old read marker'},
  {at:tied,text:'Legacy event ID'},
  {id:'same-time',at:tied,text:'Tied timestamp'},
 ]});
 await store.add('outings',{group:'left',activity:[{id:'private-event',at:tied,text:'Private update'}]});
 const groups=(await store.memberGroups(user)).map(group=>group._id);
 assert.deepEqual(groups,['legacy']);
 const first=await store.activityPage(groups,{user,seen,limit:1});
 assert.equal(first.unreadCount,2);
 assert.equal(first.events[0].id,'same-time');
 const second=await store.activityPage(groups,{user,seen,before:first.events[0].id,limit:2});
 assert.deepEqual(second.events.map(event=>[event.id,event.read]),[['legacy-outing:1',false],['legacy-outing:0',true]]);
 assert.equal(await store.activityPage(groups,{user,seen,before:'private-event',limit:1}),null);
 const marked=await store.markActivityRead(groups,{user,seen,ids:['legacy-outing:1','private-event']});
 assert.deepEqual(marked,{readIds:['legacy-outing:1'],unreadCount:1});
});
