import {isIP} from 'node:net';

export function authSettings(env,demo) {
  const domain=demo?'':(env.CAMPUS_GOOGLE_DOMAIN || '').trim().toLowerCase();
  if(domain && !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)){
    throw new Error('Set CAMPUS_GOOGLE_DOMAIN to the campus Google Workspace domain.');
  }
  const publicOrigin=demo?'':(env.PUBLIC_ORIGIN || env.RENDER_EXTERNAL_URL || '').trim();
  const publicAddress=publicOrigin?URL.parse(publicOrigin):null;
  if(publicOrigin && (!publicAddress || publicAddress.protocol!=='https:' ||
    publicAddress.href!==publicAddress.origin+'/')){
    throw new Error('PUBLIC_ORIGIN must be the HTTPS origin, without a path.');
  }
  const configuredRedirect=demo?'':(env.GOOGLE_REDIRECT_URI || '').trim();
  const redirect=configuredRedirect?URL.parse(configuredRedirect):publicAddress && new URL('/api/google/callback',publicAddress);
  if(configuredRedirect && (!redirect || !['http:','https:'].includes(redirect.protocol) ||
    redirect.pathname!=='/api/google/callback' || redirect.search || redirect.hash || redirect.username || redirect.password)){
    throw new Error('GOOGLE_REDIRECT_URI must be the full /api/google/callback URL.');
  }
  if(publicAddress && redirect && publicAddress.origin!==redirect.origin){
    throw new Error('The Google callback must match PUBLIC_ORIGIN.');
  }
  const googleEnabled=Boolean(!demo && env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && redirect);
  if(domain && !googleEnabled)throw new Error('Campus-only sign-in requires a Google OAuth client.');
  return {domain,publicOrigin:publicAddress?.origin,redirectUri:redirect?.href,googleEnabled,secure:Boolean(publicAddress || redirect?.protocol==='https:')};
}

export function campusMember(account,domain) {
  return !domain || (account.provider==='google' && account.campusDomain===domain);
}

export function googleCampusMember(claims,domain) {
  return !domain || (claims?.email_verified===true && claims.hd===domain);
}

function source(req) {
  const ip=req.ip || req.socket.remoteAddress || '';
  return isIP(ip)?ip:'unknown';
}

export function authThrottle() {
  const buckets=new Map();
  const windowMs=60_000;
  let sweep=0;
  return function limit(req,res,next){
    const action=req.path.replace(/\/+$/,'').split('/').at(-1).toLowerCase();
    const rules={login:[40,12],register:[24,12],reset:[24,8],password:[24,8]};
    if(!Object.hasOwn(rules,action))return next();
    const [addressLimit,accountLimit]=rules[action];
    const time=Date.now();
    if(time>=sweep){
      for(const [key,value] of buckets)if(value.until<=time)buckets.delete(key);
      sweep=time+windowMs;
    }
    const keys=[[action+':ip:'+source(req),addressLimit]];
    const handle=action==='password'?(req.user||''):typeof req.body?.handle==='string'?req.body.handle.trim().toLowerCase():'';
    if(/^[a-z0-9_]{3,24}$/.test(handle))keys.push([action+':account:'+handle,accountLimit]);
    for(const [key,max] of keys){
      const entry=buckets.get(key);
      if(entry && entry.until>time && entry.count>=max){
        return res.set('Retry-After',String(Math.ceil((entry.until-time)/1000))).status(429)
          .json({error:'Too many attempts. Wait a minute and try again.'});
      }
    }
    if(buckets.size>30_000)return res.set('Retry-After','60').status(429).json({error:'Sign-in is busy. Try again in a minute.'});
    for(const [key] of keys){
      const entry=buckets.get(key);
      if(entry && entry.until>time)entry.count++;
      else buckets.set(key,{count:1,until:time+windowMs});
    }
    next();
  };
}
