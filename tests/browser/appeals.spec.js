import {test,expect} from '@playwright/test';

test('a banned member can reach the private appeal form and the admin can answer on a phone',async({page,baseURL,browser},testInfo)=>{
  expect(new URL(baseURL).hostname).toBe('127.0.0.1');
  expect((await (await page.request.get('/api/me')).json()).demo).toBe(true);
  const member=await browser.newPage({baseURL,viewport:{width:320,height:720},reducedMotion:'reduce'});
  const handle='testappeal'+Date.now().toString(36);
  const password='TemporaryTest24!';
  const button=(p,name)=>p.getByRole('button',{name,exact:true});
  const fit=async(p,label)=>{
    await p.evaluate(()=>document.fonts.ready);
    expect(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
    await p.screenshot({path:testInfo.outputPath(label+'.png')});
  };
  try{
    await member.request.post('/api/auth/register',{data:{handle,password}});
    await member.request.post('/api/profile/skip',{data:{}});
    await page.request.post('/api/auth/login',{data:{handle:'maker',password:'CampusDemo24!'}});
    const {items}=await (await page.request.get('/api/admin/users?q='+handle)).json();
    const data={action:'ban',revision:items[0].revision,reason:'Please explain the repeated posts.'};
    expect((await page.request.post('/api/admin/users/'+handle+'/action',{data})).ok()).toBe(true);
    await member.goto('/login');
    await member.locator('[name=handle]').fill(handle);
    await member.locator('[name=password]').fill(password);
    await member.locator('form button').filter({hasText:'Sign in'}).click();
    await expect(member.getByText(data.reason)).toBeVisible();
    await fit(member,'notice');
    await button(member,'Appeal decision').click();
    const message='A temporary connection problem sent my post twice.';
    await member.getByLabel('Your appeal').fill(message);
    await button(member,'Send appeal').click();
    await expect(member.getByText('Under review')).toBeVisible();
    await page.goto('/account?view=admin');
    await page.locator('.notifyBell').click();
    await page.locator('.noticeItem a').filter({hasText:'New appeal'}).first().click();
    const card=page.locator('.appealCase').filter({hasText:handle});
    await expect(card.getByText(message)).toBeVisible();
    await card.getByRole('button',{name:'Approve',exact:true}).click();
    const reply='Thanks for clarifying. Access restored.';
    await card.getByLabel('Reply to member').fill(reply);
    await fit(page,'review');
    await button(page,'Confirm approval').click();
    await expect(page.getByText(/Appeal approved/)).toBeVisible();
    await member.request.post('/api/auth/login',{data:{handle,password}});
    await member.goto('/account');
    await member.locator('.notifyBell').click();
    await member.locator('.noticeItem a').filter({hasText:'Appeal accepted'}).click();
    await expect(member.locator('.appealCase').getByText(reply)).toBeVisible();
    await fit(member,'result');
  }finally{await member.close();}
});
