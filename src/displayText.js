import {useSyncExternalStore} from 'react';

const phone=matchMedia('(max-width: 700px), (pointer: coarse) and (max-width: 1024px)');
function subscribe(refresh){
  phone.addEventListener('change',refresh);
  return ()=>phone.removeEventListener('change',refresh);
}
export function usePhoneLayout(){
  return useSyncExternalStore(subscribe,()=>phone.matches);
}

// Only for published labels and copy. Editing, searching and saving use the original value.
const emoji=/(?:[#*0-9]\uFE0F?\u20E3|[\p{Emoji_Presentation}\p{Extended_Pictographic}][\uFE0F\uFE0E\p{Emoji_Modifier}\u{E0020}-\u{E007F}]*\u200D?)/gu;
export function displayText(value,fallback='…'){
  if(!phone.matches || typeof value!=='string')return value;
  const clean=value.replace(emoji,mark=>['©','®','™'].includes(mark)?mark:'');
  if(clean===value)return value;
  return clean.replace(/ {2,}/g,' ').replace(/ +([,.!?])/g,'$1').trim() || fallback;
}
