import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import sharp from 'sharp';

async function demo(t) {
  const server = spawn(process.execPath, ['server.js', '--demo'], {
    cwd:new URL('../', import.meta.url), stdio:['ignore','pipe','inherit'],
    env:{...process.env,PORT:'0',HOST:'127.0.0.1',NO_BROWSER:'1',MODERATOR_HANDLES:''},
  });
  t.after(() => server.kill());
  let base;
  for await (const line of createInterface({input:server.stdout})) {
    base = line.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
    if (base) break;
  }
  assert.ok(base);
  async function request(path, cookie='', data, status=200) {
    const response = await fetch(base+'api/'+path, {
      method:data ? 'POST' : 'GET', headers:{cookie,'content-type':'application/json'},
      body:JSON.stringify(data),
    });
    assert.ok([status].flat().includes(response.status),path+' returned '+response.status+' instead of '+status);
    if (path==='auth/login') return response.headers.get('set-cookie')?.split(';')[0];
    return response.json();
  }
  const login = handle => request('auth/login','',{handle,password:'CampusDemo24!'});
  const [admin,seller] = await Promise.all([login('maker'),login('friend')]);
  return {request,login,admin,seller};
}

test('admin can manage unreported accounts, shops and listings without creating reports', async t => {
  const {request,login,admin,seller}=await demo(t);
  const list = section => request('admin/'+section,admin);
  const act = (section,row,action,status=200,cookie=admin) =>
    request('admin/'+section+'/'+encodeURIComponent(row.id)+'/action',cookie,
      {action,revision:row.revision,reason:'Review of a sample shop'},status);

  await request('admin/users','',undefined,401);
  await request('admin/history',seller,undefined,403);
  const shop = await request('listings',seller,{
    name:'Print workshop',category:'Art & design',description:'Student prints',
  },201);
  for (const name of ['Postcard','Poster']) {
    await request('listings/'+shop.id+'/products',seller,{name,kind:'Free',description:'Test print'},201);
  }
  const users = await list('users');
  assert.deepEqual([users.counts.users,users.counts.businesses,users.counts.listings,users.counts.reports],[2,1,2,0]);
  assert.doesNotMatch(JSON.stringify(users.items),/"(?:salt|hash|passwordVersion|recoveryHash|adminKey|email)"\s*:/);
  const self = users.items.find(u => u.self);
  const friend = users.items.find(u => u.id==='friend');
  await act('users',self,'ban',403);
  await act('users',friend,'ban',403,seller);
  await act('users',friend,'ban');
  assert.equal((await request('me',seller)).user,null);
  const [banned] = (await list('users?q=Alex')).items;
  assert.equal(banned.banned,true);
  await act('users',banned,'unban');
  assert.equal((await request('me',seller)).user,null);
  assert.equal((await request('me',await login('friend'))).user,'friend');

  const card = async () => (await list('listings?shop='+shop.id+'&q=Postcard')).items[0];
  const original = await card();
  await act('listings',original,'archive');
  const archived = await card();
  assert.equal(archived.availability,'Archived');
  assert.equal(archived.moderated,true);
  await act('listings',original,'deleteProduct',409);
  await act('listings',archived,'restore');
  assert.equal((await card()).availability,'Available');
  await act('listings',await card(),'deleteProduct');
  assert.equal((await list('listings')).total,1);
  const [business] = (await list('businesses?owner=friend')).items;
  await act('businesses',business,'deleteBusiness');
  assert.equal((await list('businesses')).total,0);
  assert.equal((await list('listings')).total,0);
  const history = await list('history');
  assert.equal(history.counts.reports,0);
  assert.deepEqual(new Set(history.items.map(row=>row.action)),
    new Set(['ban','unban','archive','restore','deleteProduct','deleteBusiness']));
});

test('admin edits preserve ownership and spotlight consent, log changes and notify the owner',async t=>{
  const {request,admin,seller}=await demo(t);
  await request('auth/register','',{handle:'partner',password:'ExamplePass24!'});
  const original={name:'Print club',category:'Art & design',description:'Campus prints'};
  const shop=await request('listings',seller,{...original,feature:'on',story:'Student artists'},201);
  await request('listings/'+shop.id+'/coowners',seller,{action:'add',handle:'partner'});
  const other=await request('listings',seller,{...original,name:'Another club'},201);
  const photo=await sharp({create:{width:12,height:12,channels:3,background:'blue'}}).png().toBuffer();
  const item=await request('listings/'+other.id+'/products',seller,{
    name:'Print',kind:'Free',description:'A4',photo:'data:image/png;base64,'+photo.toString('base64'),alt:'Blue print',
  },201);
  const path='admin/businesses/'+shop.id+'/edit';
  const {shop:before,categories}=await request(path,admin);
  assert.ok(categories.includes('Food'));
  assert.equal(before.story,'Student artists');
  const edit={name:'Art café',category:'Food',description:'Prints and coffee',contact:'https://example.com/',
    feature:'on',story:'Our new café',cover:'food.jpg',reason:'Correct the shop details',revision:before.revision};
  for(const [cookie,status] of [['',401],[seller,403]]){
    await request(path,cookie,undefined,status);
    await request(path,cookie,edit,status);
  }
  for(const invalid of [{reason:' '},{category:'Unknown'},{cover:'product:'+item._id}]){
    await request(path,admin,{...edit,...invalid},400);
  }
  await request(path,admin,{...edit,owner:'maker',coOwners:[]});
  await request(path,admin,{...edit,name:'Stale change'},409);
  const {business}=await request('listings/detail?shop='+shop.id,seller);
  for(const key of ['name','category','description','contact','cover','story'])assert.equal(business[key],edit[key]);
  assert.equal(business.owner,'friend');
  assert.deepEqual(business.coOwners.map(c=>c.handle),['partner']);
  const alerts=async cookie=>(await request('notifications',cookie)).events.filter(e=>e.type==='business');
  assert.equal((await alerts(seller)).length,1);
  assert.deepEqual(await alerts(admin),[]);
  const {items}=await request('admin/history',admin);
  assert.equal(items.length,1);
  assert.equal(items[0].action,'editBusiness');
  assert.ok(Array.isArray(items[0].changes) && items[0].changes.length>0);
  await request(path,admin,{...edit,revision:business.revision,feature:'',story:''});
  const {shop:unpublished}=await request(path,admin);
  assert.ok(!unpublished.story);
  await request(path,admin,{...edit,revision:unpublished.revision},[400,403]);
  assert.ok(!(await request(path,admin)).shop.story);
});
