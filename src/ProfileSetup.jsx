import {CampusCover} from './CampusArt';
import {displayText} from './displayText';
import React,{useEffect,useId,useRef,useState} from 'react';
import {api,Field,Form} from './ui';

const photoLimit=3*1024*1024;
const photoTypes=['image/jpeg','image/png','image/webp'];

export function displayName(profile,user){
  const value=profile?.display?.trim() || '';
  return user.startsWith('g.') && value===user?'':value;
}

export function ProfileAvatar({name,src}){
  const [failed,setFailed]=useState('');
  const initial=Array.from(displayText(name,'B').trim())[0]?.toLocaleUpperCase() || 'B';
  return <span className="profileSeal" aria-hidden="true">
    {src && src!==failed?<img src={src} alt="" onError={()=>setFailed(src)}/>:initial}
  </span>;
}

function readPhoto(file){
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result);
    reader.onerror=()=>reject(new Error('That photo could not be read. Try choosing it again.'));
    reader.readAsDataURL(file);
  });
}

function useProfilePhoto(initialUrl){
  // undefined keeps the saved photo, null removes it, and a File replaces it.
  const [file,setFile]=useState();
  const [preview,setPreview]=useState('');
  const [error,setError]=useState('');
  const input=useRef(null);

  useEffect(()=>{
    if(!file){setPreview('');return;}
    const url=URL.createObjectURL(file);
    setPreview(url);
    return ()=>URL.revokeObjectURL(url);
  },[file]);

  function choose(event){
    const photo=event.target.files?.[0];
    if(!photo)return;
    if(!photoTypes.includes(photo.type) || photo.size>photoLimit){
      setError('Choose a JPG, PNG, or WebP photo up to 3 MB.');
      event.target.value='';
      return;
    }
    setError('');
    setFile(photo);
  }

  function remove(){
    setFile(null);
    setError('');
    input.current.value='';
    input.current.focus();
  }

  return {file,error,input,choose,remove,clearError:()=>setError(''),src:file===null?'':preview || initialUrl};
}

function PhotoField({label,kind,photo}){
  const id=useId();
  return <div className="profilePhotoControl">
    <label htmlFor={id}>{label}</label>
    <small id={id+'-help'}>JPG, PNG, or WebP up to 3 MB.</small>
    <div className="kPhotoPicker">
      <span aria-hidden="true">{photo.src?'Change photo':'Choose photo'}</span>
      <input id={id} ref={photo.input} type="file" aria-describedby={id+'-help'} accept={photoTypes.join(',')} onChange={photo.choose}/>
    </div>
    {photo.file && <small role="status">{photo.file.name}</small>}
    {(photo.file || photo.src || photo.error) && <button type="button" className="plain" onClick={photo.error?photo.clearError:photo.remove}>{photo.error?'Clear selection':'Remove '+kind}</button>}
    {photo.error && <p role="alert">{photo.error}</p>}
  </div>;
}

export function ProfileCoverImage({src}){
  const [failed,setFailed]=useState('');
  return src && src!==failed ? <img className="passCoverImage" src={src} alt="" onError={()=>setFailed(src)}/> : <CampusCover/>;
}

