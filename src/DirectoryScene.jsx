import React from 'react';

const ink='#143f60', paper='#fffcf1', blue='#82cbf2', mint='#89dbc5', peach='#ffab7a', gold='#ffda6c';

function Glint({x,y,size=1,color=gold}){
  return <g transform={`translate(${x} ${y}) scale(${size})`}>
    <path d="M0-13 Q1-2 11 0 Q1 2 0 13 Q-1 2-11 0 Q-1-2 0-13Z" fill={color} strokeWidth="2"/>
  </g>;
}

function Daisy({x,y,size=1}){
  return <g transform={`translate(${x} ${y}) scale(${size})`}>
    <path d="M-6-8C-9-21 10-19 7-8C19-14 23 4 11 4C22 15 3 22 0 11C-5 23-21 12-11 4C-24 1-17-14-6-8Z" fill={paper}/>
    <circle r="6" fill={gold}/>
  </g>;
}

function Smirk(){
  return <g>
    <path className="inkBlink" d="M-10-2v3M10-2v3" strokeWidth="4"/>
    <path d="M-5 5q5 8 10 0" strokeWidth="2.6"/>
    <path d="M-18 4h3m30 0h3" stroke="#f28b6e" strokeWidth="3.3"/>
  </g>;
}

function PopUp(){
  return <>
    <Glint x={32} y={73}/><Glint x={134} y={28} size={.65} color={paper}/>
    <Glint x={393} y={34} size={1.1}/><Glint x={411} y={56} size={.66} color={paper}/>
    <path d="M67 37l-8-6m3 17-12 1m353 42 14-6m-9 17 15 2" strokeWidth="3"/>
    <g className="marketBloom">
      <path d="M101 91Q104 63 92 45M104 85q6-18 19-21"/>
      <path d="M99 79Q75 80 69 59Q97 61 99 79ZM108 85Q117 61 140 74Q130 89 108 85Z" fill={mint}/>
      <Daisy x={93} y={39} size={1.13}/><Daisy x={126} y={58} size={.71}/>
    </g>
    <path d="M75 87h51l-6 24H81Z" fill={peach}/>
    <rect x="71" y="82" width="59" height="9" rx="4" fill={paper}/>
    <path d="M87 96l2 9m9-9v9" stroke={paper}/>
    <path d="M164 39h131v62H164Z" fill="#c2e6f6"/>
    <path d="M164 42h131v16H164Z" fill={ink} opacity=".18" stroke="none"/>
    <path d="M158 37h8v65h-8Zm134 0h8v65h-8Z" fill={gold}/>
    <path d="M200 89V67q0-8 6-11l1-15 14 11q11-3 22 0l14-11 1 15q6 4 6 11v22Z" fill={paper}/>
    <path d="M216 54l-6-5v8m38-3 6-5v8" fill={peach} stroke="none"/>
    <g transform="translate(232 61)">
      <Smirk/>
      <path d="M-22 1l-13-4m14 10-14 3M23 1l12-4M22 7l14 3" strokeWidth="2"/>
    </g>
    <path d="M143 77H315L307 109H151Z" fill={blue}/>
    <path d="M154 90H304M160 101h35m69 0h32" stroke={paper} strokeWidth="3"/>
    <rect x="140" y="77" width="178" height="10" rx="5" fill={peach}/>
    <path d="M212 79c-3-12 16-12 14 0l-1 4q-5 6-12 0Zm27 0c-3-12 16-12 14 0l-1 4q-5 6-12 0Z" fill={paper}/>
    <Daisy x={232} y={101} size={.8}/>
    <g transform="rotate(-7 184 74)">
      <path d="M172 76V58h22v18Z" fill={mint}/><path d="M178 57q-7-11 4-12 8 4 5 12" fill={paper}/>
      <path d="M169 57h27v5h-27Z" fill={gold}/>
    </g>
    <path d="M141 35 165 12H293L319 35Z" fill={paper}/>
    {Array.from({length:7},(_,i)=>{
      const x=141+i*25.4, top=165+i*18.3;
      return <g key={i}>
        {i%2===0 && <path d={`M${x} 35L${top} 12h18.3L${x+25.4} 35Z`} fill={peach} strokeWidth="1.8"/>}
        <path d={`M${x} 35h25.4v2c0 16-25.4 16-25.4 0Z`} fill={i%2===0?peach:paper}/>
      </g>;
    })}
    <path d="M166 12H293" strokeWidth="3"/>
    <g transform="rotate(-6 139 110)">
      <path d="M113 85h44v26h-44Z" fill={gold}/>
      <rect x="110" y="80" width="50" height="9" rx="2" fill={mint}/>
      <path d="M131 80h9v31h-9ZM135 80c-21 0-20-17-10-12 5 2 9 7 10 12 5-20 25-14 14-4q-5 4-14 4Z" fill={paper}/>
    </g>
    <g className="marketTote">
      <g transform="rotate(6 345 111)">
        <path d="M311 56 328 47h49l11 55-13 8h-66Z" fill="#4ab9b1"/>
        <path d="M312 56h59l5 54h-73Z" fill={mint}/>
        <path d="M312 56l15-9h50l-6 9Z" fill="#236184"/>
        <path d="M328 61c-5-43 38-46 31 0" strokeWidth="8"/>
        <path d="M328 61c-5-43 38-46 31 0" strokeWidth="3" stroke={paper}/>
        <g transform="translate(341 79) scale(1.3)">
          <Smirk/><path d="m-10-2-3-3m23 3 3-3" strokeWidth="2.2"/>
        </g>
        <path d="M311 101h47" stroke={paper} strokeWidth="2.3"/>
      </g>
    </g>
  </>;
}

