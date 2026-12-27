import React from 'react';

// Original sticker illustrations. The outer white keylines keep the edges visible in both themes.
export function Bag(){
  return <svg viewBox="0 0 278 275" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id="tote" x1="0" y1="0" x2=".85" y2="1">
        <stop stopColor="#fff"/><stop offset=".6" stopColor="#ffedb2"/><stop offset="1" stopColor="#ffbf8e"/>
      </linearGradient>
      <pattern id="screen" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.15" fill="#184c6b" opacity=".55"/></pattern>
    </defs>
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M45 80H80C75 4 192 4 191 81H224L248 230 199 252 21 222Z" fill="white" stroke="white" strokeWidth="23"/>
      <path d="M109 78Q110 18 146 20T191 80" stroke="#113e60" strokeWidth="13"/>
      <path d="M109 78Q110 18 146 20T191 80" stroke="#ffcb6a" strokeWidth="5"/>
      <g stroke="#133f62" strokeWidth="5">
        <path d="M45 78 220 68 246 225 200 249 23 219Z" fill="#ffcda7"/>
        <path d="M45 78 75 62 220 68 194 91Z" fill="#22668b"/>
        <path d="M194 90 219 68 246 225 200 249Z" fill="#ef8960"/>
        <path d="M194 90 219 68 246 225 200 249Z" fill="url(#screen)" stroke="none"/>
        <path d="M209 91 222 212 203 243M222 212 244 225" strokeWidth="3.5"/>
        <path d="M45 78 194 90 200 249 23 219Z" fill="url(#tote)"/>
        <path d="M47 201 169 221" stroke="#aed9f2" strokeWidth="4"/>
        <ellipse cx="80" cy="101" rx="8" ry="7" fill="#113e60"/>
        <ellipse cx="161" cy="108" rx="8" ry="7" fill="#113e60"/>
      </g>
      <path d="M80 101C78 -8 174 5 161 108" stroke="#133f62" strokeWidth="16"/>
      <path d="M80 100C78 -8 174 5 161 107" stroke="#ffbf75" strokeWidth="8"/>
      <path d="M83 68Q91 30 118 29" stroke="#fff" strokeWidth="3.5"/>
      <g transform="rotate(7 115 160)" fill="#12466e">
        <g className="inkBlink"><ellipse cx="99" cy="149" rx="6.5" ry="14"/><ellipse cx="138" cy="149" rx="6.5" ry="14"/></g>
        <path d="M79 166C88 197 142 200 155 165M72 169l12-7M149 162l12 6" fill="none" stroke="#12466e" strokeWidth="6"/>
        <path d="M67 150l-4 8m12-9-4 7m90-5-4 6m12-6-4 7" stroke="#ea7b54" strokeWidth="4"/>
      </g>
    </g>
  </svg>;
}

export function Camera(){
  return <svg viewBox="0 0 316 242" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id="glass" cx=".7" cy=".3" r=".86"><stop stopColor="#5fa9db"/><stop offset=".5" stopColor="#1a517a"/><stop offset="1" stopColor="#092f50"/></radialGradient>
      <pattern id="leather" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1" fill="#123c61" opacity=".45"/></pattern>
    </defs>
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M26 69 49 53 56 37 99 37 99 53 115 52 130 24 196 24 215 55 264 55 289 72 288 183 263 204 208 204Q163 238 114 204L40 204 26 180Z" stroke="white" strokeWidth="22" fill="white"/>
      <g stroke="#103c60" strokeWidth="5">
        <rect x="54" y="36" width="46" height="32" rx="7" fill="#ffb38a"/>
        <rect x="45" y="53" width="241" height="142" rx="19" fill="#91dfcf"/>
        <rect x="27" y="64" width="242" height="138" rx="18" fill="#f7fcff"/>
        <path d="M28 112H269V183Q269 202 249 202H45Q27 202 27 184Z" fill="#56b9a6"/>
        <path d="M28 113H269V183Q269 202 249 202H45Q27 202 27 184Z" fill="url(#leather)" stroke="none"/>
        <path d="M108 66 123 30Q125 23 137 23H184Q192 23 197 32L212 65" fill="#e0f4ff"/>
        <rect x="134" y="37" rx="4" width="48" height="20" fill="#103c60"/>
        <path d="M43 121v56q0 9 8 9M55 76h16" stroke="#a8dafa"/>
        <rect x="205" y="77" width="44" height="21" rx="5" fill="#c0e3f7" strokeWidth="4"/>
        <path d="m216 81-6 12m17-12-6 12m17-12-6 12" stroke="white" strokeWidth="3.5"/>
        <circle cx="82" cy="91" r="9" fill="#ff916b"/>
        <circle cx="226" cy="143" r="9" fill="#133f62"/>
        <circle cx="154" cy="142" r="74" fill="#103c60"/>
        <circle cx="146" cy="146" r="74" fill="#a6daf5"/>
        <circle cx="146" cy="146" r="62" fill="#f8fcff"/>
        <circle cx="146" cy="146" r="51" fill="url(#glass)"/>
        <circle cx="146" cy="146" r="32" fill="#0d3456" stroke="#74bde5" strokeWidth="3"/>
      </g>
      <path d="M105 142q4-28 31-36M173 177l5-5" stroke="white" strokeWidth="6"/>
      <path className="lensShine" d="M153 120Q156 142 177 145Q157 148 153 170Q150 147 129 145Q150 142 153 120" fill="white"/>
      <circle cx="121" cy="166" r="5" fill="white"/>
    </g>
  </svg>;
}

export function Sky(){
  return <svg aria-hidden="true" className="kSky" viewBox="0 0 1400 485" preserveAspectRatio="xMidYMid slice" fill="none">
    <defs><path id="glint" d="M0-22Q3-3 19 0Q3 3 0 22Q-3 3-19 0Q-3-3 0-22"/></defs>
    <g className="welcomeStars" fill="#ffe084" stroke="#123958" strokeWidth="2"><use href="#glint" x="346" y="82"/><use href="#glint" x="1167" y="369"/>
      <use href="#glint" transform="translate(1205 352) scale(.54)"/><use href="#glint" transform="translate(371 102) scale(.48)"/>
      <use href="#glint" transform="translate(391 345) scale(.68)"/><use href="#glint" x="79" y="154"/>
    </g>
    <g stroke="currentColor" strokeWidth="5.5" strokeLinecap="round">
      <path d="m105 113-21-18m55 3-7-33m-54 72-26-7M1313 138l27-17m-52-8 11-28m35 86 30-3"/>
      <path className="skyTrail" d="M-14 372Q82 440 189 386T340 399C376 446 289 438 319 386Q337 354 382 355M1016 110C1026 65 1095 46 1093 87C1091 123 1019 79 1118 45" strokeWidth="3.4" strokeDasharray="8 10"/>
    </g>
    <g fill="currentColor"><use href="#glint" transform="translate(1068 321) scale(.67)"/><use href="#glint" transform="translate(298 64) scale(.42)"/></g>
  </svg>;
}

export function Wave(){
  return <svg className="kWave kLoop" width="100%" height="30" aria-hidden="true">
      <defs><pattern id="scallops" width="78" height="30" patternUnits="userSpaceOnUse"><path d="M0 8C18 8 20 24 39 24S60 8 78 8V31H0Z" fill="var(--paper)"/></pattern></defs>
      <rect className="rollingEdge" width="100%" height="30" fill="url(#scallops)"/>
    </svg>;
}
