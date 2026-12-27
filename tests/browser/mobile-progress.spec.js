import {test,expect} from '@playwright/test';

test.use({viewport:{width:360,height:740},hasTouch:true,reducedMotion:'no-preference'});

test('return from a product to its card in the second batch of phone results',async ({page,request,baseURL})=>{
  expect(new URL(baseURL).hostname).toBe('127.0.0.1');
  expect((await (await request.get('/api/me')).json()).demo).toBe(true);
  async function post(path,data){
    const response=await request.post('/api/'+path,{data});
    expect(response.ok(),path).toBeTruthy();
    return response.json();
  }
  await post('auth/login',{handle:'maker',password:'CampusDemo24!'});
  const tag='ink'+Date.now().toString(36);
  const shop=await post('listings',{name:'Campus prints',description:tag,category:'Art & design'});
  for(let i=1;i<=13;i++){
    await post('listings/'+shop.id+'/products',{name:'Print '+i,description:tag,kind:'Free'});
  }
  await page.goto('/?section=shopping&q='+tag);
  await page.getByRole('button',{name:'More products'}).tap();
  const card=page.locator('.findCard').nth(12);
  const title=await card.locator('strong').innerText();
  const product=card.locator('.findProduct');
  await product.tap();
  await expect(page.locator('.productDetails h1')).toHaveText(title);
  await page.locator('#product-return').tap();
  await expect(page).toHaveURL(new RegExp('q='+tag+'$'));
  await expect(product).toBeFocused();
  await expect(card).toBeInViewport({ratio:0.95});
  await card.locator('.businessName').tap();
  await expect(page.locator('.detail.seller h1')).toHaveText('Campus prints');
});

test('illustrations pause out of view and respect the motion controls',async ({page})=>{
  await page.setViewportSize({width:320,height:540});
  await page.goto('/');
  await expect(page.locator('.siteArrival')).toHaveCount(0);
  const eyes=page.locator('.kHero .inkBlink').first();
  await expect(eyes).toHaveCSS('animation-play-state','running');
  await expect(eyes).toHaveCSS('animation-name','kBlink');
  await page.getByLabel('Profile and settings').tap();
  const motion=page.getByRole('switch',{name:'Motion'});
  await motion.tap();
  await expect(eyes).toHaveCSS('animation-name','none');
  await motion.tap();
  await expect(eyes).toHaveCSS('animation-name','kBlink');
  await page.keyboard.press('Escape');
  await expect(page.locator('.siteArrival')).toHaveCount(0);
  await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
  await expect(page.locator('.kHero')).not.toBeInViewport();
  await expect(eyes).toHaveCSS('animation-play-state','paused');
  await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
  await expect(eyes).toHaveCSS('animation-play-state','running');
  await page.emulateMedia({reducedMotion:'reduce'});
  await expect(eyes).toHaveCSS('animation-name','none');
});

test('the notification sheet plays its own artwork and pauses the page behind it',async ({page,baseURL})=>{
  expect(new URL(baseURL).hostname).toBe('127.0.0.1');
  expect((await (await page.request.get('/api/me')).json()).demo).toBe(true);
  const login=await page.request.post('/api/auth/login',{data:{handle:'friend',password:'CampusDemo24!'}});
  expect(login.ok()).toBe(true);
  await page.goto('/');
  await expect(page.locator('.siteArrival')).toHaveCount(0);
  const eyes=page.locator('.kHero .inkBlink').first();
  await expect(eyes).toHaveCSS('animation-play-state','running');
  await page.locator('.notifyBell').tap();
  await expect(eyes).toHaveCSS('animation-play-state','paused');
  const bell=page.locator('.bellSticker');
  await expect(bell).toHaveCSS('animation-name','quietRing');
  await expect(bell).toHaveCSS('animation-play-state','running');
  await page.getByRole('button',{name:'Close notifications'}).tap();
  await expect(eyes).toHaveCSS('animation-play-state','running');
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.locator('.notifyBell').tap();
  await expect(bell).toHaveCSS('animation-name','none');
});
