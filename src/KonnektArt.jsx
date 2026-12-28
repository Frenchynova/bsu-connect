import React from 'react';

// Vector finishes stay crisp on a large display without adding a texture download.
function Finish({id,colors,vertical=false}){
  return <linearGradient id={id} x2={vertical?0:1} y2={vertical?1:0}>
    {colors.map((color,i)=><stop key={i} offset={i/(colors.length-1)} stopColor={color}/>)}
  </linearGradient>;
}

export function Bag(){
  return <svg viewBox="0 0 320 336" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="bag-face" x1="0" x2=".97" y2="1">
        <stop stopColor="#8ad9ff"/><stop offset=".3" stopColor="#499bef"/>
        <stop offset=".72" stopColor="#1659eb"/><stop offset="1" stopColor="#164773"/>
      </linearGradient>
      <Finish id="bag-edge" colors={['#1852d5','#072880','#1243b2']}/>
      <Finish id="cord" colors={['#76a7ea','#fff','#d9eaff','#fff','#88b4f2']}/>
      <Finish id="ring" colors={['#8da8d2','#fff','#6c90c8']} vertical/>
      <path id="strap" d="M100 131C99 -2 220 -13 211 116"/>
    </defs>
    <path d="M79 122C77 -16 202 -28 192 108" stroke="#3058a2" strokeWidth="11"/>
    <path d="M79 120C77 -16 202 -28 192 108" stroke="#a3c8ff" strokeWidth="7"/>
    <path d="M29 88L234 68L262 92L61 119Z" fill="#103eac"/>
    <path d="M29 88L234 68L203 81L37 97Z" fill="#2664ed"/>
    <path d="M29 88L53 96L72 115L63 315L14 272Z" fill="url(#bag-edge)"/>
    <path d="M29 88L53 96L39 252L14 272Z" fill="#3877ed"/>
    <path d="M14 272L39 252L63 315Z" fill="#0d359c"/>
    <path d="M29 88L234 68M53 96L38 252" stroke="#bbd9ff" strokeWidth="1.8" opacity=".55"/>
    <path d="M66 111L262 92L300 281L63 315Z" fill="url(#bag-face)"/>
    <path d="M66 111L262 92L300 281M66 111L63 315" stroke="#aaceff" strokeWidth="1.8"/>
    <path d="M65 302L296 269" stroke="#0e43cf" opacity=".45"/>
    <path d="M65 304L297 271" stroke="#629cff" opacity=".52"/>
    <g stroke="#fff" strokeLinecap="round" strokeWidth="5" opacity=".93">
      <path d="M84 123q-8 0-8 9l-1 38M286 250l2 13q1 9-9 10l-28 4"/>
      <path d="M75 182h.2M241 279h.2" strokeWidth="6"/>
    </g>
    <image href="/images/konnekt-light.png" width="128" height="128" transform="matrix(1 -.12 .048 1 108 145)"/>
    {[[100,131],[211,116]].map(([x,y])=><g key={x}>
      <circle cx={x} cy={y} r="11" fill="#0e429a"/><circle cx={x} cy={y} r="9" fill="url(#ring)"/>
      <circle cx={x} cy={y} r="6" fill="#122d6b"/>
    </g>)}
    <use href="#strap" stroke="#0c328f" strokeWidth="14" transform="translate(2 3)" opacity=".42"/>
    <use href="#strap" stroke="url(#cord)" strokeWidth="12" strokeLinecap="round"/>
    <use href="#strap" stroke="#fff" strokeWidth="2.5" transform="translate(-2 -2)" opacity=".85"/>
    <use href="#strap" stroke="#7399cf" strokeWidth="8" strokeDasharray=".72 2.5" opacity=".37"/>
  </svg>;
}

