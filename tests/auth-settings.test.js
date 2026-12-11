import assert from 'node:assert/strict';
import {test} from 'node:test';
import {authSettings,authThrottle,campusMember,googleCampusMember} from '../authSettings.js';

test('campus restriction requires a verified Google Workspace identity and enables secure cookies in production',()=>{
  const settings=authSettings({
    CAMPUS_GOOGLE_DOMAIN:'Campus.Example',
    GOOGLE_CLIENT_ID:'local-test',GOOGLE_CLIENT_SECRET:'test',
    PUBLIC_ORIGIN:'https://student.example',
    GOOGLE_REDIRECT_URI:'https://student.example/api/google/callback'
  },false);
  assert.equal(settings.secure,true);
  assert.equal(settings.domain,'campus.example');
  assert.equal(settings.googleEnabled,true);
  assert.equal(authSettings({},false).secure,false);
  assert.throws(()=>authSettings({CAMPUS_GOOGLE_DOMAIN:'campus.example'},false));
  assert.throws(()=>authSettings({PUBLIC_ORIGIN:'http://student.example'},false));
  assert.equal(googleCampusMember({email_verified:true,hd:'campus.example'},settings.domain),true);
  assert.equal(googleCampusMember({email_verified:true,email:'student@campus.example'},settings.domain),false);
  assert.equal(googleCampusMember({email_verified:false,hd:'campus.example'},settings.domain),false);
  assert.equal(campusMember({provider:'google',campusDomain:'campus.example'},settings.domain),true);
  assert.equal(campusMember({provider:'google'},settings.domain),false);
  assert.equal(campusMember({provider:'password',campusDomain:'campus.example'},settings.domain),false);
});

test('sign-in limits follow the username and include a retry time',()=>{
  const limit=authThrottle();
  const headers={};
  let status=200;
  let attempts=0;
  const response={set(name,value){headers[name]=value;return this;},status(value){status=value;return this;},json(){}};
  for(let i=0;i<13;i++){
    limit({path:'/login',ip:'127.0.0.'+(i+1),body:{handle:'tester'}},response,()=>attempts++);
  }
  assert.equal(attempts,12);
  assert.equal(status,429);
  assert.ok(Number(headers['Retry-After'])>0);
});

test('Render supplies the HTTPS origin and callback without changing local or demo config',()=>{
  const render={RENDER_EXTERNAL_URL:'https://bsu-connect-example.onrender.com'};
  const keys={GOOGLE_CLIENT_ID:'test-client',GOOGLE_CLIENT_SECRET:'test-secret'};
  const settings=authSettings({...render,...keys},false);
  assert.equal(settings.secure,true);
  assert.equal(settings.googleEnabled,true);
  assert.equal(settings.redirectUri,'https://bsu-connect-example.onrender.com/api/google/callback');
  assert.equal(authSettings(render,false).googleEnabled,false);
  const local=authSettings({...keys,GOOGLE_REDIRECT_URI:'http://127.0.0.1:4173/api/google/callback'},false);
  assert.equal(local.googleEnabled,true);
  assert.equal(local.secure,false);
  assert.equal(authSettings({...render,...keys},true).redirectUri,undefined);
  assert.throws(()=>authSettings({...render,...keys,GOOGLE_REDIRECT_URI:local.redirectUri},false),/must match/);
});
