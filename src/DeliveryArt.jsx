import React,{useId} from 'react';

function Wheel({x}){
  return <g transform={'translate('+x+' 109)'}>
    <circle r="19" fill="#fff" stroke="#fff" strokeWidth="4"/>
    <circle r="17" fill="#123f62"/>
    <circle r="11" fill="#f8fdff" strokeWidth="1.6"/>
    <g className="courierSpokes" stroke="#519aca" strokeWidth="2.5">
      <path d="M0-9V9M-9 0H9"/>
    </g>
    <circle r="4" fill="#7ac5f1" strokeWidth="2"/>
  </g>;
}

function Palm({x,y}){
  return <g transform={'translate('+x+' '+y+')'}>
    <path d="M-2 0Q4 29-8 62H0Q8 30 2 0Z" fill="#fff"/>
    <path d="M1 17h3M0 26h4M-1 35h5"/>
    <path d="M0 0Q-13-22-29-4Q-15-8 0 0Q-20-3-21 17Q-7 7 0 0Q-5 11 5 21Q8 8 0 0Q13-4 26 9Q21-10 0 0Q10-17 24-13Q10-26 0 0Q4-17-8-24Q-10-8 0 0Z" fill="#90ceef"/>
  </g>;
}

// Repeat one skyline at the exact distance it travels so the loop has no cut.
function Skyline({x}){
  return <g transform={'translate('+x+' 0)'} stroke="#5696bd" strokeWidth="1.7">
    <path d="M0 97 56 66 84 83 166 48 241 97 277 72 320 97V120H0" fill="#aadbf7"/>
    <path d="m126 66 40-18-12 18 10-3-23 24" fill="#ebf8ff" stroke="none"/>
    <path d="M202 116V83h92v33M199 83v-6h98v6Z" fill="#fff"/>
    {[210,222,265,277].map(x=><path key={x} d={`M${x} 115V94a4 4 0 0 1 8 0v21`} fill="#8ecaf1"/>)}
    <path d="M234 116V72a14 14 0 0 1 28 0v44ZM248 58V39l17 4-17 5" fill="#dff3ff"/>
    <path d="M241 115V96a7 7 0 0 1 14 0v19" fill="#77b8e2"/>
    <circle cx="248" cy="73" r="8" fill="#fff"/><path d="M248 69v4l4 2" fill="none"/>
    <Palm x={51} y={63}/><Palm x={121} y={69}/>
    <path d="M0 103q46-13 94 0t106 0q65-12 120 0v19H0" fill="#7bbfe9"/>
  </g>;
}

export default function DeliveryArt(){
  const sky=useId();
  return <svg className="kLoop deliveryArt" aria-hidden="true" viewBox="0 0 320 146"
    fill="none" strokeLinecap="round" strokeLinejoin="round">
    <defs><clipPath id={sky}><path d="M19 114Q-5 49 73 58Q89 7 153 34Q211-7 253 55Q316 54 301 114Z"/></clipPath></defs>
    <g clipPath={'url(#'+sky+')'}>
      <path fill="#ddf2ff" d="M0 0h320v114H0z"/>
      <path d="M32 78q7-13 22-11 6-12 22-9 13 3 13 14l17 6ZM204 59q3-12 14-10 8-14 24-5l18 15Z" fill="white"/>
      <g className="courierSky"><Skyline x={0}/><Skyline x={320}/></g>
    </g>
    <g stroke="#123f62" strokeWidth="2.8">
      <path d="M14 114H306M32 122H81M58 131h12m174-7h45" stroke="#6daed7" strokeWidth="2"/>
      <path className="courierLane" d="M44 136H276" stroke="#6daed7" strokeDasharray="14 15 4 15" strokeWidth="2"/>
      <path d="M92 127h145" stroke="#75aed2" strokeWidth="4"/>
      <path d="M58 81h24m-50 9h8m7 0h29m-12 11h14" stroke="white" strokeWidth="6"/>
      <path className="courierWind" d="M58 81h24m-50 9h8m7 0h29m-12 11h14" strokeWidth="2.2"/>
      <path d="M92 110Q87 82 103 74V33H149V68H171L175 96H188L195 59L180 51 176 33 199 47 216 45V59L205 62 217 87 230 100 224 110Z"
        fill="#fff" stroke="white" strokeWidth="12"/>
      <Wheel x={121}/><Wheel x={211}/>
      <g className="courierRide">
        <path d="M211 109 197 69M198 52 178 31" strokeWidth="5"/>
        <ellipse cx="177" cy="29" rx="6" ry="8" transform="rotate(-30 177 29)" fill="#bfe6ff"/>
        <path d="M91 105q7-27 28-27h34l16 22h13q15-2 10-22l-5-23h14l10 34-20 20h-29L143 94q-34-10-52 11Z" fill="#70bff0"/>
        <path d="M189 99q22-27 43 1l-9 2q-13-12-26 1Z" fill="#66b6e9"/>
        <path d="M96 108q-4-28 31-28t31 28Z" fill="#9edbff"/>
        <path d="M103 96q10-15 33-9m-3 10h13m-14 5h10" stroke="white" strokeWidth="2.5"/>
        <path d="M97 73h59M101 73l7 9" strokeWidth="4"/>
        <rect x="145" y="66" width="33" height="12" rx="6" fill="#22668b"/>
        <path d="M190 54q-1-10 21-11v17q-21 1-21-6Z" fill="#60b6ea"/>
        <ellipse cx="212" cy="51.5" rx="5" ry="9" fill="#fff"/>
        <path d="M177 54H196" strokeWidth="5"/>
        <path d="M225 47l8-4m-7 10h11m-12 6 7 3" strokeWidth="2.4"/>
        <g className="courierRibbon">
          <path d="M104 39Q92 47 78 38T48 38l10 4-7 9Q66 42 79 50T104 47Z" fill="#66b6e9" strokeWidth="2.3"/>
        </g>
        <rect x="100" y="31" width="48" height="41" rx="4" fill="#f8fdff"/>
        <path d="M99 32h50V42H99Z" fill="#89cef7"/>
        <path d="M124 32C88 31 107 3 124 32C143 3 158 32 124 32Z" fill="#73c1f0"/>
        <path d="M119 32h10V42h-10Z" fill="white" strokeWidth="2"/>
        <path className="inkBlink" d="M114 52v3m20-3v3" strokeWidth="4.5"/>
        <path d="M118 59q6 8 12 0"/>
        <path d="M111 59l-2 3m30-3-2 3" stroke="#64b6e6"/>
      </g>
    </g>
    <path d="M70 7q1 10 10 11-9 1-10 11-1-10-10-11 9-1 10-11ZM263 14q1 7 7 8-6 1-7 8-1-7-7-8 6-1 7-8Z" fill="currentColor"/>
  </svg>;
}
