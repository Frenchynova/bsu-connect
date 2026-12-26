import {test,expect} from '@playwright/test';

test.use({viewport:{width:320,height:670},hasTouch:true});
test('a phone invitation, order decision and plan update open the right private pages',async ({page,request,baseURL})=>{
  expect(new URL(baseURL).hostname).toBe('127.0.0.1');
  expect((await (await request.get('/api/me')).json()).demo).toBe(true);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  async function post(client,path,data){
    const response=await client.post('/api/'+path,{data});
    expect(response.ok(),path+' '+response.status()).toBeTruthy();
    return response.json();
  }
  const tag=Date.now().toString(36),handle='buyer'+tag;
  const seller=(path,body)=>post(request,path,body);
  const buyer=(path,body)=>post(page.request,path,body);
  const password='LocalCheck24!';
  await seller('auth/register',{handle:'shop'+tag,password});
  await buyer('auth/register',{handle,password});
  await buyer('profile',{display:'Lana'});
  const group=await seller('groups',{name:'Campus adventures'});
  const club=await seller('groups',{name:'Design studio'});
  const code=(await (await request.get('/api/groups/'+club.id)).json()).code;
  await buyer('groups/join',{code});
  const plan=await seller('groups/'+club.id+'/outings',{title:'Meet the team',place:'Campus café',time:new Date(Date.now()+86400000).toISOString()});
  const owner=await page.context().browser().newPage({baseURL,viewport:{width:360,height:770},hasTouch:true,reducedMotion:'reduce'});
  try{
    await post(owner.request,'auth/login',{handle:'shop'+tag,password});
    await post(owner.request,'profile',{display:'Alex',sharePass:true});
    await owner.goto('/groups?id='+group.id+'#group-invite');
    await owner.getByLabel('Invite by username').fill('@'+handle);
    await owner.getByRole('button',{name:'Send invite'}).tap();
    await expect(owner.getByText(/Invitation sent to/)).toBeVisible();
  }finally{await owner.close();}
  const shop=await seller('listings',{name:'Studio Prints',description:'Prints',category:'Services'});
  const path='listings/'+shop.id+'/products';
  const item=await seller(path,{name:'A3 poster',description:'Matte',kind:'Free'});
  const order=await buyer(path+'/'+item._id+'/orders',{quantity:1});
  await seller('orders/'+order.id,{action:'approve'});
  const bell=page.locator('.notifyBell');
  const sheet=page.getByRole('dialog',{name:'Notifications'});
  const button=name=>sheet.getByRole('button',{name,exact:true});
  const fit=async()=>{
    await page.evaluate(()=>document.fonts.ready);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
      [...document.querySelectorAll('.kBar,.noticeBody,.noticeScroll')].every(el=>el.scrollWidth<=el.clientWidth+1))).toBe(true);
  };
  await page.goto('/');
  await expect(bell).toHaveAccessibleName('Notifications, 3 unread');
  await fit();
  await bell.tap();
  await expect(sheet.locator('.noticeItem')).toHaveCount(3);
  await fit();
  await button('Orders').tap();
  await sheet.getByText(/Order approved/).tap();
  await expect(page.locator('#order-'+order.id)).toBeInViewport();
  await expect(bell).toHaveAccessibleName('Notifications, 2 unread');
  await expect(page.locator('.kBar')).toBeVisible();
  await page.setViewportSize({width:390,height:844});
  await bell.tap();
  await button('Invites').tap();
  await sheet.getByText('Campus adventures').tap();
  await expect(page.locator('.directInvite')).toBeInViewport();
  await expect(page.getByRole('button',{name:'Copy my username'})).toBeVisible();
  await fit();
  await page.locator('.directInvite').getByRole('button',{name:'Accept'}).tap();
  await expect(page).toHaveURL(new RegExp(group.id));
  await expect(bell).toHaveAccessibleName('Notifications, 1 unread');
  await bell.tap();
  await button('Outings').tap();
  await expect(sheet.getByText(/Meet the team/)).toBeVisible();
  await button('Mark all read').tap();
  await expect(sheet.getByText('All caught up')).toBeVisible();
  await sheet.getByText(/Meet the team/).tap();
  await expect(page.locator('#outing-'+plan._id)).toBeInViewport();
  await expect(bell).toHaveAccessibleName('Notifications, 0 unread');
  expect((await (await page.request.get('/api/activity')).json()).unreadCount).toBe(0);
  expect(errors).toEqual([]);
});
