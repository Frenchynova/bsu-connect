import {randomUUID} from 'node:crypto';

const removalWindow=30*24*60*60*1000;
const removal=action=>action==='deleteProduct' || action==='deleteBusiness';
const expired=row=>row.status==='open' && row.deadline && Date.parse(row.deadline)<=Date.now();
function conflict(message='This decision changed. Refresh and try again.'){
  throw Object.assign(new Error(message),{status:409});
}

// Where supported, delete the listing and save its recovery copy in one transaction.
// Each listing gets its own record so a shop’s photos don’t have to fit in one MongoDB document.
export function appealStore({rows,changeWhere,removeWhere,cascade}){
  const one=async(name,id,options)=>(await rows(name,{_id:id},undefined,options))[0];
  async function notify(store,user,decision,target,options,assets=[]){
    const {action,at:created,reason}=decision;
    const subject=target._id;
    if(action==='restore' || action==='unban'){
      const original=action==='restore'?'archive':'ban';
      const cases=await rows('appeals',{user,subject,action:original,status:{$in:['open','pending','declined']}},undefined,options);
      for(const row of cases){
        if(!await store.revise('appeals',row,{status:'reversed',reviewedAt:created,response:reason,reviewer:decision.actor},options))conflict();
      }
      return;
    }
    const name=action==='ban'?'Account access':target.name;
    const deadline=removal(action)?new Date(Date.parse(created)+removalWindow):null;
    const id=randomUUID();
    const record={_id:id,user,action,subject,name,reason,created,status:'open',actor:decision.actor,
      ...(deadline && {deadline:deadline.toISOString(),assetCount:assets.length}),
      ...(target.shop && {shop:target.shop})};
    for(const [collection,payload] of assets){
      await store.add('appealAssets',{caseId:id,collection,payload,expires:deadline},options);
    }
    await store.add('appeals',record,options);
  }

  async function restore(store,row,options){
    if(row.action==='ban'){
      const user=await one('users',row.user,options);
      if(!user?.banned || !await store.revise('users',user,{banned:false,passwordVersion:(user.passwordVersion||0)+1},options))conflict();
      await removeWhere('sessions',{handle:row.user},options);
      return;
    }
    if(row.shop){
      const shop=await one('listings',row.shop,options);
      if(!shop || shop.owner!==row.user)conflict('Restore the original business before approving this listing.');
    }
    if(row.action==='archive'){
      const item=await one('products',row.subject,options);
      if(!item?.moderated || item.shop!==row.shop)conflict('The listing must be restored before lifting this hold.');
      const changes={availability:item.previousStock==='Available'?'Available':'Sold out',moderated:false,
        previousStock:null,stockChanged:new Date().toISOString()};
      if(!await store.revise('products',item,changes,options))conflict();
      return;
    }
    if(!removal(row.action))conflict();
    const assets=await rows('appealAssets',{caseId:row._id},undefined,options);
    if(!assets.length || assets.length!==row.assetCount)conflict('The full recovery copy is unavailable. Nothing was restored.');
    // Never overwrite newer content or restart cancelled orders.
    for(const {collection,payload} of assets){
      if(!['listings','products','canvases'].includes(collection) || await one(collection,payload._id,options))conflict();
    }
    for(const {collection,payload} of assets){
      await store.add(collection,{...payload,revision:(payload.revision??0)+1},options);
    }
  }

  return {
    notify,
    submitAppeal(store,row,message,at){
      return cascade(async options=>{
        if(row.status!=='open' || expired(row))conflict('This decision is no longer open for appeal.');
        if(removal(row.action)){
          const copies=await rows('appealAssets',{caseId:row._id},{_id:1},options);
          if(!copies.length || copies.length!==row.assetCount)conflict('The recovery copy is unavailable.');
          // Pause expiry while the appeal is pending so the photos are still available for restoration (MongoDB, n.d.-f).
          await changeWhere('appealAssets',{caseId:row._id},{expires:null},options);
        }
        if(!await store.revise('appeals',row,{appealText:message,appealedAt:at,status:'pending'},options))conflict();
      });
    },
    decideAppeal(store,row,decision,response,reviewer,at){
      return cascade(async options=>{
        const current=await one('appeals',row._id,options);
        if(current?.status!=='pending' || reviewer===current.user)conflict();
        if(decision==='accepted')await restore(store,current,options);
        if(!await store.revise('appeals',current,{status:decision,response,reviewedAt:at,reviewer},options))conflict();
        if(removal(current.action))await removeWhere('appealAssets',{caseId:row._id},options);
        await store.add('adminActions',{name:current.name,section:current.action==='ban'?'users':current.action==='deleteBusiness'?'businesses':'listings',
          action:decision,subject:current.subject,actor:reviewer,reason:response,at},options);
      });
    },
  };
}

// Show the member the reason and reply. Omit staff names, reporter details and recovery copies.
function publicCase(row){
  const {_id,name,action,created,reason,deadline,appealText,appealedAt,response,reviewedAt}=row;
  return {_id,name,action,created,reason,deadline,appealText,appealedAt,response,reviewedAt,
    status:expired(row)?'expired':row.status};
}

export function registerAppeals(app,{store,privateResponse,signed,field,fail,now,passDisplay}){
  const member=req=>req.appealUser || signed(req);
  app.get('/api/appeals',async(req,res)=>{
    privateResponse(res);
    const notices=await store.find('appeals',{user:member(req)});
    res.json(notices.map(publicCase).sort((a,b)=>(b.reviewedAt||b.created).localeCompare(a.reviewedAt||a.created)));
  });
  app.post('/api/appeals/:id',async(req,res)=>{
    privateResponse(res);
    const user=member(req);
    const row=await store.get('appeals',req.params.id);
    if(!row || row.user!==user)fail(404,'Decision not found.');
    await store.submitAppeal(store,row,field(req.body?.message,1000,'appeal'),now());
    res.json({ok:true});
  });

  // Registered before the dashboard's generic /:section route.
  app.get('/api/admin/appeals',async(req,res)=>{
    privateResponse(res);
    signed(req);
    if(!req.admin)fail(403,'Administrator access required.');
    const cases=await store.find('appeals',{status:{$in:['pending','accepted','declined','reversed']}});
    const submitted=cases.filter(row=>row.appealedAt);
    const ids=[...new Set(submitted.map(row=>row.user))];
    const accounts=ids.length?await store.find('users',{_id:{$in:ids}},{display:1}):[];
    const names=new Map(accounts.map(a=>[a._id,passDisplay(a,a._id)]));
    res.json(submitted.sort((a,b)=>b.appealedAt.localeCompare(a.appealedAt)).map(row=>({
      ...publicCase(row),member:names.get(row.user)||'Campus member',user:row.user,subject:row.subject,
    })));
  });
  app.post('/api/admin/appeals/:id',async(req,res)=>{
    privateResponse(res);
    const actor=signed(req);
    if(!req.admin)fail(403,'Administrator access required.');
    const {decision,response}=req.body||{};
    if(!['accepted','declined'].includes(decision))fail(400,'Choose an appeal decision.');
    const row=await store.get('appeals',req.params.id);
    if(!row)fail(404,'Appeal not found.');
    if(row.user===actor)fail(403,'You cannot review your own appeal.');
    await store.decideAppeal(store,row,decision,field(response,500,'reply'),actor,now());
    res.json({ok:true});
  });
}
