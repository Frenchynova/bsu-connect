import React from 'react';

// Stretch only the canopy, so the shop's own artwork keeps its proportions.
export function Awning(){
  const fold=React.useId();
  return <svg className="kAwning" aria-hidden="true" viewBox="0 0 450 64" preserveAspectRatio="none"
    stroke="#154e7b" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round">
    <defs>
      <linearGradient id={fold} x1="0" y1="0" x2="0" y2="1">
        <stop stopColor="#1b5ea7" stopOpacity=".24"/>
        <stop offset=".78" stopColor="#fff" stopOpacity=".16"/>
        <stop offset="1" stopColor="#fff" stopOpacity=".5"/>
      </linearGradient>
    </defs>
    {Array.from({length:9},(_,i)=>{
      const x=i*50,top=18+i*46;
      const cloth=`M${x} 32Q${(x+top)/2+1} 16 ${top} 3h46Q${(x+top)/2+49} 16 ${x+50} 32Z`;
      return <g key={i}>
        <path d={cloth} fill={i%2?'#fcfeff':'#89bdff'}/>
        <path d={cloth} fill={`url(#${fold})`} stroke="none"/>
        <g className="canopyEdge" style={{animationDelay:(i*.13-3)+'s'}}>
          <path d={`M${x} 32h50v5c0 28 -48 30 -50 1Z`} fill={i%2?'#e5f4ff':'#2267db'}/>
          <path d={`M${x+7} 38q2 12 14 13m7 0h.2`} fill="none" stroke="#fff" strokeWidth="3.7"/>
        </g>
      </g>;
    })}
  </svg>;
}

// A hanging sign is the storefront fallback until the seller adds a photo.
export function ShopSign(){
  return <svg className="shopSign" viewBox="0 0 240 180" fill="none" strokeLinecap="round" aria-hidden="true">
    <g stroke="#91c6ff" strokeWidth="3.5">
      <path d="M64 0v57M175 0v53"/>
      <path d="M32 46Q30 62 16 64L18 141Q34 142 36 157L209 152Q208 139 223 135L220 57Q205 56 204 41Z" fill="#f8fdff"/>
    </g>
    <path d="M39 53Q36 65 23 69L25 135Q37 137 41 150L203 145Q206 135 216 130L214 63Q202 61 198 48Z" stroke="#22668b" strokeWidth="1.6"/>
    <g fill="#22668b">
      <circle cx="64" cy="61" r="3"/>
      <circle cx="175" cy="58" r="3"/>
      <path d="M38 86q2 14 10 15-9 2-10 15-2-12-9-15 7-2 9-15m162-5q2 12 10 14-8 2-10 15-1-12-9-15 7-2 9-14"/>
    </g>
    <path d="M82 136q29-7 67-4m7 0h.1" stroke="#70b6ff" strokeWidth="4"/>
  </svg>;
}

export function Receipt(){
  return <svg className="kReceipt" viewBox="0 0 150 136" fill="none" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round">
    <g transform="rotate(11 75 68)" stroke="#123f61" strokeWidth="4">
      <path d="M26 17h89q14 0 14 14v16h-22v73l-13-9-12 10-12-10-12 10-12-10-12 10-11-10V17Z" fill="white" stroke="white" strokeWidth="16"/>
      <path d="M86 17h29q14 0 14 14v15h-23" fill="#5baadd"/>
      <path d="M23 17h92q-10 1-10 15v89l-12-10-12 10-12-10-12 10-12-10-12 10-10-10Z" fill="#f8fdff"/>
      <path d="M37 32h42M37 43h25m9 0h17" stroke="#7ebee4" strokeWidth="5"/>
      <path d="M37 62h48M37 76h32" stroke="#2563eb" strokeWidth="6"/>
      <path d="M35 97h53" stroke="#4087b5" strokeDasharray="4 7" strokeWidth="3"/>
      <circle cx="109" cy="89" r="23" stroke="white" strokeWidth="11"/>
      <circle cx="109" cy="89" r="23" fill="#2563eb"/>
      <path d="M92 88q1-10 10-14m6-2h.2" stroke="#fff" strokeWidth="2.8"/>
      <path className="receiptTick" pathLength="1" d="M98 89l8 8 14-17" stroke="white" strokeWidth="5.5"/>
    </g>
    <path d="M15 16Q16 27 26 28Q16 29 15 40Q14 29 4 28Q14 27 15 16M133 2q1 10 9 11-8 1-9 11-1-10-9-11 8-1 9-11" fill="currentColor"/>
  </svg>;
}