export function ProfileEditor({profile,user,onSave,cancel,onSkip}){
  const existingName=displayName(profile,user);
  const [name,setName]=useState(existingName || (user.startsWith('g.')?'':user));
  const [course,setCourse]=useState(profile.course || '');
  const [interest,setInterest]=useState(profile.interest || '');
  const [bio,setBio]=useState(profile.bio || '');
  const [sharePass,setSharePass]=useState(Boolean(profile.sharePass));
  const [skipError,setSkipError]=useState('');
  const [skipping,setSkipping]=useState(false);
  const fieldId=useId();
  const avatar=useProfilePhoto(profile.avatarUrl);
  const cover=useProfilePhoto(profile.coverUrl);

  async function save(fields){
    if(avatar.error || cover.error)throw Error('Choose a supported photo or remove the selection before saving.');
    if(bio!==profile.bio && bio.length>50)throw Error('Shorten your new bio to 50 characters or keep your previous one.');
    setSkipError('');
    const changes={...fields,sharePass};
    for(const [key,{file}] of [['avatar',avatar],['cover',cover]]){
      if(file!==undefined)changes[key]=file===null?null:await readPhoto(file);
    }
    const updated=await api('profile',changes);
    window.dispatchEvent(new CustomEvent('konnekt-profile',{detail:updated}));
    onSave(updated);
  }

  async function skip(){
    setSkipError('');
    setSkipping(true);
    try{
      await api('profile/skip',{});
      onSkip();
    }catch(error){
      setSkipError(error.message);
      setSkipping(false);
    }
  }

  return <div className="profileStudio">
    <section className="profilePreview hasPassCover" aria-labelledby="profile-preview-title">
      <ProfileCoverImage src={cover.src}/>
      <h2 id="profile-preview-title">Campus pass preview</h2>
      <ProfileAvatar name={name} src={avatar.src}/>
      <strong>{name.trim() || 'Your name'}</strong>
      {(course || interest) && <p>{[course.trim(),interest.trim()].filter(Boolean).join(' · ')}</p>}
      {bio.trim() && <p className="previewBio">{bio}</p>}
    </section>
    <Form title={onSkip?'Make it yours':'Edit campus pass'} submit={onSkip?'Save and continue':'Save profile'}
      onSave={save} cancel={cancel} disabled={skipping}
      secondaryAction={onSkip && <button type="button" className="plain" onClick={skip}>{skipping?'Continuing…':'Skip for now'}</button>}>
      <div className="profileFields">
        <Field label="Display name" name="display" autoComplete="nickname" maxLength={40} value={name} onChange={event=>setName(event.target.value)}/>
        <div className="profileFieldPair photoFieldPair">
          <PhotoField label="Profile photo" kind="photo" photo={avatar}/>
          <PhotoField label="Cover photo" kind="cover" photo={cover}/>
        </div>
        <div className="profileFieldPair">
          <Field label="Course" name="course" maxLength={70} required={false} value={course} onChange={event=>setCourse(event.target.value)}/>
          <Field label="Hobbies" name="interest" maxLength={60} required={false} value={interest} onChange={event=>setInterest(event.target.value)}/>
        </div>
        <div>
          <label htmlFor={fieldId+'-bio'}>Short bio</label>
          <small id={fieldId+'-bio-help'}>{bio.length>50?'Your saved bio can stay. Use up to 50 characters for a new one.':bio.length+' / 50 characters'}</small>
          <textarea id={fieldId+'-bio'} aria-describedby={fieldId+'-bio-help'} rows="2" name="bio" maxLength={50} value={bio} onChange={event=>setBio(event.target.value)}/>
        </div>
        <div className="profileSharing">
          <label htmlFor={fieldId+'-share'}>
            <input id={fieldId+'-share'} type="checkbox" checked={sharePass} onChange={event=>setSharePass(event.target.checked)} aria-describedby={fieldId+'-share-help'}/>
            Share my campus pass
          </label>
          <small id={fieldId+'-share-help'}>Signed-in students can see your pass and photos. Saved listings and followed interests stay private.</small>
        </div>
      </div>
      {skipError && <p role="alert">{skipError}</p>}
    </Form>
  </div>;
}

export default function ProfileSetup({user,finish}){
  const [profile,setProfile]=useState(null);
  const [error,setError]=useState('');
  const [attempt,setAttempt]=useState(0);

  useEffect(()=>{
    let active=true;
    setError('');
    api('profile').then(result=>{if(active)setProfile(result);})
      .catch(error=>{if(active)setError(error.message);});
    return ()=>{active=false;};
  },[user,attempt]);

  return <section className="profileSetup" aria-labelledby="welcome-title">
    <div className="profileSetupIntro">
      <h1 id="welcome-title">Set up your <em>campus pass.</em></h1>
      <p>Add a name and photo, then choose who can see your campus pass.</p>
    </div>
    {error && <div role="alert"><p>{error}</p><button type="button" onClick={()=>setAttempt(attempt+1)}>Retry</button></div>}
    {profile?<ProfileEditor profile={profile} user={user} onSave={finish} onSkip={finish}/>:
      !error && <p role="status">Loading your profile…</p>}
  </section>;
}
