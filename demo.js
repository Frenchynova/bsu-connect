import {randomBytes} from 'node:crypto';
export async function seedDemo(store,hashPassword){
  for(const handle of ['maker','friend']){
    const salt=randomBytes(16).toString('hex');
    const hash=(await hashPassword('CampusDemo24!',salt,64)).toString('hex');
    await store.add('users',{_id:handle,salt,hash,display:handle==='maker'?'Sam':'Alex'});
  }
  const group=await store.add('groups',{name:'Weekend studio club',owner:'maker',roster:['maker','friend'],code:randomBytes(12).toString('hex')});
  const options=[1,2].map(n=>({place:'Studio entrance',time:new Date(Date.now()+86400000*n).toISOString()}));
  await store.add('outings',{group:group._id,title:'Visit the print pop-up',owner:'maker',pollOpen:true,options,ballots:[],revision:0,activity:[{id:randomBytes(12).toString('hex'),kind:'poll-opened',text:'Visit the print pop-up opened for voting',at:new Date().toISOString()}]});
}
