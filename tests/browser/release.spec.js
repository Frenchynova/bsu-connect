import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import sharp from 'sharp';

async function post(request,path,data,status=200){
  const response=await request.post('/api/'+path,{data});
  expect(response.status(),`${path}: ${await response.text()}`).toBe(status);
  return response.json();
}

async function register(request,name){
  const handle=`${name}_${Date.now().toString(36)}`;
  await post(request,'auth/register',{handle,password:'ExamplePass24!'});
  return handle;
}

function image(){
  return sharp({create:{width:240,height:160,channels:3,background:'#9e735b'}}).png().toBuffer();
}

async function checkAccessibility(page,browserName){
  if(browserName!=='chromium')return;
  const {violations}=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa']).analyze();
  expect(violations.map(({id,nodes})=>({id,elements:nodes.map(node=>node.target)}))).toEqual([]);
}

test('the 320px marketplace keeps browsing available without loading WebGL when motion is reduced',async ({page,browserName})=>{
  await page.setViewportSize({width:320,height:740});
  const requests=[];
  page.on('request',request=>requests.push(request.url()));
  await page.goto('/');
  await expect(page.locator('.kHero')).toBeVisible();
  const menu=page.getByLabel('Profile and settings');
  await menu.click();
  const dark=page.getByRole('switch',{name:'Dark mode'});
  await dark.click();
  await page.keyboard.press('Escape');
  await expect(menu).toBeFocused();
  await page.getByRole('navigation',{name:'Main navigation'}).getByText('Shopping').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await expect(page.getByRole('heading',{name:'Shopping',exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
  expect(requests.some(url=>url.endsWith('/campus-counter.js'))).toBe(false);
  await checkAccessibility(page,browserName);
});

test('filters persist on reload and archived photos leave the public catalogue',async ({page,browserName})=>{
  const seller=await register(page.request,'seller');
  await post(page.request,'profile/skip',{});
  const search=`${browserName} ${seller} press`;
  const shop=await post(page.request,'listings',{name:`${search} studio`,category:'Art & design',description:'Student prints'},201);
  const products=`listings/${shop.id}/products`;
  const print={name:`${search} postcard`,description:'Small edition',kind:'Fixed',amount:15,availability:'Available',alt:'Warm paper print'};
  const product=await post(page.request,products,{...print,photo:`data:image/png;base64,${(await image()).toString('base64')}`},201);
  await post(page.request,products,{...print,name:`${search} poster`,amount:75},201);
  await post(page.request,'auth/logout',{});
  await page.goto('/?section=shopping');
  const query=page.getByRole('searchbox');
  await query.fill(search);
  const printLink=page.getByRole('link',{name:new RegExp(print.name,'i')});
  const poster=page.getByRole('link',{name:new RegExp(`${search} poster`,'i')});
  await expect(printLink).toBeVisible();
  await expect(poster).toBeVisible();
  await page.getByRole('button',{name:/^Filters/}).click();
  const budget=page.getByRole('radio',{name:'Under AED 50'});
  await budget.check();
  await expect(printLink).toBeVisible();
  await expect(poster).toHaveCount(0);
  await page.reload();
  await expect(query).toHaveValue(search);
  await expect(page.getByRole('group',{name:'Active filters'}).getByText('Under AED 50')).toBeVisible();
  await page.getByRole('button',{name:/^Filters/}).click();
  await expect(budget).toBeChecked();
  await expect(printLink).toBeVisible();
  const asset=`/api/products/${product._id}/image`;
  expect((await page.request.get(asset)).status()).toBe(200);
  await post(page.request,'auth/login',{handle:seller,password:'ExamplePass24!'});
  await post(page.request,`${products}/${product._id}/edit`,{...print,availability:'Archived'});
  expect((await page.request.get(asset)).status()).toBe(200);
  await post(page.request,'auth/logout',{});
  expect((await page.request.get(asset)).status()).toBe(404);
  await page.reload();
  await expect(page.getByText(/No products match/)).toBeVisible();
  await expect(printLink).toHaveCount(0);
});

test('a student can upload a cover, share their pass and receive a report',async ({page,browserName})=>{
  const handle=await register(page.request,'profile');
  await page.goto('/account');
  await page.getByLabel('Display name').fill('Alex from the print room');
  await page.getByLabel('Cover photo',{exact:true}).setInputFiles({name:'cover.png',mimeType:'image/png',buffer:await image()});
  await page.getByRole('checkbox',{name:'Share my campus pass'}).check();
  await page.getByRole('button',{name:'Save and continue'}).click();
  await expect(page.getByRole('heading',{name:'Alex from the print room'})).toBeVisible();
  await post(page.request,'auth/logout',{});
  await register(page.request,'reporter');
  await post(page.request,'profile/skip',{});
  await page.goto(`/pass/${handle}`);
  await expect(page.getByRole('heading',{name:'Alex from the print room'})).toBeVisible();
  await expect.poll(()=>page.locator('.passCoverImage').evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);
  const report=page.getByRole('button',{name:'Report campus pass'});
  await report.click();
  await page.getByLabel('Reason',{exact:true}).fill('Please review the cover image.');
  await checkAccessibility(page,browserName);
  await page.getByRole('button',{name:'Send report'}).click();
  await expect(page.getByRole('status').filter({hasText:'Campus pass reported for review.'})).toBeVisible();
});

test('marking two inbox pages as read keeps both pages and keyboard focus',async ({page,browserName})=>{
  await register(page.request,'inbox');
  await post(page.request,'profile/skip',{});
  const group=await post(page.request,'groups',{name:'Test print room'},201);
  const time=new Date(Date.now()+2*86400000).toISOString();
  for(let i=1;i<=24;i++){
    await post(page.request,`groups/${group.id}/outings`,{title:`Browser studio visit ${i}`,place:'Print room',time},201);
  }
  await page.goto('/groups?view=inbox');
  const rows=page.locator('.inboxEvents > li');
  await expect(rows).toHaveCount(20);
  await page.getByRole('button',{name:'Load older updates'}).click();
  await expect(rows).toHaveCount(24);
  const mark=page.getByRole('button',{name:'Mark shown as read'});
  await mark.focus();
  await mark.press('Enter');
  await expect(page.getByRole('status').filter({hasText:'Shown updates marked as read.'})).toBeVisible();
  await expect(rows).toHaveCount(24);
  await expect(page.locator('.inboxEvents [data-unread="true"]')).toHaveCount(0);
  await expect(mark).toBeFocused();
  await checkAccessibility(page,browserName);
});

test('phone sign-in, campus pass and outings controls fit and stay usable',async ({page,browserName})=>{
  await page.setViewportSize({width:320,height:740});
  const checkWidth=async()=>{
    await page.evaluate(()=>document.fonts.ready);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
  };
  await page.goto('/login');
  await page.getByRole('button',{name:'Show password'}).click();
  await expect(page.getByLabel('Password',{exact:true})).toHaveAttribute('type','text');
  await checkWidth();
  await checkAccessibility(page,browserName);

  await register(page.request,'mobile');
  await post(page.request,'profile',{display:'Lina Jacob',sharePass:true});
  await post(page.request,'groups',{name:'Weekend outings'},201);
  await page.goto('/account');
  await expect(page.getByRole('heading',{name:'Lina Jacob'})).toBeVisible();
  await checkWidth();
  await checkAccessibility(page,browserName);
  await page.getByRole('link',{name:'View pass',exact:true}).click();
  await expect(page.locator('.sharedPassCard')).toBeVisible();
  await checkWidth();

  await page.getByRole('navigation',{name:'Main navigation'}).getByText('Outings').click();
  const ticket=page.locator('.tripAction');
  await expect(ticket).toContainText('Pick a date');
  await page.getByRole('button',{name:'Next ticket'}).click();
  await expect(ticket).toContainText('Join with a code');
  await page.getByRole('group',{name:'Outing tickets'}).press('ArrowLeft');
  await expect(ticket).toContainText('Pick a date');
  const next=await page.getByRole('button',{name:'Next ticket'}).boundingBox();
  const map=await page.getByRole('button',{name:'Explore in 3D'}).boundingBox();
  expect(next.x+next.width<=map.x || next.y+next.height<=map.y).toBe(true);
  await checkWidth();
  await checkAccessibility(page,browserName);
  await ticket.click();
  await expect(page).toHaveURL(/#outing-calendar$/);
  await expect(page.locator('#outing-calendar')).toBeInViewport();
});

test('service search combines provider and offer, then narrows and resets on a phone',async ({page,baseURL,browserName})=>{
  expect(new URL(baseURL).hostname).toBe('127.0.0.1');
  expect((await (await page.request.get('/api/me')).json()).demo).toBe(true);
  await page.setViewportSize({width:320,height:660});
  const tag=await register(page.request,'lens');
  await post(page.request,'profile',{display:'Taylor',sharePass:true});
  const {id}=await post(page.request,'listings',{name:tag,category:'Services',description:'Portrait studio'},201);
  for(const [name,amount] of [['Mini session',25],['Group session',80],['Trial session',0]]){
    await post(page.request,'listings/'+id+'/products',{name,kind:amount?'Fixed':'Free',amount,description:'Outdoor photos'},201);
  }
  await post(page.request,'auth/logout',{});
  await page.goto('/?section=services');
  const search=page.getByRole('searchbox');
  await search.fill('session   '+tag);
  await page.getByLabel('Sort by').selectOption('price-desc');
  const titles=page.locator('.findProduct strong');
  await expect(titles).toHaveText(['Group session','Mini session','Trial session']);
  await page.getByRole('button',{name:'Filters'}).click();
  const sheet=page.getByRole('dialog');
  await expect(sheet.getByText('Category')).toHaveCount(0);
  await sheet.getByLabel('Free',{exact:true}).check();
  await expect(sheet.getByRole('status')).toHaveText('1 service · 1 provider');
  await checkAccessibility(page,browserName);
  await sheet.getByRole('button',{name:'Show results'}).click();
  await expect(titles).toHaveText(['Trial session']);
  await page.reload();
  await expect(titles).toHaveText(['Trial session']);
  await page.getByRole('button',{name:'Remove Free filter'}).click();
  await expect(titles).toHaveCount(3);
  await search.fill(tag+' nonexistent');
  await page.getByRole('button',{name:'Show all services'}).click();
  await expect(search).toHaveValue('');
  await expect(page.getByLabel('Sort by')).toHaveValue('');
  await expect(page.locator('.findCard').filter({hasText:tag}).getByRole('link',{name:/Mini session/})).toBeVisible();
  await expect(page).toHaveURL(/\?section=services$/);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
