import {test,expect} from '@playwright/test';
import sharp from 'sharp';

test('product and shop are separate tap targets and only shared stories rotate',async ({page,request,baseURL})=>{
  expect(new URL(baseURL).hostname).toBe('127.0.0.1');
  expect((await (await request.get('/api/me')).json()).demo).toBe(true);
  const post=async (path,data)=>{
    const result=await request.post('/api/'+path,{data});
    expect(result.ok(),path+' '+result.status()).toBeTruthy();
    return result.json();
  };
  await post('auth/login',{handle:'maker',password:'CampusDemo24!'});
  const tag=Date.now().toString(36);
  const shops=[];
  for(const [i,name] of ['The Sweets Spot Co','Print club','Little ceramic workshop','Unpublished story'].entries()){
    const shop=await post('listings',{name,description:tag,category:'Food',story:'From the studio of '+name+' \u{1F353}',feature:i===3?'':'on'});
    shops.push(shop.id);
    const photo=await sharp({create:{width:96,height:104,channels:3,background:'#9c542e'}}).png().toBuffer();
    await post('listings/'+shop.id+'/products',{name:i?'Studio sample '+i:'Chocolate tiramisu',description:tag,
      photo:'data:image/png;base64,'+photo.toString('base64'),alt:'Handmade sample',kind:'Fixed',amount:10});
  }
  const {stories}=await (await request.get('/api/listings/catalog')).json();
  expect(stories.filter(shop=>shops.includes(shop.id)).map(shop=>shop.id).sort()).toEqual(shops.slice(0,3).sort());
  await page.goto('/?q='+tag+'#seller-index');
  const card=page.locator('.findCard').filter({hasText:'Chocolate tiramisu'});
  const business=card.getByRole('link',{name:'The Sweets Spot Co',exact:true});
  await expect(business).toBeVisible();
  await expect.poll(()=>page.locator('#seller-index').evaluate(node=>node.getBoundingClientRect().top)).toBeLessThan(100);
  await expect(card.locator('a svg')).toHaveCount(0);
  await expect(card.locator('.listingPrice')).toHaveText('AED 10.00');
  await business.click();
  await expect(page.locator('.detail.seller h1')).toHaveText('The Sweets Spot Co');
  await page.locator('#shop-back').click();
  await expect(business).toBeFocused();
  await expect(page).toHaveURL(new RegExp('q='+tag));
  await card.locator('.findPhoto').scrollIntoViewIfNeeded();
  const image=await card.locator('.findPhoto').boundingBox();
  await page.mouse.click(image.x+image.width/2,image.y+image.height/2);
  await expect(page.locator('.productDetails h1')).toHaveText('Chocolate tiramisu');
  await page.locator('.marketPath').getByText('Marketplace').click();
  await page.getByRole('link',{name:'Spotlight',exact:true}).click();
  const current=page.locator('.storyWords h3 a');
  await expect(current).toBeInViewport();
  // Shops in different browser runs can have the same name. Track their distinct links.
  const storyLink=()=>current.getAttribute('href');
  const first=await storyLink();
  const cycle=new Set();
  for(const shop of stories){
    cycle.add(await storyLink());
    await page.getByRole('button',{name:'Next story'}).click();
  }
  expect(cycle.size).toBe(stories.length);
  await expect(current).toHaveAttribute('href',first);
  await expect(page.getByRole('button',{name:'Pause stories'})).toHaveCount(0);
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.clock.install();
  await page.getByRole('button',{name:'Pause stories'}).click();
  await page.clock.fastForward(13000);
  await expect(current).toHaveAttribute('href',first);
  await page.getByRole('button',{name:'Resume stories'}).click();
  await page.clock.fastForward(13000);
  await expect(current).not.toHaveAttribute('href',first);
  await page.setViewportSize({width:320,height:700});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await expect(page.locator('body')).not.toContainText(/[↗→←↓\uFE0F\u{1F353}]/u);
});

test('save a listing without leaving the grid, find it in the profile and remove it',async ({page,request,baseURL})=>{
  expect(new URL(baseURL).hostname).toBe('127.0.0.1');
  expect((await (await request.get('/api/me')).json()).demo).toBe(true);
  await page.setViewportSize({width:320,height:720});
  const post=async(client,path,data)=>{
    const result=await client.post('/api/'+path,{data});
    expect(result.ok(),path).toBeTruthy();
    return result.json();
  };
  const tag=Date.now().toString(36);
  await post(request,'auth/login',{handle:'maker',password:'CampusDemo24!'});
  const shop=await post(request,'listings',{name:'Prints '+tag,category:'Art & design',description:'Cards'});
  for(const name of ['Sun','Moon','Earth','Stars']){
    await post(request,'listings/'+shop.id+'/products',{name,kind:'Fixed',amount:10,description:'Print'});
  }
  await post(page.request,'auth/register',{handle:'buyer_'+tag,password:'CampusDemo24!'});
  await post(page.request,'profile',{display:'Ari'});
  const url='/?section=shopping&q='+tag;
  await page.goto(url);
  const save=page.locator('.quickSave');
  await expect(save).toHaveCount(4);
  for(const button of await save.all()){
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed','true');
  }
  await page.reload();
  await expect(page.locator('.quickSave[aria-pressed=true]')).toHaveCount(4);
  await page.getByLabel('Profile and settings').click();
  await page.getByRole('link',{name:'Saved listings'}).click();
  const search=page.getByRole('searchbox',{name:'Search saved listings'});
  await expect(search).toBeInViewport();
  await search.fill('moon prints');
  await expect(page.locator('.savedRow')).toHaveCount(1);
  await page.getByRole('button',{name:'Unsave Moon'}).click();
  await expect(page.locator('.savedRow')).toHaveCount(3);
  await page.goto(url);
  await expect(page.getByRole('button',{name:'Save Moon',exact:true})).toHaveAttribute('aria-pressed','false');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
