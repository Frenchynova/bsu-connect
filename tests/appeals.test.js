import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import sharp from 'sharp';

async function demo(t) {
  const server=spawn(process.execPath,['server.js','--demo'],{
    cwd:new URL('../',import.meta.url),stdio:['ignore','pipe','inherit'],
    env:{...process.env,PORT:'0',HOST:'127.0.0.1',NO_BROWSER:'1',MODERATOR_HANDLES:''},
  });
  t.after(()=>server.kill());
  let base;
  for await (const line of createInterface({input:server.stdout})) {
    base=line.match(/http:\/\/127\.0\.0\.1:\d+\//)?.[0];
    if(base)break;
  }
  assert.ok(base);
  async function request(path,cookie='',data,status=200) {
    const res=await fetch(base+'api/'+path,{
      method:data?'POST':'GET',headers:{cookie,'content-type':'application/json'},body:JSON.stringify(data),
    });
    assert.ok([status].flat().includes(res.status),path+' returned '+res.status+' instead of '+status);
    if(path.startsWith('auth/'))return res.headers.get('set-cookie')?.split(';')[0];
    if(path.endsWith('/image'))return Buffer.from(await res.arrayBuffer());
    return res.json();
  }
  const login=(handle,status,password='CampusDemo24!')=>request('auth/login','',{handle,password},status);
  const admin=await login('maker'),seller=await login('friend');
  const act=async (section,id,action,reason)=>{
    const row=(await request('admin/'+section,admin)).items.find(item=>item.id===id);
    await request('admin/'+section+'/'+id+'/action',admin,{action,reason,revision:row.revision});
  };
  const alerts=async user=>(await request('notifications',user)).events.filter(e=>e.type==='appeals');
  return {request,login,admin,seller,act,alerts};
}

test('shop and listing notices are private, appealable once and recover the original photo',async t=>{
  const {request,admin,seller,act,alerts}=await demo(t);
  const other=await request('auth/register','',{handle:'visitor',password:'ExamplePass24!'});
  const shop=await request('listings',seller,{name:'Campus studio',description:'Prints',category:'Art & design'},201);
  const bytes=await sharp({create:{width:12,height:12,channels:3,background:'blue'}}).png().toBuffer();
  const item=await request('listings/'+shop.id+'/products',seller,{
    name:'Blue print',kind:'Free',description:'A4',alt:'Blue image',photo:'data:image/png;base64,'+bytes.toString('base64'),
  },201);
  const image='products/'+item._id+'/image',original=await request(image);
  const detail=()=>request('listings/detail?shop='+shop.id+'&product='+item._id);
  for(const [section,id,action] of [['listings',item._id,'deleteProduct'],['businesses',shop.id,'deleteBusiness']]){
    const reason='Please confirm ownership of the artwork';
    await act(section,id,action,reason);
    assert.equal((await detail()).product,null);
    await request(image,'',undefined,404);
    const notice=(await request('appeals',seller)).find(row=>row.action===action);
    assert.equal(notice.status,'open');
    assert.equal(notice.reason,reason);
    assert.ok((await alerts(seller)).some(row=>row.href.includes(notice._id)));
    assert.deepEqual(await alerts(other),[]);
    assert.deepEqual(await request('appeals',other),[]);
    const path='appeals/'+notice._id,message='I designed this print in class.';
    await request(path,other,{message},404);
    await request(path,seller,{message});
    await request(path,seller,{message},409);
    await request('admin/appeals',other,undefined,403);
    const pending=(await request('admin/appeals',admin)).find(row=>row._id===notice._id);
    assert.equal(pending.appealText,message);
    assert.ok((await alerts(admin)).some(row=>row.href.includes(notice._id)));
    const verdict={decision:'accepted',response:'Ownership verified.'};
    await request('admin/'+path,seller,verdict,403);
    await request('admin/'+path,admin,verdict);
    await request('admin/'+path,admin,verdict,409);
    const reviewed=(await request('appeals',seller)).find(row=>row._id===notice._id);
    assert.equal(reviewed.status,'accepted');
    assert.equal(reviewed.response,verdict.response);
    const restored=await detail();
    assert.equal(restored.business.id,shop.id);
    assert.equal(restored.product._id,item._id);
    assert.deepEqual(await request(image),original);
  }
});

test('a banned member can appeal after verification but must sign in again after acceptance',async t=>{
  const {request,login,admin,seller,act}=await demo(t);
  await act('users','friend','ban','Please clarify your activity.');
  await request('appeals',seller,undefined,[401,403]);
  assert.ok(!await login('friend',401,'IncorrectPass24!'));
  const restricted=await login('friend',403);
  assert.ok(restricted);
  await request('profile',restricted,undefined,[401,403]);
  await request('admin/appeals',restricted,undefined,[401,403]);
  const [notice]=await request('appeals',restricted);
  assert.equal(notice.action,'ban');
  assert.equal(notice.reason,'Please clarify your activity.');
  const path='appeals/'+notice._id;
  await request(path,restricted,{message:'I was updating prices for our team.'});
  await request('admin/'+path,admin,{decision:'accepted',response:'Explanation accepted.'});
  await request('profile',restricted,undefined,[401,403]);
  const fresh=await login('friend');
  assert.equal((await request('me',fresh)).user,'friend');
  assert.equal((await request('appeals',fresh))[0].status,'accepted');
});

test('report review gives only the admin reason to the owner and supports a declined appeal',async t=>{
  const {request,admin,seller,alerts,act}=await demo(t);
  const reporter=await request('auth/register','',{handle:'reviewer2',password:'ExamplePass24!'});
  const shop=await request('listings',seller,{name:'Art club',description:'Prints',category:'Art & design'},201);
  const item=await request('listings/'+shop.id+'/products',seller,{name:'Postcard',description:'Student prints',kind:'Free'},201);
  await request('reports',reporter,{product:item._id,reason:'Keep reporter comments private'});
  const [report]=await request('reports',admin);
  await request('reports/'+encodeURIComponent(report._id)+'/resolve',admin,{archive:true,reason:'Image needs permission.'});
  const [notice]=await request('appeals',seller);
  assert.equal(notice.reason,'Image needs permission.');
  assert.doesNotMatch(JSON.stringify([notice,await alerts(seller)]),/Keep reporter comments private|reviewer2/);
  const path='appeals/'+notice._id;
  await request(path,seller,{message:'I asked for permission.'});
  await request('admin/'+path,admin,{decision:'declined',response:'Please provide permission before listing.'});
  assert.equal((await request('appeals',seller))[0].status,'declined');
  assert.equal((await request('admin/listings',admin)).items[0].availability,'Archived');
  assert.ok((await alerts(seller)).some(row=>row.text.includes('Please provide permission')));
  await act('listings',item._id,'restore','Permission confirmed.');
  assert.equal((await request('appeals',seller))[0].status,'reversed');
});
