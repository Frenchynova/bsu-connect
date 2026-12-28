import {test,expect} from '@playwright/test';

test('an admin can edit a storefront on a phone and the owner gets the reason',async({page,request,baseURL},testInfo)=>{
  expect(new URL(baseURL).hostname).toBe('127.0.0.1');
  expect((await (await request.get('/api/me')).json()).demo).toBe(true);
  const post=async(client,path,data)=>{
    const r=await client.post('/api/'+path,{data});
    expect(r.ok(),path).toBeTruthy();
    return r.json();
  };
  await page.setViewportSize({width:320,height:740});
  const login=(client,handle)=>post(client,'auth/login',{handle,password:'CampusDemo24!'});
  await login(request,'friend');
  const name='Art club '+Date.now().toString(36);
  const shop=await post(request,'listings',{name,description:'Printed postcards',category:'Art & design',feature:'on',story:'Prints from our studio.'});
  await login(page.request,'maker');
  await page.goto('/account?view=admin&tab=businesses');
  await page.getByRole('button',{name:'Manage '+name,exact:true}).click();
  const edit=page.getByRole('button',{name:'Edit business',exact:true});
  await edit.click();
  const dialog=page.getByRole('dialog',{name:'Edit business'});
  const fits=async()=>{
    await expect(dialog.locator('input[name=name]')).toBeVisible();
    expect(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+1 && e.getBoundingClientRect().right<=innerWidth+1)).toBe(true);
  };
  await fits();
  await dialog.getByLabel('Business name').fill(name+' Studio');
  await dialog.getByLabel('Category').selectOption('Services');
  await expect(dialog.getByText(/Saving moves/)).toBeVisible();
  await page.screenshot({path:testInfo.outputPath('editor.png')});
  await dialog.getByLabel('Shop cover').selectOption('studio.webp');
  const reason='Move the studio to Services as requested.';
  await dialog.getByLabel('Reason for editing').fill(reason);
  await dialog.getByRole('button',{name:'Save changes'}).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText(/Owner notified/)).toBeVisible();
  await page.goto('/?shop='+shop.id);
  await expect(page.locator('.shopHero h1')).toHaveText(name+' Studio');
  await edit.click();
  await fits();
  await expect(dialog.getByLabel('Category')).toHaveValue('Services');
  await expect(dialog.getByLabel('Reason for editing')).toHaveValue('');
  await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
  const notices=await (await request.get('/api/notifications')).json();
  const note=notices.events.find(event=>event.type==='business' && event.href.includes(shop.id));
  expect(note.text).toContain(reason);
  expect((await post(request,'notifications/read',{ids:[note.id]})).readIds).toEqual([note.id]);
});
