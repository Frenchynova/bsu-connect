import {createHash} from 'node:crypto';
import {compareActivity} from './inboxStore.js';

const pageSize=15;
const orderLabel={pending:'New request',approved:'Order approved',completed:'Order completed',
  declined:'Order declined',cancelled:'Order cancelled'};
const actionLabel={ban:'Account banned',deleteBusiness:'Business removed',deleteProduct:'Listing removed',archive:'Listing archived'};
const outcomeLabel={accepted:'Appeal accepted',declined:'Appeal declined',reversed:'Decision reversed'};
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
      // A new report on a previously reviewed item needs its own read receipt.
      const id='report:'+createHash('sha256').update(report._id+'|'+report.created).digest('hex');
      const title=report.kind==='shop'?'Business reported':report.kind==='pass'?'Profile reported':'Listing reported';
      return {id,type:'reports',at:report.created,
        ...(!summary && {title,text:report.name || 'Review report',
          href:'/account?view=reports#report-'+encodeURIComponent(report._id)})};
    });
  }

  async function appeals(user,admin,summary){
    // Decisions and outcomes belong only to the affected account. Reviewers
    // get a separate, minimal alert for a pending appeal.
    const [own,pending]=await Promise.all([
      store.find('appeals',{user},{created:1,status:1,reviewedAt:1,...(!summary && {name:1,action:1,reason:1,response:1})}),
      admin?store.find('appeals',{status:'pending'},{appealedAt:1,...(!summary && {name:1,action:1})}):[],
    ]);
    const rows=[];
    function add(row,event,at,title,detail){
      if(!at)return;
      const view=event==='review'?'review-appeals':'appeals';
      rows.push({id:'appeal:'+row._id+':'+event,type:'appeals',at,
        ...(!summary && {title,text:[row.name,detail].filter(Boolean).join(' · '),
          href:'/account?view='+view+'#case-'+encodeURIComponent(row._id)})});
    }
    for(const row of own){
      add(row,'decision',row.created,actionLabel[row.action] || 'Account update',row.reason);
      if(outcomeLabel[row.status])add(row,'outcome',row.reviewedAt,outcomeLabel[row.status],row.response);
    }
    for(const row of pending)add(row,'review',row.appealedAt,'New appeal',actionLabel[row.action]);
    return rows;
  }

  async function businessEdits(user,summary){
    const fields={at:1,...(!summary && {name:1,previousName:1,changes:1,reason:1,subject:1})};
    const edits=await store.find('adminActions',{owner:user,action:'editBusiness'},fields);
    return edits.map(edit=>({
      id:'business:'+edit._id,type:'business',at:edit.at,
      ...(!summary && {
        title:'Admin updated '+edit.name,
        text:(edit.previousName!==edit.name?'Previously “'+edit.previousName+'”. ':'')+
          'Changed '+edit.changes.join(', ')+'. '+edit.reason,
        href:'/?shop='+encodeURIComponent(edit.subject),
      }),
    }));
  }

  async function personal(account,summary,admin,all){
    const { _id:user, notificationsSeen='', orderNotificationsSeen='' }=account;
    const seen=orderNotificationsSeen>notificationsSeen?orderNotificationsSeen:notificationsSeen;
    const [sales,flags,decisions,edits]=await Promise.all([
      orders(user,summary),admin && all?reports(summary):[],all?appeals(user,admin,summary):[],
      all?businessEdits(user,summary):[],
    ]);
    const rows=sales.concat(flags,decisions,edits);
    // Reading every order should leave the read status of reports, appeals and shop edits alone.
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
    const rows=await personal(req.account,countOnly,req.admin,type==='all');
    const counts={orders:0,...(includeReports && {reports:0})};
    if(rows.some(row=>row.type==='appeals'))counts.appeals=0;
    if(rows.some(row=>row.type==='business'))counts.business=0;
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
      // “Mark all read” only covers alerts up to the time this page loaded.
      if(!validTime(through) || through>now() || ids!==undefined || !['orders','all'].includes(type))fail(400,'Refresh notifications.');
      if(type==='all'){
        const [flags,decisions,edits]=await Promise.all([req.admin?reports(true):[],appeals(user,req.admin,true),businessEdits(user,true)]);
        await markRead(user,flags.concat(decisions,edits).filter(row=>row.at<=through));
      }
      await store.readOrdersThrough(user,through);
      return privateResponse(res).json({through});
    }
    if(!Array.isArray(ids) || !ids.length || ids.length>50 ||
        ids.some(id=>typeof id!=='string' || !id || id.length>100))fail(400,'Select up to 50 notifications.');
    const sales=ids.some(id=>id.startsWith('order:'))?await orders(user,true):[];
    const flags=req.admin && ids.some(id=>id.startsWith('report:'))?await reports(true):[];
    const decisions=ids.some(id=>id.startsWith('appeal:'))?await appeals(user,req.admin,true):[];
    const edits=ids.some(id=>id.startsWith('business:'))?await businessEdits(user,true):[];
    const visible=sales.concat(flags,decisions,edits).filter(row=>ids.includes(row.id));
    await markRead(user,visible);
    privateResponse(res).json({readIds:visible.map(row=>row.id)});
  });
}
