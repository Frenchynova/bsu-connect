import Icon from './Icon';
import React, { useState } from 'react';

export async function api(path, body, signal) {
  const response = await fetch('/api/' + path, body === undefined ? {signal} : {
    signal, method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  const result = await response.json().catch(()=>({}));
  if(path==='auth/login' && response.status===403 && result.appealOnly)return result;
  if (response.status===401 && !path.startsWith('auth/')) {
    window.dispatchEvent(new Event('session-expired'));
    throw new Error('Session expired. Sign in again, then retry.');
  }
  if (!response.ok) throw new Error(result.error || 'Request failed. Try again.');
  if(body!==undefined && /^orders\//.test(path)){
    window.dispatchEvent(new Event('konnekt-notifications-change'));
  }
  return result;
}
export function CopyUsername({user,group=false}){
  const [result,setResult]=useState('');
  async function copy(){
    try{await navigator.clipboard.writeText('@'+user);setResult('copied');}
    catch{setResult('manual');}
  }
  return <div className="businessHandle">
    <button type="button" className="back" onClick={copy}>
      <Icon name={result==='copied'?'check':'copy'}/> Copy my username
    </button>
    {result==='manual' && <input aria-label="Your username" value={'@'+user} readOnly onFocus={e=>e.target.select()}/>}
    <small role="status">{result==='copied'?'Username copied.':
      result==='manual'?'Select and copy your username above.':group?'Share this with a group owner to receive an invite.':'Share it privately to join a shop as a co-owner.'}</small>
  </div>;
}

export function Form({ title, submit, onSave, children, cancel, draftKey, secondaryAction, disabled = false, pending = 'Saving…' }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const formRef=React.useRef(null);
  React.useEffect(()=>{
    if(!cancel)return;
    const form=formRef.current;
    const heading=form.closest('.shopEditor')?.querySelector('h2');
    if(heading && matchMedia('(pointer:coarse)').matches)heading.focus({preventScroll:true});
    else form.querySelector('input,select,textarea')?.focus();
  },[]);
  const dirty=React.useRef(false);
  const [restored,setRestored]=useState(false);
  React.useEffect(()=>{
    if(!draftKey)return;
    try{
      const saved=JSON.parse(sessionStorage.getItem('draft:'+draftKey));
      if(!saved)return;
      for(const input of formRef.current.elements){
        if(!input.name || input.type==='file' || input.type==='password')continue;
        if(input.type==='checkbox')input.checked=saved[input.name]==='on';
        else if(Object.hasOwn(saved,input.name))input.value=saved[input.name];
      }
      dirty.current=true;setRestored(true);
    }catch{}
  },[draftKey]);
  function keepDraft(event){
    dirty.current=true;
    if(!draftKey)return;
    const data={};
    for(const [name,value] of new FormData(event.currentTarget)){
      if(typeof value==='string')data[name]=value;
    }
    try{sessionStorage.setItem('draft:'+draftKey,JSON.stringify(data));}catch{}
  }
  function clearDraft(){dirty.current=false;if(draftKey)sessionStorage.removeItem('draft:'+draftKey);}

  React.useEffect(()=>{
    if(!cancel)return;
    const warn=e=>{if(dirty.current){e.preventDefault();e.returnValue='';}};
    window.addEventListener('beforeunload',warn);
    return ()=>window.removeEventListener('beforeunload',warn);
  },[]);
  async function send(event) {
    event.preventDefault();
    if (busy || disabled) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try { await onSave(fields);clearDraft(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <form ref={formRef} onChange={keepDraft} onSubmit={send} className="panel"><fieldset disabled={busy || disabled}><legend>{title}</legend>
    {restored && <p role="status">Text draft restored. Reselect any new photo before saving.</p>}
    {children}
    {error && <p role="alert">{error}</p>}
    <div className="actions"><button>{busy ? pending : submit}</button>
    {secondaryAction}
    {cancel && <button className="plain" type="button" data-form-cancel="" onClick={()=>{if(!dirty.current || confirm('Discard your changes?')){clearDraft();cancel();}}}>Cancel</button>}</div>
  </fieldset></form>;
}
export function Field({ label, name, maxLength, ...props }) {
  return <label><span className="fieldCaption">{label}</span>
    <input required name={name} maxLength={maxLength} {...props}/>
  </label>;
}
export function Auth({ onUser, mode, setMode, google, campusOnly }) {
  const [showPassword,setShowPassword]=useState(false);
  const [recovering,setRecovering]=useState(false);
  const [message,setMessage]=useState('');
  const register=mode==='register';
  const title=campusOnly?'Campus sign-in':recovering?'Reset password':register?'Join Konnekt':'Welcome back';
  return <div className="auth">
    <h1>{title}<i>.</i></h1>
    {campusOnly && <p>Use your campus Google account.</p>}
    {message && <p role="status">{message}</p>}
    {!recovering && google}
    {!campusOnly && <>
    {!recovering && google && <div className="accessOr">or</div>}
    <Form key={recovering?'reset':mode} title={title} submit={recovering?'Reset password':register?'Create account':'Sign in'}
      pending={recovering?'Resetting…':register?'Creating account…':'Signing in…'}
      onSave={async fields=>{
        if(recovering){
          await api('auth/reset',fields);setRecovering(false);setShowPassword(false);setMessage('Password updated. Sign in with your new password.');return;
        }
        const result=await api('auth/'+mode,fields);
        if(register)sessionStorage.setItem('recovery-prompt','yes');
        onUser(result);
      }}>
      {recovering && <p className="authHint">Enter the one-time code you saved in your profile. For Google accounts, use Continue with Google.</p>}
      <Field label="Username" name="handle" autoComplete="username" autoCapitalize="none" spellCheck={false} pattern="[A-Za-z0-9_]{3,24}" title="3–24 letters, numbers or underscores" maxLength={24}/>
      {register && <small className="fieldNote">3–24 letters, numbers or underscores.</small>}
      {recovering && <Field label="Recovery code" name="code" autoComplete="off" maxLength={64} spellCheck={false}/>}
      <div className="passwordField"><Field label={recovering?'New password':'Password'} name="password" type={showPassword?'text':'password'} minLength={8} maxLength={128} autoComplete={register || recovering?'new-password':'current-password'}/>
      <button type="button" aria-label={showPassword?'Hide password':'Show password'} aria-pressed={showPassword} onClick={()=>setShowPassword(!showPassword)}>{showPassword?'Hide':'Show'}</button></div>
      {(register || recovering) && <small className="fieldNote">Use 8–128 characters.</small>}
      {!recovering && <div className="authOptions"><label><input type="checkbox" name="remember"/>Stay signed in (7 days)</label>
        {!register && <button type="button" onClick={()=>{setRecovering(true);setMessage('');setShowPassword(false);}}>Forgot password?</button>}</div>}
    </Form>
    <div className="changeAccess">{recovering
      ? <button className="back" onClick={()=>{setRecovering(false);setShowPassword(false);}}><Icon name="left"/> Back to sign in</button>
      : <>{register?'Already a member?':'New to Konnekt?'} <button className="back" onClick={()=>setMode(register?'login':'register')}>{register?'Sign in':'Create account'}</button></>}
    </div>
    </>}
  </div>;
}
