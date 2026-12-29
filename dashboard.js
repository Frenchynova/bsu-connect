import {availability,categories} from './catalog.js';

const pageSize = 15;
const actions = {
  users:['ban','unban'],
  businesses:['deleteBusiness'],
  listings:['archive','restore','deleteProduct'],
};
const statuses = {
  users:['active','banned','sellers'],
  businesses:['shops','services','empty'],
  listings:['available','sold out','archived','moderated'],
  history: Object.keys(actions),
};
const userFields = {display:1,sharePass:1,banned:1,revision:1};
const shopFields = {name:1,category:1,owner:1,created:1,revision:1};
const productFields = {name:1,shop:1,availability:1,moderated:1,previousStock:1,price:1,hasPhoto:1,created:1,revision:1};

function tally(rows,key){
  const counts=new Map();
  for(const row of rows)counts.set(row[key],(counts.get(row[key])||0)+1);
  return id=>counts.get(id)||0;
}

const identity = row => ({id:row._id,revision:row.revision??0});
const byNewest = (a,b)=>(b.created||'').localeCompare(a.created||'') || a.id.localeCompare(b.id);

// Read only directory fields. Credentials, private profile text and image bytes
// must never be copied into dashboard rows, even in the in-memory demo.
async function directory(store,section,actor,display){
  const history=section==='history';
  const [users,shops,products,reports,appeals,events]=await Promise.all([
    history ? store.count('users') : store.find('users',{},userFields),
    history ? store.count('listings') : store.find('listings',{},shopFields),
    history || section==='users' ? store.count('products') : store.find('products',{},section==='businesses'?{shop:1}:productFields),
    store.count('reports',{status:'Open'}),
    store.count('appeals',{status:'pending'}),
    history ? store.find('adminActions',{}, {name:1,section:1,at:1,actor:1,action:1,reason:1,subject:1,changes:1,previousName:1,previousCategory:1,category:1}) : null,
  ]);
  const counts={users:users.length??users,businesses:shops.length??shops,listings:products.length??products,reports,appeals};
  if(history){
    const rows=events.map(row=>({id:row._id,name:row.name,action:row.action,section:row.section,subject:row.subject,
      created:row.at,reason:row.reason,changes:row.changes,previousName:row.previousName,previousCategory:row.previousCategory,category:row.category,actor:row.actor===actor?'You':row.actor})).sort(byNewest);
    return {counts,rows};
  }

  const members=new Map(users.map(row=>[row._id,display(row,row._id)]));
  if(section==='users'){
    const owned=tally(shops,'owner');
    const rows=users.map(user=>({
      ...identity(user),name:members.get(user._id),self:user._id===actor,banned:Boolean(user.banned),
      shared:user.sharePass===true && !user.banned,businessCount:owned(user._id),
    })).sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
    return {counts,rows};
  }

  const ownerInfo=shop=>({owner:shop?.owner,ownerName:members.get(shop?.owner)});
  if(section==='businesses'){
    const listings=tally(products,'shop');
    const rows=shops.map(shop=>({
      ...identity(shop),...ownerInfo(shop),name:shop.name,created:shop.created,
      category:shop.category,listingCount:listings(shop._id),
    })).sort(byNewest);
    return {counts,rows};
  }
  const byShop=new Map(shops.map(shop=>[shop._id,shop]));
  const rows=products.map(item=>{
    const shop=byShop.get(item.shop);
    return {...identity(item),...ownerInfo(shop),name:item.name,created:item.created,price:item.price,
      shop:item.shop,shopName:shop?.name,availability:availability(item),moderated:Boolean(item.moderated),
      restoreTo:item.moderated?priorStock(item):undefined,hasPhoto:Boolean(item.hasPhoto && availability(item)!=='Archived')};
  }).sort(byNewest);
  return {counts,rows};
}

function priorStock(item){
  // For an older moderation hold with unknown stock, let the seller confirm availability.
  return item.previousStock==='Available'?'Available':'Sold out';
}

function matchesStatus(row,section,status){
  if(!status)return true;
  if(section==='history')return row.section===status;
  if(section==='users')return status==='sellers'?row.businessCount>0:row.banned===(status==='banned');
  if(section==='businesses')return status==='empty'?!row.listingCount:(row.category==='Services')===(status==='services');
  return status==='moderated'?row.moderated:row.availability.toLowerCase()===status;
}

