import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';

test('admin can manage unreported accounts, shops and listings without creating reports', async t => {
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
    assert.equal(response.status,status,path);
    if (path==='auth/login') return response.headers.get('set-cookie')?.split(';')[0];
    return response.json();
  }
  const login = handle => request('auth/login','',{handle,password:'CampusDemo24!'});
  const [admin,seller] = await Promise.all([login('maker'),login('friend')]);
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
