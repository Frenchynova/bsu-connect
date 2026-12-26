import {createHash, randomUUID} from 'node:crypto';

// A personal invitation follows the group's link lifetime, without giving the
// recipient a reusable link. Replacing the link invalidates pending invitations.
const generation = group => createHash('sha256').update(group.code).digest('hex');

export function registerInvitations({app,store,signed,field,fail,groupFor,roster,inviteStatus,groupInfo,now,privateResponse,passAccounts,visiblePassSummary,canInvite}){
  function active(invite,group){
    return group && group.owner===invite.from && inviteStatus(group).active &&
      invite.generation===generation(group);
  }

  async function pendingInvites(user,summary=false){
    const rows=await store.find('invitations',{user,status:'pending'});
    if(!rows.length)return [];
    const groups=await store.find('groups',{_id:{$in:rows.map(i=>i.group)}},
      {owner:1,name:1,roster:1,code:1,inviteExpiresAt:1});
    const byId=new Map(groups.map(group=>[group._id,group]));
    const result=[];
    for(const invite of rows){
      const group=byId.get(invite.group);
      if(!active(invite,group) || (await roster(group)).includes(user))continue;
      result.push({id:invite.id,from:invite.from,at:invite.at,groupName:group.name,
        expiresAt:group.inviteExpiresAt || null});
    }
    if(!summary && result.length){
      const accounts=await passAccounts(result.map(i=>i.from));
      for(const i of result)i.fromName=visiblePassSummary(accounts.get(i.from),user)?.display ||
        (i.from.startsWith('g.')?'Campus member':'@'+i.from);
    }
    return result.sort((a,b)=>b.at.localeCompare(a.at));
  }

  app.get('/api/invitations',async(req,res)=>{
    const invitations=await pendingInvites(signed(req));
    privateResponse(res).json({invitations});
  });

  app.post('/api/groups/:id/invitations',async(req,res)=>{
    const group=await groupFor(req);
    if(group.owner!==req.user)fail(403,'Only the group owner can invite students.');
    if(!inviteStatus(group).active)fail(410,'Create a new invitation before sending.');
    const user=field(req.body?.handle,27,'username').replace(/^@/,'').toLowerCase();
    if(!/^(?:[a-z0-9_]{3,24}|g\.[a-f0-9]{24})$/.test(user))fail(400,'Enter the exact username.');
    if((await roster(group)).includes(user))fail(409,'This student is already in your group.');
    const [account]=await store.find('users',{_id:user},{provider:1,campusDomain:1});
    if(!account || !canInvite(account))fail(404,'Check the username and try again.');

    // One slot per student and group, even across parallel requests. Do not
    // reveal whether a student declined or allow reminders on the same link.
    const _id=group._id+':'+user;
    const previous=await store.get('invitations',_id);
    const fields={group:group._id,user,from:req.user,at:now(),status:'pending',
      id:randomUUID(),generation:generation(group)};
    const duplicate=()=>fail(409,'An invitation was already sent to this student.');
    if(previous){
      if(previous.generation===fields.generation)duplicate();
      // A delayed request from an old link must not overwrite a newer send.
      if(!active(fields,await store.get('groups',group._id)))fail(409,'The invitation changed. Refresh the group.');
      if(!await store.revise('invitations',previous,fields))duplicate();
    }else{
      try{await store.add('invitations',{_id,...fields});}
      catch(error){if(error.code===11000)duplicate();throw error;}
    }
    privateResponse(res).status(201).json({ok:true});
  });

  app.post('/api/invitations/:id',async(req,res)=>{
    const user=signed(req),action=req.body?.action;
    if(action!=='accept' && action!=='decline')fail(400,'Choose Accept or Decline.');
    const [invite]=await store.find('invitations',{user,id:req.params.id,status:'pending'});
    if(!invite)fail(404,'Invitation unavailable.');
    const group=await store.get('groups',invite.group);
    if(!active(invite,group))fail(410,'This invitation has expired or been replaced.');
    const members=await roster(group);
    if(members.includes(user))fail(409,'You have already joined this group.');
    if(!await store.revise('invitations',invite,{status:action==='accept'?'accepted':'declined'})){
      fail(409,'This invitation has changed. Refresh your inbox.');
    }
    if(action==='decline')return privateResponse(res).json({ok:true});
    try{
      if(!await store.revise('groups',group,{roster:[...members,user]})){
        fail(409,'The group changed. Refresh the invitation and try again.');
      }
    }catch(error){
      // Release the claim if a simultaneous membership edit won. Never
      // overwrite a newer invitation that replaced this one in the meantime.
      await store.revise('invitations',{_id:invite._id,revision:(invite.revision || 0)+1},{status:'pending'});
      throw error;
    }
    privateResponse(res).json({ok:true,group:groupInfo(group,user)});
  });
  return pendingInvites;
}
