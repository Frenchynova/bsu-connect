import Icon from './Icon';
import Header from './Header';
import {usePhoneLayout} from './displayText';
import React,{lazy,Suspense,useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Auth,api} from './ui';
import {Arrival,RouteLoading,useReveals} from './SiteTransition';
import {useSiteSound} from './SiteSound';

const Market=lazy(()=>import('./Market'));
const Orders=lazy(()=>import('./Orders'));
const Dashboard=lazy(()=>import('./Dashboard'));
const Appeals=lazy(()=>import('./Appeals'));
const Reports=lazy(()=>import('./Reports'));
const Account=lazy(()=>import('./Account'));
const Pass=lazy(()=>import('./Pass'));
const ProfileSetup=lazy(()=>import('./ProfileSetup'));
const SharedPass=lazy(()=>import('./SharedPass'));

function App(){
  usePhoneLayout();

  const [session,setSession]=useState(null),[error,setError]=useState('');
  const [sceneReady,setSceneReady]=useState(false);
  const {soundOn,setSound,soundCue}=useSiteSound();
  const [motion,setMotion]=useState(()=>localStorage.getItem('bsu-motion')!=='off');
  const [reduced,setReduced]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{
    const preference=matchMedia('(prefers-reduced-motion: reduce)');
    const update=()=>setReduced(preference.matches);
    preference.addEventListener('change',update);
    return ()=>preference.removeEventListener('change',update);
  },[]);
  useEffect(()=>{
    document.documentElement.dataset.motion=motion?'on':'off';
    localStorage.setItem('bsu-motion',motion?'on':'off');
    window.dispatchEvent(new Event('bsu-motion-change'));
  },[motion]);
  useEffect(()=>{
    const header=document.querySelector('header');
    const measure=()=>document.documentElement.style.setProperty('--nav-height',(getComputedStyle(header).position==='fixed'?0:header.offsetHeight)+'px');
    measure();
    const observer=new ResizeObserver(measure);observer.observe(header);
    return ()=>observer.disconnect();
  },[]);
  useReveals(motion && !reduced);
  const [recoveryPrompt,setPrompt]=useState(sessionStorage.getItem('recovery-prompt')==='yes');
  useEffect(()=>{const ready=()=>setPrompt(false);window.addEventListener('recovery-ready',ready);return ()=>window.removeEventListener('recovery-ready',ready);},[]);
  const path=location.pathname;
  const login=['/login','/register'].includes(path);
  const setup=path==='/welcome';
  const pass=path==='/pass' || path.startsWith('/pass/');
  const query=new URLSearchParams(location.search);
  const showArrival=path==='/' && !location.search && !location.hash && motion && !reduced && !error;
  const next=new URLSearchParams(location.search).get('next') || sessionStorage.getItem('bsu-next') || '/account';
  function signIn(target='/'){sessionStorage.setItem('bsu-next',target);location.assign('/login?next='+encodeURIComponent(target));}
  function returnAddress(value){
    try{
      const url=new URL(value,location.origin);
      if(url.origin===location.origin && (['/','/account'].includes(url.pathname) || /^\/pass(?:\/[a-z0-9_.-]+)?$/i.test(url.pathname))){
        return url.pathname+url.search+url.hash;
      }
    }catch{/* Invalid addresses use the account page. */}
    return '/account';
  }
  function finishLogin(){
    sessionStorage.removeItem('bsu-next');
    location.replace(returnAddress(next));
  }
  function openSetup(destination){
    sessionStorage.removeItem('bsu-next');
    location.replace('/welcome?next='+encodeURIComponent(returnAddress(destination)));
  }
  function finishAuth(account){
    if(account.appealOnly){location.replace('/account?view=appeals');return;}
    if(account.needsProfile)openSetup(next);
    else finishLogin();
  }
  useEffect(()=>{
    api('me').then(s=>{
      const current=path+location.search+location.hash;
      const oauthReturn=location.search==='?signed-in';
      if(s.appealOnly){
        sessionStorage.removeItem('bsu-next');
        if(path!=='/account' || query.get('view')!=='appeals'){
          location.replace('/account?view=appeals');return;
        }
        setSession(s);return;
      }
      if(!s.user && (path==='/account' || setup || pass)){
        signIn(setup?returnAddress(next):current);
        return;
      }
      if(s.user && s.needsProfile && !setup){
        openSetup(login || oauthReturn?next:current);
        return;
      }
      if(s.user && (login || oauthReturn || setup && !s.needsProfile)){finishLogin();return;}
      setSession(s);
    }).catch(()=>setError('Could not connect. Refresh this page to retry.'));
    function expired(){setError('Your session expired.');setSession({expired:true});}
    window.addEventListener('session-expired',expired);return ()=>window.removeEventListener('session-expired',expired);
  },[]);
  async function logout(){try{await api('auth/logout',{});sessionStorage.removeItem('bsu-next');sessionStorage.removeItem('recovery-prompt');location.replace('/login');}catch(e){setError(e.message);}}
  return <><a className="skipLink" href="#content">Skip to content</a><Header {...{session,setup,login,logout,path,soundCue,soundOn,setSound,reduced,motion,setMotion}}/>
    <main data-page={setup?"setup":login?"access":pass?"pass":path==="/account"?"account":"market"} id="content" tabIndex={-1}>{!setup && session?.user && recoveryPrompt && <aside className="setupPrompt"><a href="/account#recover">Save a recovery code <Icon name="right"/></a><button aria-label="Dismiss setup reminder" onClick={()=>{sessionStorage.removeItem('recovery-prompt');setPrompt(false);}}>×</button></aside>}{error && <p role="alert">{error}</p>}<Suspense fallback={<RouteLoading/>}>{!session ? error ? <button type="button" onClick={()=>location.reload()}>Retry connection</button> : <RouteLoading label="Loading Konnekt…"/> : session.appealOnly ? <Appeals restricted/> : setup ?
    session.user?<ProfileSetup user={session.user} finish={finishLogin}/>:<button type="button" onClick={()=>signIn(returnAddress(next))}>Sign in again</button>
    : session.expired ? <button type="button" onClick={()=>signIn(location.pathname+location.search+location.hash)}>Sign in again</button>
    : login ?
    <section className="loginLayout"><div className="loginIntro"><Pass/></div>
    <div className="loginForm">{query.get('google')==='retry' && <p role="alert">Google sign-in was interrupted. Try again.</p>}
      {query.get('google')==='campus' && <p role="alert">Choose your campus Google account to continue.</p>}
      <Auth mode={path==='/register'?'register':'login'} setMode={m=>location.assign((m==='register'?'/register':'/login')+'?next='+encodeURIComponent(next))}
        onUser={finishAuth} campusOnly={session.campusOnly}
        google={session.googleEnabled && <a className="google" href="/api/google/start" onClick={()=>sessionStorage.setItem('bsu-next',next)}>Continue with Google</a>}/>
      {session.demo && <p className="muted">Practice accounts reset when the demo stops.</p>}</div></section>
    :pass ? (session.user?<SharedPass viewer={session.user} handle={path.slice('/pass/'.length) || session.user}/>:<button type="button" onClick={()=>signIn(path)}>Sign in again</button>)
    :path==='/account' && session.user ? (
      query.get('view')==='appeals' ? <Appeals/> :
      query.get('view')==='review-appeals' && session.admin ? <Appeals admin/> :
      query.get('view')==='admin' && session.admin ? <Dashboard/> :
      query.get('view')==='reports' && session.admin ? <Reports/> :
      query.get('view')==='orders' ? <Orders/> : <Account admin={session.admin} user={session.user} logout={logout}/>
    )
    :<Market admin={session.admin} user={session.user} signIn={signIn} onSceneReady={setSceneReady} soundCue={soundCue}/>}</Suspense></main>
    {showArrival && <Arrival ready={sceneReady}/>}</>;
}
document.documentElement.dataset.theme=localStorage.getItem('konnekt-theme')==='dark'?'dark':'light';
document.documentElement.dataset.motion=localStorage.getItem('bsu-motion')==='off'?'off':'on';
createRoot(document.getElementById('root')).render(<App/>);

