import {test,expect} from '@playwright/test';
import sharp from 'sharp';

// Use an isolated local demo. Exercise direct requests too, since hiding a
// button alone cannot prevent a member from deleting someone else's work.
test('owner actions remove only their own data and revoke old links',async ({page,request,baseURL})=>{
  const api=page.request;
  expect(new URL(baseURL).hostname).toBe('127.0.0.1');
  expect((await (await api.get('/api/me')).json()).demo).toBe(true);
  const post=async (client,path,data={},status=200)=>{
    const reply=await client.post('/api/'+path,{data});
    expect(reply.status(),path).toBe(status);
    return reply.json();
  };
  const handle='study_'+Date.now().toString(36);
  await post(api,'auth/register',{handle,password:'CampusDemo24!'});
  await post(api,'profile',{display:'Ari Malik',course:'Graphic Design',interest:'Film photography',sharePass:true});
  await post(api,'auth/logout');
  await page.goto('/login');
  await page.getByLabel('Username').fill(handle);
  await page.getByLabel('Password',{exact:true}).fill('CampusDemo24!');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page.locator('.memberCard h1')).toBeVisible();
  await post(request,'auth/login',{handle:'maker',password:'CampusDemo24!'});
  const shop=await post(api,'listings',{name:'Tiny store',category:'Art & design',description:'Art prints'},201);
  const other=await post(api,'listings',{name:'Other store',category:'Art & design',description:'Pins'},201);
  const listing='listings/'+shop.id;
  const photo=await sharp({create:{width:72,height:80,channels:3,background:'red'}}).png().toBuffer();
  const item={name:'Poster',price:'AED 20',description:'Screen print',photo:'data:image/png;base64,'+photo.toString('base64'),alt:'Print'};
  const first=await post(api,listing+'/products',item,201);
  const second=await post(api,listing+'/products',item,201);
  await post(api,'canvas/shop/'+shop.id,{revision:0,color:'#fe3500',stickers:[]});
  await post(request,'products/'+second._id+'/bookmark',{saved:true});
  await post(request,listing+'/delete',{},403);
  await post(request,listing+'/products/'+first._id+'/delete',{},403);
  await post(api,'listings/'+other.id+'/products/'+first._id+'/delete',{},404);
  const group=await post(api,'groups',{name:'Print club'},201);
  const path='groups/'+group.id;
  const {code}=await (await api.get('/api/'+path)).json();
  await post(request,'groups/join',{code});
  await post(request,path+'/delete',{},403);
  await post(request,path+'/rename',{name:'Changed'},403);
  await post(api,path+'/outings',{title:'Visit',place:'Studio',time:new Date(Date.now()+86400000).toISOString()},201);
  async function remove(kind){
    const name='Delete '+kind;
    await page.getByRole('button',{name,exact:true}).first().click();
    const dialog=page.getByRole('dialog');
    if(kind!=='product')await dialog.getByRole('checkbox').check();
    await dialog.getByRole('button',{name,exact:true}).click();
    await expect(dialog).toHaveCount(0);
  }
  await page.goto('/?shop='+shop.id);
  await page.getByRole('button',{name:'Delete business'}).click();
  await page.getByRole('button',{name:'Cancel',exact:true}).click();
  await expect(page.locator('.productCards article')).toHaveCount(2);
  await page.goto('/?shop='+shop.id+'&product='+first._id);
  await remove('product');
  await expect(page.locator('.productCards article')).toHaveCount(1);
  expect((await api.get('/api/products/'+first._id+'/image')).status()).toBe(404);
  await remove('business');
  await expect(page.getByRole('heading',{name:'Shopping',exact:true})).toBeVisible();
  expect((await api.get('/api/canvas/shop/'+shop.id)).status()).toBe(404);
  expect((await api.get('/api/products/'+second._id+'/image')).status()).toBe(404);
  expect((await (await request.get('/api/desk')).json()).saved).toHaveLength(0);
  expect((await (await api.get('/api/desk')).json()).shops.map(s=>s.id)).toContain(other.id);
  await page.goto('/groups?id='+group.id);
  await page.getByText('Group settings',{exact:true}).click();
  await page.getByRole('button',{name:'Rename group'}).click();
  await page.getByLabel('Group name').fill('Design club');
  await page.getByRole('button',{name:'Save name'}).click();
  await expect(page.locator('.tripGroup h1')).toHaveText('Design club');
  await remove('group');
  await expect(page).toHaveURL(/\/groups$/);
  expect((await request.get('/api/'+path)).status()).toBe(404);
  await post(request,'invite-preview',{code},404);
  const session=await post(api,'auth/password',{current:'CampusDemo24!',password:'NewLocalPass123!'});
  expect(session.ok).toBe(true);
  expect((await api.get('/api/desk')).status()).toBe(200);
});
