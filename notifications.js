import {compareActivity} from './inboxStore.js';

const pageSize=15;
const orderLabel={pending:'New request',approved:'Order approved',completed:'Order completed',
  declined:'Order declined',cancelled:'Order cancelled'};
const validTime=t=>typeof t==='string' && Number.isFinite(Date.parse(t)) && new Date(t).toISOString()===t;

// Recheck shop membership on every read. Each decision has a distinct read key.
export function registerNotifications({app,store,signed,fail,privateResponse,now}){
  async function orders(user,summary){
    const fields={buyer:1,status:1,cancelledBy:1,updated:1,created:1,...(!summary && {shopName:1,productName:1})};
    const [sent,shops]=await Promise.all([
      store.find('orders',{buyer:user,status:{$in:['approved','declined','completed','cancelled']}},fields),
      store.managedShops(user),
    ]);
    const incoming=shops.length ? await store.find('orders',{
      shop:{$in:shops.map(s=>s._id)},status:{$in:['pending','cancelled']},
    },fields) : [];
    const rows=[...sent.filter(o=>o.cancelledBy!=='buyer'),
      ...incoming.filter(o=>o.buyer!==user && (o.status==='pending' || o.cancelledBy==='buyer'))];
    return rows.map(o=>{
      const seller=o.buyer!==user;
      const label=o.cancelledBy==='buyer'?'Buyer cancelled':o.cancelledBy==='shop-removed'?'Shop closed · Order cancelled':orderLabel[o.status];
      return {id:'order:'+o._id+':'+o.status,type:'orders',at:o.updated||o.created,
        ...(!summary && {title:o.shopName,text:label+' · '+o.productName,
          href:'/account?view=orders'+(seller?'&tab=received':'')+'#order-'+encodeURIComponent(o._id)})};
    });
  }

  async function personal(account,summary){
    // Older versions shared a read time. Preserve that history without changing other inboxes.
    const { _id:user, notificationsSeen='', orderNotificationsSeen='' }=account;
    const seen=orderNotificationsSeen>notificationsSeen?orderNotificationsSeen:notificationsSeen;
    const rows=await orders(user,summary);
    const keys=rows.filter(row=>row.at>seen).map(row=>user+':'+row.id);
    const receipts=keys.length?await store.find('notificationReads',{_id:{$in:keys}},{_id:1}):[];
    const read=new Set(receipts.map(r=>r._id));
    for(const row of rows)row.read=row.at<=seen || read.has(user+':'+row.id);
    return rows;
  }

  app.get('/api/notifications',async(req,res)=>{
    const user=signed(req),asOf=now();
    const {type='all',before,summary}=req.query;
    if(!['all','orders'].includes(type))fail(400,'Only order updates are available.');
    let boundary;
    if(before!==undefined){
      if(typeof before!=='string' || !/^[^|]{24}\|[\w:-]{1,100}$/.test(before) || !validTime(before.slice(0,24)))fail(400,'Refresh notifications.');
      boundary={at:before.slice(0,24),id:before.slice(25)};
    }
    const countOnly=summary==='1';
    const rows=await personal(req.account,countOnly);
    let unreadCount=0,latest='';
    for(const row of rows){
      if(row.read)continue;
      unreadCount++;
      if(row.at>latest)latest=row.at;
    }
    const totals={user,counts:{orders:unreadCount},latest,unreadCount,asOf};
    if(countOnly)return privateResponse(res).json(totals);
    const candidates=rows.filter(row=>!boundary || compareActivity(row,boundary)>0).sort(compareActivity);
    const events=candidates.slice(0,pageSize),last=events.at(-1);
    privateResponse(res).json({...totals,events,nextCursor:candidates.length>pageSize?last.at+'|'+last.id:null});
  });

  app.post('/api/notifications/read',async(req,res)=>{
    const user=signed(req),{ids,through}=req.body || {};
    if(req.body?.user!==undefined && req.body.user!==user)fail(409,'Sign-in changed. Refresh the page.');
    if(through!==undefined){
      // Use the timestamp of the displayed feed, so newer alerts stay unread.
      if(!validTime(through) || through>now() || ids!==undefined)fail(400,'Refresh notifications.');
      await store.readOrdersThrough(user,through);
      return privateResponse(res).json({through});
    }
    if(!Array.isArray(ids) || !ids.length || ids.length>50 ||
        ids.some(id=>typeof id!=='string' || !id || id.length>100))fail(400,'Select up to 50 notifications.');
    const visible=(await orders(user,true)).filter(row=>ids.includes(row.id));
    await Promise.all(visible.map(row=>store.put('notificationReads',user+':'+row.id,{user})));
    privateResponse(res).json({readIds:visible.map(row=>row.id)});
  });
}