export function registerDashboard(app,{store,signed,field,fail,now,privateResponse,passDisplay,hiddenPasses,businessFields,listing}){
  // This guard also protects new routes added under /api/admin.
  app.use('/api/admin',(req,res,next)=>{
    privateResponse(res);
    signed(req);
    if(!req.admin)fail(403,'Administrator access required.');
    next();
  });

  const editPath='/api/admin/businesses/:id/edit';
  async function getShop(id){
    const shop=await store.get('listings',id);
    if(!shop)fail(404,'This business is no longer available.');
    return shop;
  }
  app.get(editPath,async(req,res)=>{
    const shop=await getShop(req.params.id);
    const photos=await store.find('products',{shop:shop._id,hasPhoto:true},{name:1,availability:1,moderated:1,created:1});
    const products=photos.filter(p=>availability(p)!=='Archived' && !p.moderated)
      .sort((a,b)=>(b.created||'').localeCompare(a.created||''))
      .map(p=>({_id:p._id,name:p.name,hasPhoto:true}));
    res.json({categories,shop:{...listing(shop),revision:shop.revision??0,products}});
  });
  app.post(editPath,async(req,res)=>{
    const row=await getShop(req.params.id);
    const input=req.body||{};
    if(input.revision!==(row.revision??0))fail(409,'This business changed. Reopen the editor to see the latest version.');
    const reason=field(input.reason,200,'reason for editing');
    if(input.feature==='on' && !row.story)fail(403,'Only the shop team can opt into Spotlight.');
    // An admin can correct the public shop details. Only take fields from the storefront form
    // so a correction cannot replace the shop owner, team or custom layout.
    const fields=await businessFields(input,row._id);
    const changes=[];
    for(const [key,label] of Object.entries({name:'Name',category:'Category',description:'Description',contact:'Contact link',cover:'Cover',coverProduct:'Cover',story:'Spotlight story'})){
      if(Object.hasOwn(fields,key) && (fields[key]??'')!==(row[key]??'') && !changes.includes(label))changes.push(label);
    }
    if(!changes.length)fail(400,'Change at least one business detail before saving.');
    const entry={action:'editBusiness',section:'businesses',actor:req.user,at:now(),reason,changes,
      subject:row._id,owner:row.owner,name:fields.name,previousName:row.name,category:fields.category,previousCategory:row.category};
    await store.editBusiness(row,fields,entry);
    res.json({ok:true,name:fields.name,changes});
  });

  app.get('/api/admin/:section',async(req,res)=>{
    const {section}=req.params;
    if(!Object.hasOwn(statuses,section))fail(404,'Unknown dashboard section.');
    const {q='',status='',owner='',shop='',page='1'}=req.query;
    if(![q,status,owner,shop,page].every(v=>typeof v==='string' && v.length<=100) ||
        (status && !statuses[section].includes(status)) || !/^[1-9][0-9]{0,6}$/.test(page))fail(400,'Check the dashboard filters.');

    const {counts,rows}=await directory(store,section,req.user,passDisplay);
    const search=q.trim().replace(/^@/,'').toLowerCase();
    const results=rows.filter(row=>{
      if((owner && row.owner!==owner) || (shop && row.shop!==shop) || !matchesStatus(row,section,status))return false;
      return !search || [row.name,row.previousName,row.id,row.category,row.ownerName,row.owner,row.shopName,row.reason,row.action,row.subject]
        .some(v=>v?.toLowerCase().includes(search));
    });
    const pages=Math.max(1,Math.ceil(results.length/pageSize));
    const current=Math.min(Number(page),pages);
    const items=results.slice((current-1)*pageSize,current*pageSize);
    if(section==='users' && items.some(row=>row.shared)){
      const hidden=await hiddenPasses(items.map(row=>row.id));
      for(const row of items)if(hidden.has(row.id))row.shared=false;
    }
    res.json({counts,items,total:results.length,page:current,pages});
  });

  app.post('/api/admin/:section/:id/action',async(req,res)=>{
    const {section,id}=req.params;
    const {action,revision}=req.body||{};
    if(!Object.hasOwn(actions,section) || !actions[section].includes(action))fail(400,'Choose a valid action.');
    const reason=field(req.body.reason,200,'review reason');
    const table={users:'users',businesses:'listings',listings:'products'}[section];
    const fields={users:{...userFields,passwordVersion:1},businesses:shopFields,listings:productFields}[section];
    const [target]=await store.find(table,{_id:id},fields);
    if(!target)fail(404,'This entry is no longer available.');
    if(revision!==(target.revision??0))fail(409,'This entry changed. Refresh before taking action.');
    const name=section==='users'?passDisplay(target,id):target.name;
    const decision={actor:req.user,at:now(),action,section,subject:id,name,reason};
    if(section==='users'){
      if(id===req.user)fail(403,'You cannot ban your own account.');
      const banned=action==='ban';
      if(Boolean(target.banned)===banned)fail(409,'Account status changed. Refresh the dashboard.');
      await store.reviewAccount(null,decision,target,banned);
    }else if(section==='businesses'){
      await store.deleteBusiness(id,target.owner,{target,decision});
    }else if(action==='deleteProduct'){
      await store.deleteProduct(target.shop,id,{target,decision});
    }else{
      const archive=action==='archive';
      if(archive?availability(target)==='Archived':!target.moderated)fail(409,'Only an admin archive can be reversed here.');
      const changes={moderated:archive,availability:archive?'Archived':priorStock(target),
        previousStock:archive?availability(target):null,stockChanged:decision.at};
      await store.moderateListing(target,changes,decision);
    }
    res.json({ok:true});
  });
}
