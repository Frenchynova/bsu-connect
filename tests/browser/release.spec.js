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
  const galleryPoster = page.locator('.clipPhoto[data-slot="0"] img');
  await expect(galleryPoster).toBeVisible();
  expect((await galleryPoster.boundingBox()).width).toBeGreaterThan(100);
  await expect(page.locator('.wireClip canvas')).toBeHidden();
  const gallery=page.getByRole('group',{name:'Gallery departments'});
  const first=gallery.getByRole('button',{name:'Browse Fashion'});
  await first.focus();
  await first.press('ArrowRight');
  await expect(gallery.getByRole('button',{name:'Browse Art & design'})).toBeVisible();
  await gallery.getByRole('button',{name:'Browse Art & design'}).press('ArrowLeft');
  await expect(page.getByRole('button',{name:'Browse Fashion'})).toBeVisible();
  await page.getByRole('button',{name:'Browse Fashion'}).press('Enter');
  await expect(page).toHaveURL(/category=Fashion/);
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
  await page.goto('/');
  const query=page.getByRole('searchbox');
  await query.fill(search);
  const printLink=page.getByRole('link',{name:new RegExp(print.name,'i')});
  const poster=page.getByRole('link',{name:new RegExp(`${search} poster`,'i')});
  await expect(printLink).toBeVisible();
  await expect(poster).toBeVisible();
  await page.locator('.quadFacets summary').click();
  const budget=page.getByRole('checkbox',{name:'Under AED 50'});
  await budget.check();
  await expect(printLink).toBeVisible();
  await expect(poster).toHaveCount(0);
  await page.reload();
  await expect(query).toHaveValue(search);
  await expect(page.getByRole('group',{name:'Active filters'}).getByText('Under AED 50')).toBeVisible();
  await page.locator('.quadFacets summary').click();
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
