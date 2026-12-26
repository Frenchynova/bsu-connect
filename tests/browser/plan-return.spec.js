import {test,expect} from '@playwright/test';

test('a phone plan survives login and a product visit survives switching groups',async ({page,request,baseURL})=>{
  expect(new URL(baseURL).hostname).toBe('127.0.0.1');
  expect((await (await request.get('/api/me')).json()).demo).toBe(true);
  await page.setViewportSize({width:360,height:760});
  async function post(path,data){
    const response=await request.post('/api/'+path,{data});
    expect(response.ok(),path).toBeTruthy();
    return response.json();
  }
  const handle='trip_'+Date.now().toString(36);
  const password='ExamplePass24!';
  await post('auth/register',{handle,password});
  await post('profile',{display:'Rae'});
  const first=await post('groups',{name:'Studio friends'});
  await post('groups',{name:'Course friends'});
  const day=new Date(Date.now()+3*86400000).toISOString().slice(0,10);

  // The setup request and the guest browser have separate sessions.
  await page.goto('/groups?day='+day);
  await page.getByRole('button',{name:/Jebel Jais/}).click();
  await page.getByRole('button',{name:'Sign in to plan'}).click();
  await page.getByLabel('Username').fill(handle);
  await page.getByLabel('Password',{exact:true}).fill(password);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await page.getByLabel('Plan with group').selectOption(first.id);
  await expect(page.locator('#new-group')).toHaveCount(0);
  await page.getByRole('button',{name:'Plan outing',exact:true}).click();
  await expect(page.getByLabel('Meeting place')).toHaveValue('Jebel Jais');
  await expect(page.locator('input[name=time]')).toHaveValue(day+'T17:00');

  const shop=await post('listings',{name:'Prints',category:'Art & design',description:'Studio prints'});
  const item=await post('listings/'+shop.id+'/products',{name:'Poster',kind:'Free',description:'Campus poster'});
  await page.goto('/groups?id='+first.id+'&visit='+item._id);
  await page.getByRole('link',{name:'My groups',exact:true}).click();
  await page.getByRole('link',{name:/Course friends/}).click();
  await expect(page.getByLabel('Poll title')).toHaveValue('Visit Poster');
});