export function Camera(){
  return <svg viewBox="0 0 375 288" fill="none" aria-hidden="true">
    <defs>
      <Finish id="alloy" colors={['#7896c8','#f9fcff','#d9e6f9','#fff','#bcd1f4','#c5ddff','#6389d1']}/>
      <Finish id="barrel" colors={['#5d79aa','#182d57','#5a729b','#21345e','#081a44']} vertical/>
      <Finish id="camera-shell" colors={['#1b43cb','#397ffc','#72adff','#3e89ff','#1250d3']} vertical/>
      <linearGradient id="rim" x2=".78" y2="1">
        <stop stopColor="#fff"/><stop offset=".37" stopColor="#b8cff3"/><stop offset=".57" stopColor="white"/>
        <stop offset=".8" stopColor="#759bda"/><stop offset="1" stopColor="#cde2ff"/>
      </linearGradient>
      <radialGradient id="optics" cx=".32" cy=".18" r=".82">
        <stop stopColor="#6792ff"/><stop offset=".37" stopColor="#1644a7"/><stop offset=".58" stopColor="#0e2046"/>
        <stop offset=".87" stopColor="#06183c"/><stop offset="1" stopColor="#2655b5"/>
      </radialGradient>
      <pattern id="grip" patternUnits="userSpaceOnUse" width="4" height="4">
        <circle cx="1" cy="1" r=".9" fill="#0a3083" opacity=".45"/>
        <circle cx="2" cy="2" r=".8" fill="white" opacity=".25"/>
      </pattern>
    </defs>
    <g transform="matrix(1 .045 -.02 1 0 0)">
      <rect x="26" y="57" width="337" height="170" rx="24" fill="#5a8ddf"/>
      <rect x="23" y="54" width="337" height="170" rx="24" fill="url(#alloy)"/>
      <rect x="263" y="28" width="59" height="32" rx="10" fill="url(#alloy)"/>
      <rect x="263" y="30" width="59" height="27" rx="8" stroke="#2a477c" strokeDasharray=".8 3" strokeWidth="4"/>
      <ellipse cx="292" cy="30" rx="28" ry="5" fill="#eaf4ff" stroke="white" strokeWidth="2"/>
      <rect x="55" y="39" width="57" height="24" rx="9" fill="url(#barrel)"/>
      <rect x="66" y="32" width="35" height="17" rx="8" fill="#2563eb"/>
      <rect x="16" y="61" width="330" height="176" rx="25" fill="url(#alloy)" stroke="url(#rim)" strokeWidth="2"/>
      <path d="M16 111H346V206Q346 220 330 220H31Q16 220 16 205Z" fill="url(#camera-shell)"/>
      <path d="M16 111H346V206Q346 220 330 220H31Q16 220 16 205Z" fill="url(#grip)"/>
      <path d="M16 111H346M49 63H322" stroke="white" strokeWidth="2"/>
      <rect x="259" y="74" width="63" height="25" rx="5" fill="#173563"/>
      <rect x="263" y="77" width="55" height="19" rx="3" fill="#e3eeff"/>
      {Array.from({length:10},(_,i)=><path key={i} d={'M'+(266+i*5)+' 78v17'} stroke="#9db8df" strokeWidth="2"/>)}
      <circle cx="54" cy="87" r="9" fill="#13305a" stroke="#fff" strokeWidth="2"/>
      <circle className="inkBlink" cx="53" cy="85" r="4.7" fill="#679dff"/>
      <path d="M70 84h28m-28 5h20" stroke="#6a84aa" strokeWidth="2"/>
      <path d="M27 177v18q0 13 15 13M53 208h.1M331 122v38m0 12v.2" stroke="white" strokeWidth="4" strokeLinecap="round"/>
      <path d="M132 63L150 24Q153 16 163 16H215Q225 16 229 25L246 63" fill="url(#alloy)" stroke="url(#rim)" strokeWidth="2"/>
      <rect x="158" y="27" width="61" height="27" rx="7" fill="#183769"/>
      <rect x="162" y="31" width="53" height="19" rx="5" fill="#091629"/>
      <path d="M165 34h46l-40 6Z" fill="#577bc1"/>
      <circle cx="296" cy="153" r="13" fill="url(#rim)" stroke="#194eb6" strokeWidth="3"/>
      <circle cx="296" cy="153" r="8" fill="url(#alloy)"/>
    </g>
    <circle cx="182" cy="162" r="101" fill="#092459" opacity=".25"/>
    <circle cx="174" cy="157" r="99" fill="url(#alloy)" stroke="white" strokeWidth="2"/>
    <circle cx="168" cy="159" r="94" fill="url(#barrel)"/>
    <g transform="translate(156 169)">
      <circle r="94" fill="url(#rim)" stroke="#142c54" strokeWidth="2"/>
      <circle r="89" fill="#112449" stroke="url(#barrel)" strokeWidth="3"/>
      <circle r="83" stroke="#99b8ed" strokeDasharray="1.1 3.6" strokeWidth="6"/>
      <circle r="77" fill="url(#barrel)" stroke="#080f28" strokeWidth="3"/>
      <circle r="70" fill="#0b1838" stroke="url(#rim)" strokeWidth="2"/>
      <circle r="64" fill="url(#optics)" stroke="#061333" strokeWidth="4"/>
      <circle r="48" stroke="#6690dd" strokeOpacity=".54"/>
      <circle r="35" fill="#092152" stroke="#32559b" strokeWidth="1.4"/>
      <circle r="27" fill="#040f29" stroke="#0d2e6d" strokeWidth="4"/>
      <path d="M-52 17A55 55 0 0 1 22-50C-22-44-36-15-52 17Z" fill="#afd8ff" opacity=".75"/>
      <path d="M18 52Q42 44 48 24M10 54h.3" stroke="white" strokeLinecap="round" strokeWidth="4"/>
      <ellipse className="lensShine" cx="-23" cy="-27" rx="13" ry="6" fill="white" opacity=".8"/>
      <circle cx="16" cy="20" r="6" fill="#2563eb" opacity=".76"/>
    </g>
  </svg>;
}

export function Orbits(){
  return <svg aria-hidden="true" className="orbitField" viewBox="0 0 1440 500" preserveAspectRatio="none" fill="none">
    <g stroke="currentColor" strokeLinecap="round">
      <path strokeWidth="2.5" d="M-48 270C78 159 97 470 379 377C486 340 385 270 373 334C355 431 509 411 608 367M842 182C952 157 1050 54 1030 114C1016 154 942 92 1082 67C1259 36 1242 389 1500 247"/>
      <path strokeWidth="6" d="M76 118l-18-13m40-5-7-26M1323 412l4 23m17-32 19 15"/>
    </g>
  </svg>;
}


export function Wave(){
  return <svg className="kWave kLoop" width="100%" height="30" aria-hidden="true">
      <defs><pattern id="scallops" width="78" height="30" patternUnits="userSpaceOnUse"><path d="M0 8C18 8 20 24 39 24S60 8 78 8V31H0Z" fill="var(--paper)"/></pattern></defs>
      <rect className="rollingEdge" width="100%" height="30" fill="url(#scallops)"/>
    </svg>;
}
