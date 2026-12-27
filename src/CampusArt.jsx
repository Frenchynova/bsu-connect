import React from 'react';
import {Plane} from './MailFlight';

// Small paper-cut illustrations share the home stickers' outlines and two blues.
function Glint({x,y,size=1}){
  return <path className="skyGlint" transform={`translate(${x} ${y}) scale(${size})`} d="M0-17Q2-2 14 0Q2 2 0 17Q-2 2-14 0Q-2-2 0-17" fill="currentColor" stroke="none"/>;
}

function Cloud({x,y,size=1}){
  return <g transform={`translate(${x} ${y}) scale(${size})`} fill="white" strokeLinejoin="round">
    <g className="cloudDrift"><path d="M0 28Q-3 12 13 13C14-5 35-11 46 5Q63-4 70 14Q85 12 86 28Z"/>
    <path d="M12 22H65M70 22H75" stroke="#bfe5fb" strokeWidth="4" strokeLinecap="round"/></g>
  </g>;
}

function Smile({x,y,size=1}){
  return <g transform={`translate(${x} ${y}) scale(${size})`} stroke="#123f62" strokeLinecap="round" fill="none">
    <path className="inkBlink" d="M-13-6v6M13-6v6" strokeWidth="6.5"/>
    <path d="M-11 7Q0 20 11 7" strokeWidth="3.5"/>
    <path d="M-24 2l-3 4m9-3-2 3M21 2l-3 4m10-4-3 4" stroke="#53abe2" strokeWidth="2.6"/>
  </g>;
}

export function PassArt(){
  return <svg viewBox="0 0 162 130" aria-hidden="true" strokeLinejoin="round" strokeLinecap="round" color="#14496e">
    <Cloud x={-18} y={91} size={1.5}/><Cloud x={105} y={26} size={.85}/>
    <Glint x={139} y={17} size={.6}/><Glint x={26} y={84} size={.7}/>
    <g transform="translate(97 78) rotate(9)" stroke="#14496e">
      <path d="M-9-34Q0-52 10-32L17-18 37-16Q55-13 41 1L29 13 32 32Q34 47 20 41L0 32-19 42Q-35 48-32 29L-28 12-42-2Q-54-16-36-17L-17-19Z" stroke="white" strokeWidth="10" fill="white"/>
      <path d="M-9-34Q0-52 10-32L17-18 37-16Q55-13 41 1L29 13 32 32Q34 47 20 41L0 32-19 42Q-35 48-32 29L-28 12-42-2Q-54-16-36-17L-17-19Z" strokeWidth="3.5" fill="#ffe194"/>
      <Smile x={0} y={6} size={.87}/>
      <g className="capToss"><g transform="rotate(-25)" strokeWidth="3">
        <path d="M-21-42v17q18-6 42 1v-18" fill="#307eb0"/>
        <path d="M-34-43 0-55 34-43 0-33Z" fill="#133f62"/>
        <path d="M0-44 29-37V-24" fill="none" stroke="#64b9ea"/>
        <path d="M27-25l-2 10h8l-2-10Z" fill="#ffac71"/>
      </g>
    </g></g>
  </svg>;
}

function Palm({x,y,size}){
  return <g transform={`translate(${x} ${y}) scale(${size})`} stroke="#133f62" strokeLinejoin="round" strokeWidth="3">
    <path d="M-22 106Q3 40-4 2H3Q11 65-5 106Z" fill="#f9fdff"/>
    <path d="M-3 24H6M-3 37H5M-5 51H5M-7 65H1M-10 78H0" fill="none"/>
    <path d="M0 0Q-32-50-61-3Q-32-16 0 0Q-44-5-41 40Q-22 13 0 0Q-23 26-7 51Q11 21 0 0Q38 6 49 28Q48-12 0 0Q28-26 59-16Q33-51 0 0Q11-28-8-50Q-21-29 0 0" fill="#75d7ba"/>
  </g>;
}

