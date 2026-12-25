import {test,expect} from '@playwright/test';

test('seller can switch shops from an item and approve the right request on a small phone',async ({page,request,baseURL})=>{
  expect(new URL(baseURL).hostname).toBe('127.0.0.1');
  expect((await (await page.request.get('/api/me')).json()).demo).toBe(true);
  await page.setViewportSize({width:320,height:740});
  const seller=page.request;
  async function post(client,path,data){
    const response=await client.post('/api/'+path,{data});
    expect(response.ok(),path).toBe(true);
    return response.json();
  }
  const handle='studio_'+Date.now().toString(36);
  await post(seller,'auth/register',{handle,password:'CampusDemo24!'});
  await post(seller,'profile',{display:'Ari',sharePass:true});
  await post(request,'auth/login',{handle:'friend',password:'CampusDemo24!'});
  async function setup(name,title){
    const shop=await post(seller,'listings',{name,category:'Art & design',description:'Student prints'});
    const path='listings/'+shop.id+'/products';
    const product=await post(seller,path,{name:title,kind:'Fixed',amount:7.55,description:'A4 print',availability:'Available'});
    await post(request,path+'/'+product._id+'/orders',{quantity:3});
    return {shop:shop.id,product:product._id};
  }
  const first=await setup('Print studio','Screen print');
  const second=await setup('Gallery','Letterpress');
  await page.goto('/?'+new URLSearchParams(first));
  await page.locator('.sellerInbox').click();
  const row=page.locator('.orderRow');
  await expect(row).toContainText('Screen print');
  await expect(row).toContainText('AED 22.65');
  await page.getByLabel('Filter by shop').selectOption(second.shop);
  await expect(row).toContainText('Letterpress');
  expect(new URL(page.url()).searchParams.has('product')).toBe(false);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await row.getByRole('button',{name:'Approve'}).click();
  const dialog=page.getByRole('dialog');
  await expect(dialog).toContainText('Letterpress');
  await dialog.getByRole('button',{name:'Approve'}).click();
  await expect(row).toHaveAttribute('data-state','approved');
  await page.getByLabel('Filter by shop').selectOption(first.shop);
  await expect(row).toHaveAttribute('data-state','pending');
});
