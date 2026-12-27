import React from 'react';

function Sticker({className='',children}){
  return <svg className={'kLoop '+className} viewBox="0 0 120 112" fill="none" aria-hidden="true"
    stroke="#123f62" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round">{children}</svg>;
}

export function Trolley(){
  return <Sticker className="trolley">
    <g className="cartFrame">
      <path d="M9 32h16l8 13h75l-9 30-59 6h55" stroke="#fff" strokeWidth="15"/>
      <g className="cartParcel">
        <path d="M44 54V27l17-4q-20-19-5-17 7 1 12 14 9-19 18-12 5 5-8 13l13-1 5 36Z" fill="#fff" stroke="white" strokeWidth="12"/>
        <path d="M67 23Q40 12 53 7t14 16Q75 0 85 8t-18 15" fill="#70bcea"/>
        <path d="m43 27 46-7 6 34-46 6Z" fill="#6abcdf"/>
        <path d="m60 25 10-2 5 31-10 2Z" fill="white"/>
      </g>
      <path d="M8 30h16l18 52h50" strokeWidth="5"/>
      <path d="M31 42h78l-9 30-61 3Z" fill="#f9fdff"/>
      <path d="M42 82h54M93 50l-4 16" stroke="#6db9e7"/>
      <path d="M6 54h15m-8 11h9m-2 11h7" strokeWidth="3"/>
      <path className="inkBlink" d="M55 53v3m21-3v3" strokeWidth="5"/>
      <path d="M60 62q6 7 12 0" strokeWidth="3"/>
    </g>
    {[48,89].map(x=><g transform={'translate('+x+' 94)'} key={x}>
      <circle r="11" fill="white" stroke="white"/><circle r="9" fill="#66b9e8"/>
      <path className="cartSpin" strokeWidth="3" d="M-1-8v5M1 8V3"/>
    </g>)}
  </Sticker>;
}

export function Sketchbook(){
  return <Sticker className="sketchbook">
    <rect x="16" y="21" rx="9" width="76" height="79" fill="white" stroke="white" strokeWidth="14"/>
    <rect x="16" y="21" rx="9" width="76" height="79" fill="#64afde"/>
    <rect x="16" y="20" rx="8" width="70" height="73" fill="#fff"/>
    <path d="M30 13v16m20-16v16m20-16v16" strokeWidth="5"/>
    <path d="M30 42h39M30 53h25" stroke="#79c0ed"/>
    <path className="penLine" pathLength="1" d="M31 76q12-17 11-4t13 0q7-8 14 0"/>
    <g className="pencilShift">
      <path d="M68 73l1-17 28-42 15 10-28 42Z" stroke="white" strokeWidth="12"/>
      <path d="M68 73l1-17 28-42q3-4 7-1l8 6q3 3 0 6L84 66Z" fill="#88cdf6"/>
      <path d="m69 56 15 10-16 7Z" fill="white"/>
      <path d="m90 25 15 10m-20 9-9 13" strokeWidth="3"/>
    </g>
  </Sticker>;
}

export function Loupe(){
  return <Sticker className="loupe">
    <path fill="white" strokeWidth="2.8" d="M10 28q10 0 12-14 2 14 12 14-10 2-12 14-2-12-12-14ZM89 23q8 0 10-10 1 10 9 10-8 1-9 10-2-9-10-10Z"/>
    <g className="lensSweep">
      <path d="m65 67 26 25" strokeWidth="22" stroke="#fff"/>
      <path d="m65 67 26 25" strokeWidth="16"/>
      <path d="m73 74 18 18" stroke="#54a9da" strokeWidth="9"/>
      <circle cx="52" cy="48" r="36" fill="white" stroke="white"/>
      <circle cx="52" cy="48" r="32" fill="#70b6e3"/>
      <circle cx="52" cy="48" r="25" fill="#ecf9ff" strokeWidth="2.5"/>
      <path d="M37 36q5-7 13-6" stroke="#80c7f0" strokeWidth="3"/>
      <g className="lensLook">
        <path className="inkBlink" d="M43 46v5m17-5v5" strokeWidth="5"/>
        <circle cx="52" cy="59" r="2" strokeWidth="2"/>
      </g>
    </g>
  </Sticker>;
}

export function Tag(){
  return <Sticker className="swingTag">
    <g className="tagString">
      <path d="m58 30 25 0 27 26-47 47-42-42Z" stroke="white" strokeWidth="14" fill="white"/>
      <path d="M52 34l32-4 26 26-48 48L21 63Z" fill="#6db9e8"/>
      <path d="M55 25h28l14 14v18L54 95 15 57Z" fill="white"/>
      <path d="M42 52 65 75" strokeWidth="2.2" strokeDasharray="3 5"/>
      <path d="m31 56 21 21m-14-24 18 18" stroke="#66b5e6" strokeWidth="5"/>
      <circle cx="76" cy="43" r="6" fill="#83cff6"/>
      <path d="M77 41Q55 9 84 9t2 30" strokeWidth="3.7"/>
    </g>
  </Sticker>;
}

// A printed initial keeps a listing identifiable until the seller adds a photo.
export function InstantPrint({name}){
  const initial=Array.from(name.trim())[0];
  return <svg className="kLoop instantPrint" viewBox="0 0 206 174" aria-hidden="true" fill="none"
    stroke="#123f62" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round">
    <ellipse cx="104" cy="161" rx="76" ry="6" stroke="none" fill="#174f79" opacity=".14"/>
    <g transform="rotate(-7 102 120)">
      <g className="photoSlip">
        <rect x="64" y="15" width="77" height="73" rx="4" fill="white" stroke="white" strokeWidth="10"/>
        <rect x="64" y="15" width="77" height="73" rx="4" fill="#fff"/>
        <path d="M73 24h59v59H73Z" fill="#85cef3" strokeWidth="2"/>
        <text x="102" y="69" textAnchor="middle" fill="#123f62" stroke="none">{initial}</text>
        <path d="M115 38q6 0 7-8 1 8 7 8-6 1-7 8-1-7-7-8Z" fill="white" stroke="none"/>
      </g>
      <path d="M49 155q-13 0-13-15v-23l12-30q2-5 9-5h91q7 0 10 5l12 30v23q0 15-13 15Z" fill="white" stroke="white" strokeWidth="11"/>
      <path d="M37 115 49 86q2-4 9-4h91q7 0 9 6l11 27Z" fill="#6fb9e4"/>
      <path d="M58 87h88" strokeWidth="5"/>
      <rect x="36" y="105" width="134" height="48" rx="12" fill="#faffff"/>
      <path d="M43 140q1 6 8 6h40m5 0h5" stroke="#b4def8"/>
      <circle cx="55" cy="121" r="5.5" fill="#75c6ec"/>
      <path className="inkBlink" d="M87 122v6m30-6v6" strokeWidth="6"/>
      <path d="M95 132q7 9 14 0"/>
      <path d="M138 117h19m-19 7h19m-19 7h10" stroke="#5faee2" strokeWidth="3"/>
    </g>
    <g className="printBurst">
      <path d="m32 62-12-6m18-4-9-13m21 8-1-12" stroke="var(--accent-deep)"/>
      <path d="M165 34q2 15 14 16-12 2-14 17-2-15-14-17 12-1 14-16Z" strokeWidth="2.8" fill="#fff"/>
    </g>
  </svg>;
}
