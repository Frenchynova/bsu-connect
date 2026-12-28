import React,{useEffect,useState} from 'react';
import {api} from './ui';
import {BusinessForm} from './SellerFields';
import {ShopEditor} from './Shop';
import {displayText} from './displayText';

export default function AdminBusinessEditor({id,cancel,done}){
  const [data,setData]=useState(null),[error,setError]=useState('');
  const path='admin/businesses/'+encodeURIComponent(id)+'/edit';
  useEffect(()=>{
    const abort=new AbortController();
    api(path,undefined,abort.signal).then(setData).catch(err=>{
      if(!abort.signal.aborted)setError(err.message);
    });
    return ()=>abort.abort();
  },[path]);

  async function save(fields){
    const result=await api(path,{...fields,revision:data.shop.revision});
    await done('Updated '+displayText(result.name)+'. Owner notified.');
  }

  return <ShopEditor title="Edit business">
    {data?<BusinessForm admin shop={data.shop} categories={data.categories} save={save} cancel={cancel}/>:
      <div className="adminEditState">
        <p role={error?'alert':'status'}>{error || 'Loading business…'}</p>
        <button type="button" className="plain" data-form-cancel="" onClick={cancel}>Cancel</button>
      </div>}
  </ShopEditor>;
}
