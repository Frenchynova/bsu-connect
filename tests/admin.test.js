import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {reviewerKey, verifiedReviewer, adminSession} from '../moderation.js';

test('admin access needs a verified Google session on the configured deployment', () => {
  const prod = {googleEnabled:true, publicOrigin:'https://bsu-connect.onrender.com'};
  const other = {...prod, publicOrigin:'https://other-site.example'};
  assert.ok(reviewerKey(prod,{}));
  assert.equal(reviewerKey(other,{}),'');
  assert.equal(reviewerKey(prod,{ADMIN_GOOGLE_EMAIL_SHA256:'off'}),'');
  const sample = {sub:'sample-id',email:'sample.reviewer@gmail.com',email_verified:true};
  const key = reviewerKey(other,{ADMIN_GOOGLE_EMAIL_SHA256:createHash('sha256').update(sample.email).digest('hex')});
  assert.ok(verifiedReviewer(sample,key));
  for(const changes of [{sub:null},{email_verified:false},{email_verified:'true'},{email:'other@gmail.com'},{email:null}]) {
    assert.equal(verifiedReviewer({...sample,...changes},key),false);
  }
  const account = {_id:'g.test',provider:'google'};
  const session = {handle:account._id,adminKey:key};
  assert.ok(adminSession(account,session,key,false));
  assert.equal(adminSession(account,{handle:account._id},key,false),false);
  assert.equal(adminSession(account,session,'',false),false);
  assert.equal(adminSession({...account,banned:true},session,key,false),false);
  assert.equal(adminSession({...account,provider:'password'},session,key,false),false);
  assert.equal(adminSession({_id:'maker'},{handle:'maker'},key,false),false);
});
