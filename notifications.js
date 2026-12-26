import {compareActivity} from './inboxStore.js';

const pageSize=15;
const orderLabel={pending:'New request',approved:'Order approved',completed:'Order completed',
  declined:'Order declined',cancelled:'Order cancelled'};
const validTime=t=>typeof t==='string' && Number.isFinite(Date.parse(t)) && new Date(t).toISOString()===t;

// Use the current order, group roster and invitation state on every read. Removing
// access also removes the alert. Each new order decision gets its own read key.
export function registerNotifications({app,store,signed,fail,privateResponse,now,pendingInvites,eventSummary}){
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

  async function notices(user,summary=false){
    const [requests,invites]=await Promise.all([orders(user,summary),pendingInvites(user,summary)]);
    return requests.concat(invites.map(i=>({
      id:'invite:'+i.id,type:'invites',at:i.at,title:i.groupName,
      text:i.fromName+' invited you to join',href:'/groups?view=inbox&tab=invites#invite-'+encodeURIComponent(i.id),
    })));
  }

  async function personal(account,summary){
    const user=account._id,seen=account.notificationsSeen || '';
    const rows=await notices(user,summary);
    const keys=rows.filter(row=>row.at>seen).map(row=>user+':'+row.id);
    const receipts=keys.length?await store.find('notificationReads',{_id:{$in:keys}},{_id:1}):[];
    const read=new Set(receipts.map(r=>r._id));
    for(const row of rows)row.read=row.at<=seen || read.has(user+':'+row.id);
    return rows;
  }

  async function plans(account,boundary,summary){
    const user=account._id;
    const groups=await store.memberGroups(user);
    const byId=new Map(groups.map(g=>[g._id,g]));
    const filter={user,seen:account.seen || ''};
    if(summary)return {events:[],unreadCount:await store.countUnread([...byId.keys()],user,filter.seen)};
    const page=await store.activityPage([...byId.keys()],{...filter,boundary,limit:pageSize+1});
    return {unreadCount:page.unreadCount,events:page.events.map(row=>{
      const event=eventSummary(byId.get(row.group),row,row);
      return {id:event.id,type:'outings',title:event.groupName,text:event.text,href:event.href,at:event.at,read:row.read};
    })};
  }

  app.get('/api/notifications',async(req,res)=>{
    const user=signed(req),asOf=now();
    const {type='all',before,summary}=req.query;
    if(!['all','orders','invites','outings'].includes(type))fail(400,'Choose a notification category.');
    let boundary;
    if(before!==undefined){
      if(typeof before!=='string' || !/^[^|]{24}\|[\w:-]{1,100}$/.test(before) || !validTime(before.slice(0,24)))fail(400,'Refresh notifications.');
      boundary={at:before.slice(0,24),id:before.slice(25)};
    }
    const countOnly=summary==='1';
    const [rows,activity]=await Promise.all([
      personal(req.account,countOnly),plans(req.account,boundary,countOnly || (type!=='all' && type!=='outings')),
    ]);
    const counts={orders:0,invites:0,outings:activity.unreadCount};
    for(const row of rows)if(!row.read)counts[row.type]++;
    const latest=rows.reduce((t,row)=>!row.read && row.at>t?row.at:t,'');
    const totals={user,counts,latest,unreadCount:counts.orders+counts.invites+counts.outings,asOf};
    if(countOnly)return privateResponse(res).json(totals);
    const candidates=rows.filter(row=>(type==='all' || type===row.type) && (!boundary || compareActivity(row,boundary)>0))
      .concat(activity.events).sort(compareActivity);
    const events=candidates.slice(0,pageSize),last=events.at(-1);
    privateResponse(res).json({...totals,events,nextCursor:candidates.length>pageSize?last.at+'|'+last.id:null});
  });

  app.post('/api/notifications/read',async(req,res)=>{
    const user=signed(req),{ids,through}=req.body || {};
    if(req.body?.user!==undefined && req.body.user!==user)fail(409,'Sign-in changed. Refresh the page.');
    if(through!==undefined){
      // Use the timestamp of the displayed feed, so newer alerts stay unread.
      if(!validTime(through) || through>now() || ids!==undefined)fail(400,'Refresh notifications.');
      await store.readThrough(user,through);
      return privateResponse(res).json({through});
    }
    if(!Array.isArray(ids) || !ids.length || ids.length>50 ||
        ids.some(id=>typeof id!=='string' || !id || id.length>100))fail(400,'Select up to 50 notifications.');
    const mine=ids.filter(id=>/^(order|invite):/.test(id));
    const planIds=ids.filter(id=>!mine.includes(id));
    const readIds=[];
    if(mine.length){
      const visible=(await notices(user,true)).filter(row=>mine.includes(row.id));
      await Promise.all(visible.map(row=>store.put('notificationReads',user+':'+row.id,{user})));
      readIds.push(...visible.map(row=>row.id));
    }
    if(planIds.length){
      const groups=await store.memberGroups(user);
      const result=await store.markActivityRead(groups.map(g=>g._id),{user,seen:req.account.seen || '',ids:planIds});
      readIds.push(...result.readIds);
    }
    privateResponse(res).json({readIds});
  });
}
