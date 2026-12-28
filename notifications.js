import {createHash} from 'node:crypto';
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
      const label=o.cancelledBy==='buyer'?'Buyer cancelled':o.cancelledBy==='shop-removed'?'Shop closed · Order cancelled':o.cancelledBy==='listing-removed'?'Listing removed · Order cancelled':orderLabel[o.status];
      return {id:'order:'+o._id+':'+o.status,type:'orders',at:o.updated||o.created,
        ...(!summary && {title:o.shopName,text:label+' · '+o.productName,
          href:'/account?view=orders'+(seller?'&tab=received':'')+'#order-'+encodeURIComponent(o._id)})};
    });
  }

  async function reports(summary){
    const fields={created:1,...(!summary && {kind:1,name:1})};
    const open=await store.find('reports',{status:'Open'},fields);
    return open.map(report=>{
      // Refiling a resolved report reuses the database key, but needs its own read receipt.
      const id='report:'+createHash('sha256').update(report._id+'|'+report.created).digest('hex');
      const title=report.kind==='shop'?'Business reported':report.kind==='pass'?'Profile reported':'Listing reported';
      return {id,type:'reports',at:report.created,
        ...(!summary && {title,text:report.name || 'Review report',
          href:'/account?view=reports#report-'+encodeURIComponent(report._id)})};
    });
  }

  async function personal(account,summary,includeReports){
    const { _id:user, notificationsSeen='', orderNotificationsSeen='' }=account;
    const seen=orderNotificationsSeen>notificationsSeen?orderNotificationsSeen:notificationsSeen;
    const [sales,flags]=await Promise.all([orders(user,summary),includeReports?reports(summary):[]]);
    const rows=sales.concat(flags);
    // Neither the legacy read time nor the orders watermark can mark a report read.
    for(const row of rows)row.read=row.type==='orders' && row.at<=seen;
    const keys=rows.filter(row=>!row.read).map(row=>user+':'+row.id);
    const receipts=keys.length?await store.find('notificationReads',{_id:{$in:keys}},{_id:1}):[];
    const read=new Set(receipts.map(r=>r._id));
    for(const row of rows)row.read ||= read.has(user+':'+row.id);
    return rows;
  }

  async function markRead(user,rows){
    for(let start=0;start<rows.length;start+=50){
      await Promise.all(rows.slice(start,start+50).map(row=>store.put('notificationReads',user+':'+row.id,{user})));
    }
  }

  app.get('/api/notifications',async(req,res)=>{
    const user=signed(req),asOf=now();
    const {type='all',before,summary}=req.query;
    if(!['all','orders'].includes(type))fail(400,'Choose a valid notification feed.');
    let boundary;
    if(before!==undefined){
      if(typeof before!=='string' || !/^[^|]{24}\|[\w:-]{1,100}$/.test(before) || !validTime(before.slice(0,24)))fail(400,'Refresh notifications.');
      boundary={at:before.slice(0,24),id:before.slice(25)};
    }
    const countOnly=summary==='1';
    const includeReports=req.admin && type==='all';
    const rows=await personal(req.account,countOnly,includeReports);
    const counts={orders:0,...(includeReports && {reports:0})};
    let unreadCount=0,latest='';
    for(const row of rows){
      if(row.read)continue;
      counts[row.type]++;
      unreadCount++;
      if(row.at>latest)latest=row.at;
    }
    const totals={user,counts,latest,unreadCount,asOf};
    if(countOnly)return privateResponse(res).json(totals);
    const candidates=rows.filter(row=>!boundary || compareActivity(row,boundary)>0).sort(compareActivity);
    const events=candidates.slice(0,pageSize),last=events.at(-1);
    privateResponse(res).json({...totals,events,nextCursor:candidates.length>pageSize?last.at+'|'+last.id:null});
  });

  app.post('/api/notifications/read',async(req,res)=>{
    const user=signed(req),{ids,through,type='orders'}=req.body || {};
    if(req.body?.user!==undefined && req.body.user!==user)fail(409,'Sign-in changed. Refresh the page.');
    if(through!==undefined){
      // Use the timestamp of the displayed feed, so newer alerts stay unread.
      if(!validTime(through) || through>now() || ids!==undefined || !['orders','all'].includes(type))fail(400,'Refresh notifications.');
      if(req.admin && type==='all'){
        const rows=await reports(true);
        await markRead(user,rows.filter(row=>row.at<=through));
      }
      await store.readOrdersThrough(user,through);
      return privateResponse(res).json({through});
    }
    if(!Array.isArray(ids) || !ids.length || ids.length>50 ||
        ids.some(id=>typeof id!=='string' || !id || id.length>100))fail(400,'Select up to 50 notifications.');
    const sales=ids.some(id=>id.startsWith('order:'))?await orders(user,true):[];
    const flags=req.admin && ids.some(id=>id.startsWith('report:'))?await reports(true):[];
    const visible=sales.concat(flags).filter(row=>ids.includes(row.id));
    await markRead(user,visible);
    privateResponse(res).json({readIds:visible.map(row=>row.id)});
  });
}