// Keep the central campus and sun in the crop on narrow covers.
export function CampusCover(){
  return <svg className="passCoverImage campusScene" aria-hidden="true" viewBox="0 0 1280 280" preserveAspectRatio="xMidYMid slice" fill="none">
    <g color="var(--k-hero-ink)">
      <Cloud x={112} y={67} size={1.3}/><Cloud x={404} y={83} size={.92}/><Cloud x={886} y={60}/><Cloud x={1120} y={106} size={1.4}/>
      <Glint x={331} y={47}/><Glint x={549} y={86} size={.69}/><Glint x={839} y={41} size={.6}/><Glint x={1048} y={87}/>
      <path className="campusTrail" d="M128 185C267-64 429 242 541 77S789 100 891 143Q1016 197 1067 48" stroke="currentColor" strokeWidth="2.4" strokeDasharray="8 9" opacity=".5"/>
      <g transform="translate(414 4) scale(1.22)"><Plane campus/></g>
      <g transform="translate(780 102) rotate(12)" stroke="#153f61" strokeWidth="4" strokeLinecap="round">
        <path className="sunRays" d="M0-56v-10M29-49l5-9M50-28l8-4M55 0h11M-55 0h-11M-50-28l-8-4M-30-48l-5-9" />
        <circle r="47" fill="white" stroke="white" strokeWidth="13"/>
        <circle r="46" fill="#ffb16f"/>
        <circle r="39" fill="#ffdf80" stroke="none"/>
        <Smile x={0} y={-2}/>
      </g>
    </g>
    <g stroke="#1a537a" strokeLinejoin="round" strokeWidth="3">
      <path d="M-200 172 30 106 198 190 350 132 401 151 503 111 648 207 785 171 891 113 984 167 1112 92 1340 207V320H-200Z" fill="#86c5ea"/>
      <path d="m335 194 168-83-55 74 30-9-69 58M734 211l157-98-40 67 26-5-51 39M920 229l192-137-86 128" stroke="none" fill="#e4f4fe"/>
      <path d="M-200 209Q12 104 258 214T583 199Q760 220 949 184T1480 203V360H-200Z" fill="#438aba"/>
      <path d="M-200 234Q60 154 371 241T863 222T1480 204V320H-200Z" fill="#a9dcfa"/>
      <path d="M-190 266Q85 188 370 267T1032 253T1420 280V360H-190Z" fill="#69afd9"/>
    </g>
    <g stroke="#133f62" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round">
      <path d="M640 122V60" fill="none"/>
      <path className="campusFlag" d="M641 62Q669 49 692 64V89Q671 74 641 87Z" fill="#ff975b"/>
      <path d="M470 187H810V268H470Z" fill="white"/>
      <path d="M457 175H823V188H457Z" fill="#64b1e2"/>
      {[484,519,554,707,742,777].map(x=><path key={x} transform={'translate('+x+' 0)'} d="M0 266V217a10 10 0 0 1 20 0v49Z" fill="#83c8f3"/>)}
      <path d="M592 269V155a48 48 0 0 1 96 0V269Z" fill="#dff3fe"/>
      <path d="M606 172v-16a34 34 0 0 1 68 0v16Z" fill="white"/>
      <path d="M614 270v-54a26 26 0 0 1 52 0v54M640 193v71" fill="#479bce"/>
      <path d="M575 267h130v13H575Z" fill="white"/>
      <circle cx="640" cy="149" r="15" fill="#c0e3f7"/><path d="M640 149l8 4"/><path className="campusMinutes" d="M640 140v9"/>
      <path d="M-100 276Q274 195 568 280M711 280Q954 210 1480 247V310H-100" fill="#22668b"/>
    </g>
    <Palm x={423} y={158} size={1.1}/><Palm x={863} y={154} size={1.15}/>
    <Palm x={1004} y={115} size={1.35}/><Palm x={248} y={136} size={1.2}/>
  </svg>;
}

function Wheel({x}){
  return <g transform={'translate('+x+' 193)'}>
    <circle r="29" fill="#123f62"/>
    <circle r="19" fill="white" stroke="#76bfe8" strokeWidth="5"/>
    <circle r="7" fill="#529bcb" strokeWidth="3"/>
    <g className="hubSpokes" stroke="#529bcb" strokeWidth="3">
      <path d="M0-10v-3M0 10v3M-10 0h-3M10 0h3"/>
    </g>
  </g>;
}

