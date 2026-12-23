import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import sharp from 'sharp';

test('shop access follows the team, while assignment and shop deletion stay with the owner', async t => {
  const server = spawn(process.execPath, ['server.js', '--demo'], {
    cwd:new URL('../', import.meta.url),
    env:{...process.env, PORT:'0', HOST:'127.0.0.1', NO_BROWSER:'1'},
    stdio:['ignore','pipe','inherit'],
  });
  t.after(() => server.kill());
  let base;
  for await (const line of createInterface({input:server.stdout})) {
    base = line.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
    if (base) break;
  }
  assert.ok(base, 'demo server started');
  async function request(path, cookie = '', data, expected = 200) {
    const response = await fetch(base + 'api/' + path, {
      method:data === undefined ? 'GET' : 'POST',
      headers:{cookie, 'content-type':'application/json'}, body:JSON.stringify(data),
    });
    assert.equal(response.status, expected, path);
    if (path.startsWith('auth/')) return response.headers.get('set-cookie').split(';')[0];
    return response.headers.get('content-type').includes('json') ? response.json() : response.arrayBuffer();
  }
  const login = handle => request('auth/login', '', {handle, password:'CampusDemo24!'});
  const register = handle => request('auth/register', '', {handle, password:'test-account-password'});
  const [owner, friend, student] = await Promise.all([login('maker'),login('friend'),register('student')]);
  const details = {name:'Studio', description:'Student shop', category:'Art & design'};
  const {id} = await request('listings', owner, {...details, coOwners:['friend']}, 201);
  const path = 'listings/' + id;
  const team = path + '/coowners';
  const add = {action:'add', handle:'@FRIEND'};
  const shop = async cookie => (await request('listings/detail?shop=' + id, cookie)).business;
  const desk = async cookie => (await request('desk',cookie)).shops;
  assert.equal((await shop(friend)).canManage, false);
  await request(team, '', add, 401);
  await request(team, friend, add, 403);
  await request(team, owner, {action:'leave'}, 400);
  await request(team, owner, {...add,handle:'maker'}, 400);
  await request(team, owner, {...add,handle:'nobody'}, 404);
  await request(team, owner, add);
  await request(team, owner, add, 409);
  await request(team, friend, {...add,handle:'student'}, 403);
  await request(team, friend, {action:'remove',handle:'friend'}, 403);
  await request(path + '/delete', friend, {}, 403);
  assert.equal((await shop(friend)).canManage, true);
  assert.equal((await desk(friend))[0].isCoOwner, true);
  assert.deepEqual(await desk(student), []);
  assert.deepEqual((await shop(owner)).coOwners, [{handle:'friend',pass:null}]);
  assert.deepEqual((await shop(student)).coOwners, []);
  await request('profile',friend,{sharePass:true});
  assert.equal((await shop(student)).coOwners[0].pass.display,'Alex');
  assert.deepEqual((await shop()).coOwners, []);

  const canvas = 'canvas/shop/' + id;
  const style = {revision:0,color:'#DDEEFF',stickers:[]};
  await request(canvas, friend, style);
  await request(path + '/edit', friend, {...details,revision:0}, 409);
  await request(path + '/edit', friend, {...details,revision:1,name:'Joint studio',owner:'friend',coOwners:[]});
  assert.equal((await shop(owner)).owner, 'maker');
  const png = await sharp({create:{width:8,height:8,channels:3,background:'blue'}}).png().toBuffer();
  const product = {name:'Print',kind:'Free',description:'Blue print',alt:'Blue',photo:'data:image/png;base64,' + png.toString('base64')};
  const item = await request(path + '/products', friend, product, 201);
  const url = path + '/products/' + item._id;
  const image = 'products/' + item._id + '/image';
  await request(url + '/manage', friend, {action:'feature',revision:0});
  assert.equal((await shop()).coverProduct, item._id);
  await request(url + '/manage', friend, {action:'stock',revision:0,status:'Archived'});
  assert.equal((await shop()).products.length,0);
  assert.equal((await request('listings',friend)).businesses[0].products[0].hasPhoto,true);
  await request(image, friend);
  await request(image, student, undefined, 404);

  await request(team, owner, {action:'remove',handle:'friend'});
  assert.deepEqual(await desk(friend), []);
  await request(image,friend,undefined,404);
  await request(canvas,friend,{...style,revision:1},403);
  await request(path + '/edit',friend,details,403);
  await request(url + '/delete',friend,{},403);
  await request(url + '/manage',friend,{action:'stock',revision:1,status:'Available'},403);
  await request(team, owner, add);
  await request(url + '/edit',friend,{...product,revision:1,availability:'Available'});
  await request(url + '/delete',friend,{});
  await request(team, friend, {action:'leave'});
  assert.equal((await shop(friend)).canManage,false);
  assert.deepEqual(await desk(friend), []);
  await request(path + '/delete', owner, {});
});
