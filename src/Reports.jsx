import React,{useEffect,useRef,useState} from 'react';
import {api,Form} from './ui';
import Icon from './Icon';
import {displayText} from './displayText';

const date=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Dubai',dateStyle:'medium',timeStyle:'short'});
const labels={
  dismiss:'Dismiss report', archive:'Archive listing', hide:'Hide campus pass', restore:'Restore sharing',
  deleteProduct:'Delete listing', deleteBusiness:'Delete business', ban:'Ban account', unban:'Unban account',
};

function Report({report,onReviewed}){
  const [choice,choose]=useState('');
  const {target,pass,shop,product,status,created,decisions=[]}=report;
  const open=status==='Open', hidden=status==='Hidden';
  const type=pass?'Campus pass':product?'Listing':'Business';
  const name=displayText(target.productName || (!product && target.shopName) || report.name);
  const owner=displayText(target.display || 'Unknown account');
  const shopName=displayText(target.shopName || 'this business');
  const shopUrl='/?shop='+encodeURIComponent(shop);
  const actions=[];
  if(open)actions.push('dismiss');
  if(pass && (open || hidden))actions.push(open?'hide':'restore');
  if(open && target.productExists && !target.archived)actions.push('archive');
  if(target.canBan){
    if(target.productExists)actions.push('deleteProduct');
    if(target.shopExists)actions.push('deleteBusiness');
    actions.push(target.banned?'unban':'ban');
  }
  const descriptions={
    deleteProduct:'Remove “'+name+'” and its photo. Active requests for this listing will be cancelled.',
    deleteBusiness:'Remove “'+shopName+'”, all its listings, photos and custom design. This cancels all active requests.',
    ban:'Sign '+owner+' out on every device and block sign-in. Their campus pass will be unavailable. Listings stay up until you remove them separately.',
    unban:'Allow '+owner+' to sign in again. Deleted listings will stay deleted.',
    hide:'Make this campus pass private until the hold is lifted.',
    restore:'Lift this hold. The student’s own privacy choices still apply.',
    archive:'Hide “'+name+'” from the market and prevent the seller from relisting it.',
    dismiss:'Close this report without changing the account or its listings.',
  };
  async function submit({reason}){
    const adminAction=['ban','unban','deleteProduct','deleteBusiness'].includes(choice);
    const fields={reason,revision:report.revision??0,action:choice};
    if(!adminAction && !pass)fields.archive=choice==='archive';
    await api('reports/'+encodeURIComponent(report._id)+(adminAction?'/action':'/resolve'),fields);
    choose('');
    onReviewed(choice);
  }
  return <article className="caseCard" id={'report-'+report._id} tabIndex={-1}>
    <header><b>{type} · {status}</b><time dateTime={created}>{date.format(new Date(created))} GST</time></header>
    <h2>{name}</h2>
    <p>{pass?'Member':'Owner'} · {owner}{target.banned && <strong> · Banned</strong>}</p>
    <blockquote>{displayText(report.reason)}</blockquote>
    <div className="caseLinks">
      {target.productExists && !target.archived && <a href={shopUrl+'&product='+encodeURIComponent(product)}>View listing</a>}
      {target.shopExists && <a href={shopUrl}>View {shopName}</a>}
      {pass && !target.banned && !hidden && <a href={'/pass/'+encodeURIComponent(pass)}>View campus pass</a>}
    </div>
    {!!decisions.length && <details><summary>Review history</summary>
      {[...decisions].reverse().map((entry,i)=><p key={i}>
        <strong>{labels[entry.action]}</strong> · {date.format(new Date(entry.at))} GST
        {entry.reportedReason && entry.reportedReason!==report.reason && <span> · Original report — {displayText(entry.reportedReason)}</span>}
        <br/>{displayText(entry.reason || '')}
      </p>)}
    </details>}
    {choice?<Form title={labels[choice]} submit={'Confirm · '+labels[choice]} pending="Applying…"
      cancel={()=>choose('')} onSave={submit}>
      <p>{descriptions[choice]}</p>
      {['deleteProduct','deleteBusiness','archive','ban','unban'].includes(choice) && <small>
        The member sees this reason. Leave out private details and the reporter’s identity.
        {choice.startsWith('delete') && ' They have 30 days to appeal. Cancelled orders stay cancelled.'}
   </small>}
   <label><span className="fieldCaption">Review reason</span><textarea name="reason" required maxLength={200} rows={3}/></label>
    </Form>:<div className="caseActions">
      {actions.map(action=><button type="button" key={action} className="plain"
        data-danger={action.startsWith('delete') || action==='ban'} onClick={()=>choose(action)}>{labels[action]}</button>)}
    </div>}
  </article>;
}

export default function Reports(){
  const [rows,setRows]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [version,reload]=useState(0),[history,showHistory]=useState(false);
  const heading=useRef(null);
  useEffect(()=>{
    const abort=new AbortController();
    setError('');
    api('reports?history=1',undefined,abort.signal).then(data=>{
      if(!version){
        const focus=data.find(r=>location.hash==='#report-'+encodeURIComponent(r._id));
        if(focus)showHistory(focus.status==='Resolved');
      }
      setRows(data);
    }).catch(err=>{if(!abort.signal.aborted)setError(err.message);});
    return ()=>abort.abort();
  },[version]);
  useEffect(()=>{
    if(!rows || version)return;
    const match=rows.find(r=>location.hash==='#report-'+encodeURIComponent(r._id));
    if(match)document.getElementById('report-'+match._id)?.focus();
  },[rows,version]);
  function refresh(){
    setRows(null);
    reload(n=>n+1);
    window.dispatchEvent(new Event('konnekt-notifications-change'));
    heading.current?.focus();
  }
  function reviewed(action){
    const messages={deleteProduct:'Listing deleted.',deleteBusiness:'Business deleted.',ban:'Account banned. You can still manage its listings in Reviewed.',unban:'Account unbanned.'};
    setNotice(messages[action] || 'Review saved.');
    refresh();
  }
  const visible=rows?.filter(r=>(r.status==='Resolved')===history);
  return <section className="reviewDesk">
    <div className="reviewTitle">
      <div><a href="/account?view=admin">Admin dashboard</a><h1 tabIndex={-1} ref={heading}>Reports</h1></div>
      <button className="plain" onClick={refresh} aria-label="Refresh reports"><Icon name="refresh"/></button>
    </div>
    <div className="caseTabs">
      <button aria-pressed={!history} onClick={()=>showHistory(false)}>Active</button>
      <button aria-pressed={history} onClick={()=>showHistory(true)}>Reviewed</button>
    </div>
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert">{error}</p>}
    {!rows && !error && <p role="status">Loading reports…</p>}
    {visible && !visible.length && <p className="caseCard">{history?'No reviewed reports yet.':'No open reports or hidden passes.'}</p>}
    {visible?.map(report=><Report key={report._id} report={report} onReviewed={reviewed}/>)}
  </section>;
}
