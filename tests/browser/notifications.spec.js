import {test,expect} from '@playwright/test';

test.use({viewport:{width:320,height:670},hasTouch:true});
test('phone order updates open the correct request, preserve read state and exclude private plans',async ({page,request,baseURL})=>{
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
  await seller('profile',{display:'Alex',sharePass:true});
  await buyer('auth/register',{handle,password});
  await buyer('profile',{display:'Lana'});

  // A student may still have private activity stored from the earlier version.
  const group=await seller('groups',{name:'Campus adventures'});
  await seller('groups/'+group.id+'/invitations',{handle});
  const club=await seller('groups',{name:'Design studio'});
  const code=(await (await request.get('/api/groups/'+club.id)).json()).code;
  await buyer('groups/join',{code});
  await seller('groups/'+club.id+'/outings',{title:'Meet the team',place:'Campus café',time:new Date(Date.now()+86400000).toISOString()});

  const bell=page.locator('.notifyBell');
  const sheet=page.getByRole('dialog',{name:'Order updates'});
  const button=name=>sheet.getByRole('button',{name,exact:true});
  const fit=async()=>{
    await page.evaluate(()=>document.fonts.ready);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
      [...document.querySelectorAll('.kBar,.noticeBody,.noticeScroll')].every(el=>el.scrollWidth<=el.clientWidth+1))).toBe(true);
  };
  await page.goto('/');
  await bell.tap();
  await expect(sheet.getByText('No updates yet')).toBeVisible();
  await expect(sheet).not.toContainText(/invites|outings|Campus adventures|Meet the team/i);
  await expect(bell).toHaveAccessibleName('Notifications, 0 unread');
  await fit();
  await button('Close notifications').tap();

  const shop=await seller('listings',{name:'Studio Prints',description:'Prints',category:'Services'});
  const path='listings/'+shop.id+'/products';
  const item=await seller(path,{name:'A3 poster',description:'Matte',kind:'Free'});
  const place=()=>buyer(path+'/'+item._id+'/orders',{quantity:1});
  const order=await place();
  const owner=await page.context().browser().newPage({baseURL,viewport:{width:360,height:770},hasTouch:true,reducedMotion:'reduce'});
  try{
    await post(owner.request,'auth/login',{handle:'shop'+tag,password});
    await owner.goto('/');
    await expect(owner.locator('.notifyBell')).toHaveAccessibleName('Notifications, 1 unread');
    await owner.locator('.notifyBell').tap();
    await owner.getByRole('dialog',{name:'Order updates'}).getByText(/New request/).tap();
    await expect(owner).toHaveURL(/tab=received#order-/);
    await expect(owner.locator('#order-'+order.id)).toBeInViewport();
    await expect(owner.locator('.notifyBell')).toHaveAccessibleName('Notifications, 0 unread');
  }finally{await owner.close();}

  await seller('orders/'+order.id,{action:'approve'});
  await bell.tap();
  await expect(sheet.locator('.noticeItem')).toHaveCount(1);
  await fit();
  await sheet.getByText(/Order approved/).tap();
  await expect(page.locator('#order-'+order.id)).toBeInViewport();
  await expect(bell).toHaveAccessibleName('Notifications, 0 unread');
  await expect(page.locator('.kBar')).toBeVisible();
  await seller('orders/'+order.id,{action:'complete'});
  await page.setViewportSize({width:390,height:844});
  await bell.tap();
  await expect(sheet.getByText(/Order completed/)).toBeVisible();
  await sheet.getByRole('button',{name:/Mark as read/}).tap();
  await expect(sheet.getByText('All caught up')).toBeVisible();
  const next=await place();
  await seller('orders/'+next.id,{action:'decline'});
  await button('Refresh notifications').tap();
  await expect(sheet.getByText(/Order declined/)).toBeVisible();
  await button('Mark all read').tap();
  await expect(sheet.getByText('All caught up')).toBeVisible();
  await fit();
  await sheet.getByRole('link',{name:'View my orders'}).tap();
  await expect(page).toHaveURL(/\/account\?view=orders$/);
  await expect(bell).toHaveAccessibleName('Notifications, 0 unread');
  expect((await (await page.request.get('/api/activity')).json()).unreadCount).toBe(1);
  expect((await (await page.request.get('/api/invitations')).json()).invitations).toHaveLength(1);
  expect(errors).toEqual([]);
});