function Van(){
  return <g stroke="#123f62" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
    <path d="M21 181V72Q19 48 42 48H73V28Q72 13 94 13H194Q210 13 210 40L260 51Q278 53 288 80L309 140Q322 150 320 195H291Q260 251 228 196H115Q84 250 51 196L18 194Z" fill="white" stroke="white" strokeWidth="24"/>
    <rect x="73" y="14" width="123" height="37" rx="13" fill="#62b5eb"/>
    <path d="M106 14V48M164 14V48M119 13V5H149V13" fill="none"/>
    <path d="M60 32V55M221 32V55M54 39H229" fill="none"/>
    <path d="M22 184V76Q22 50 47 50H252Q274 50 285 77L304 128Q317 133 317 154V184Z" fill="#f6fcff"/>
    <path d="M22 123H246L278 153 306 129Q317 130 317 154V185H22Z" fill="#63b6e9"/>
    <path d="M22 130H237M20 139H229" strokeWidth="3" stroke="white"/>
    <path d="M227 68H249Q263 68 269 85L282 113H232Z" fill="#26638d"/>
    {[41,103].map(x=><g key={x} transform={'translate('+x+' 69)'}><rect width="52" height="42" rx="8" fill="#9bd8fa"/><path d="M7 27 23 8M19 30 36 10" stroke="white" strokeWidth="4"/></g>)}
    <path d="M176 111V78Q176 69 184 69H209L216 111Z" fill="#99d9ff"/>
    <path d="M163 55V181M225 57 238 174M177 128H191M42 155H61M42 164H53" fill="none" strokeWidth="3"/>
    <rect x="12" y="179" width="310" height="17" rx="8" fill="#e7f8ff"/>
    <circle cx="249" cy="157" r="10" fill="white"/><circle cx="304" cy="151" r="8" fill="white"/>
    <path d="M217 101H226V119H217Q210 119 210 111T217 101" fill="#fff" strokeWidth="4"/>
    <Smile x={117} y={158} size={.76}/>
    <Wheel x={82}/><Wheel x={252}/>
  </g>;
}

export function RoadTrip({stop}){
  const positions=[[92,124],[316,62],[535,127]];
  const [x,y]=positions[stop%positions.length];
  return <svg className="kRoad" viewBox="0 0 640 380" aria-hidden="true" fill="none">
    <g color="var(--k-hero-ink)">
      <path className="roadTrail" d="M18 244C30 146 132 133 206 79S376 113 456 111S600 105 614 238" stroke="currentColor" strokeWidth="3" strokeDasharray="9 11" strokeLinecap="round"/>
      <Cloud x={35} y={174} size={1.25}/><Cloud x={454} y={180} size={1.6}/>
      <Glint x={144} y={38}/><Glint x={415} y={55} size={.72}/><Glint x={494} y={221}/><Glint x={87} y={308} size={.81}/>
      {positions.map(([cx,cy])=><circle key={cx} cx={cx} cy={cy} r="8" fill="white" stroke="currentColor" strokeWidth="4"/>)}
    </g>
    <g transform={`translate(${x} ${y})`}>
      <g className="kStop" key={stop} strokeLinejoin="round">
        <path d="M0 2Q-31-25-30-42a30 30 0 0 1 60 0Q31-25 0 2Z" fill="#367fb2" stroke="white" strokeWidth="14"/>
        <path d="M0 2Q-31-25-30-42a30 30 0 0 1 60 0Q31-25 0 2Z" stroke="#133f62" strokeWidth="5"/>
        <circle cy="-42" r="12" fill="white" stroke="#133f62" strokeWidth="4"/>
      </g>
    </g>
    <ellipse cx="327" cy="346" rx="179" ry="13" fill="#22668b" opacity=".25"/>
    <path d="M46 248H136M71 265H121M102 281H152M514 308q51-19 36-44t-16 5 84 15" stroke="currentColor" strokeWidth="4" strokeLinecap="round"/>
    <g transform="translate(135 104) rotate(-6 169 120) scale(1.1)"><g className="kVan"><Van/></g></g>
  </svg>;
}