function Studio(){
  return <>
    <Glint x={31} y={69} size={.78} color={paper}/><Glint x={386} y={27}/>
    <Glint x={413} y={67} size={.8} color={paper}/>
    <path d="M47 103h366q5 0 5 5t-5 5H47q-5 0-5-5t5-5Z" fill={peach}/>
    <path d="M122 27l-10-7m24 4-1-10m256 69 11-3m-8 14 15 2"/>
    <g transform="rotate(-5 112 100)">
      <rect x="73" y="45" width="16" height="12" rx="3" fill={peach}/>
      <rect x="62" y="52" width="98" height="50" rx="8" fill={blue}/>
      <path d="M62 70V60q0-8 8-8h26l6-13h30l6 13h14q8 0 8 8v10Z" fill={paper}/>
      <rect x="108" y="44" width="18" height="6" rx="2" fill={ink}/>
      <rect x="70" y="58" width="16" height="7" rx="2" fill={gold}/>
      <path d="M72 80v13h11" stroke={paper}/>
      <circle cx="116" cy="78" r="25" fill={paper}/>
      <circle cx="116" cy="78" r="19" fill={ink}/>
      <path d="M103 79q1-9 10-12" stroke={blue} strokeWidth="3"/>
      <Glint x={122} y={82} size={.7} color={paper}/>
    </g>
    <g className="studioFlash"><Glint x={79} y={29} size={1.13}/></g>
    <path d="M169 24h111l19 79H155Z" fill={mint}/>
    <path d="M175 21h95q7 0 6 7l-10 75H150l12-73q1-9 13-9Z" fill={paper}/>
    <path d="M179 38h82l-8 53h-83Z" fill="#c1e6fa"/>
    <circle cx="201" cy="56" r="11" fill={gold} strokeWidth="2"/>
    <path d="M174 72q19-14 40 1 15 12 41-2l-2 20h-83Z" fill={mint}/>
    <path d="M193 91q23-37 46-19l16 10-2 9Z" fill={blue}/>
    <path d="M185 82h10m23 3h21" stroke={paper}/>
    {[181,202,223,244,265].map(x=><path key={x} d={`M${x} 28q-8-15 2-15 5 0 5 7`} strokeWidth="3.4"/>)}
    <path d="M369 68l1-25q0-6 4-6 5 0 4 6l-2 25M352 77 335 31l11-6 17 47" fill={gold}/>
    <path d="M335 31q-18-17-5-23 4 6 10 7 7 2 6 10Z" fill={peach}/>
    <path d="M339 41l10-6m22 12h6" strokeWidth="3"/>
    <path d="M346 69 355 25l8 3-5 38" fill={blue}/>
    <path d="M324 63h60l-8 40h-44Z" fill={mint}/>
    <rect x="322" y="59" width="64" height="9" rx="4" fill={paper}/>
    <Daisy x={354} y={85} size={.78}/>
    <g className="studioPencil">
      <g transform="rotate(35 278 60)">
        <rect x="258" y="5" width="39" height="82" rx="8" fill={gold}/>
        <path d="M259 81l18 31 19-31q-10-8-18 0-10-8-19 0Z" fill={paper}/>
        <path d="M271 101h13l-7 11Z" fill={ink}/>
        <path d="M258 20v-7q0-8 8-8h23q8 0 8 8v7Z" fill={peach}/>
        <path d="M256 20h43v10h-43Z" fill={mint}/>
        <path d="M264 37v13m27 19v-8" stroke={paper} strokeWidth="3.3"/>
        <g transform="translate(278 56) scale(.88)"><Smirk/></g>
      </g>
    </g>
    <path d="M247 102q-15-6-23-3t-21 0" strokeWidth="2.5"/>
  </>;
}

export default function DirectoryScene({services}){
  return <svg className="directoryScenery kLoop" viewBox="0 0 460 128" fill="none" aria-hidden="true"
    focusable="false" stroke={ink} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M35 114H425m-368 6h48m257 0h22" strokeWidth="2.5"/>
    {services?<Studio/>:<PopUp/>}
  </svg>;
}
