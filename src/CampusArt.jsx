import React from 'react';

// Decorative elements for the road trip.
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

// Keep the paper plane within the part of the skyline visible on a phone.
function PaperPlane(){
  return <g fill="none" strokeLinecap="round" strokeLinejoin="round">
    <path d="M-55 14C10 86 81 11 135 59S263 106 313 53C350 15 398 28 397 49C396 74 353 61 377 35C396 13 441 61 485 52"
      stroke="#22668b" strokeWidth="2.5" strokeDasharray="5 8" opacity=".78"/>
    <g transform="translate(485 16) rotate(-6 42 30)" stroke="#164196" strokeWidth="2.5">
      <path d="M3 25L81 4 51 61 33 40 20 51 22 33Z" fill="#fff"/>
      <path d="M22 33L81 4 30 36 20 51Z" fill="#8ab9ff"/>
      <path d="M20 51L30 36 36 42Z" fill="#164196"/>
      <path d="M30 36L81 4 51 61Z" fill="#2563eb"/>
      <path d="M52 51L61 34m3-6v-.1" stroke="#fff" strokeWidth="3.5"/>
    </g>
  </g>;
}

// The pass and the default cover use the same clock tower. A tighter crop
// keeps the arches legible on the small moving card.
function CampusPrint({badge=false}){
  const sky=React.useId();
  return <svg aria-hidden="true" className={badge ? undefined : 'passCoverImage campusScene'}
    viewBox={badge ? '455 -28 370 330' : '0 0 1280 280'} preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id={sky} x2="0" y2="1">
        <stop stopColor="#aacaff"/><stop offset=".68" stopColor="#f8faff"/>
      </linearGradient>
    </defs>
    <path d="M-160-60H1440V340H-160Z" fill={'url(#'+sky+')'}/>
    <circle cx="752" cy="87" r="44" fill="#fff" opacity=".92"/>
    <g fill="none" stroke="#fff" opacity=".7">
      {[59,78,100].map(r=><circle key={r} cx="752" cy="87" r={r}/>)}
    </g>
    <g className="cloudDrift" fill="none" stroke="#174bc4" strokeWidth="2" strokeLinecap="round">
      <path d="M353 96q13-1 20 7q6-11 20-12M390 77q9-3 17 4q4-8 14-10M510 100q9-3 16 4q5-8 14-10"/>
    </g>
    <path d="M-160 122L98 68 266 159 337 119 381 135 467 80 524 133 702 171 901 64 1021 138 1154 87 1440 154V340H-160Z" fill="#a7c7ff"/>
    <path d="M-160 186L98 68 19 171 80 153 37 237M287 181 467 80 405 156 448 143 359 202M713 170 901 64 857 129 874 120 815 194M1021 138 1154 87 1117 140 1170 127 1099 190" fill="#dceaff"/>
    <path d="M-160 160Q12 90 217 175T605 178Q811 218 989 141T1440 164V340H-160Z" fill="#789ff0"/>
    <path d="M-160 236Q122 133 347 195T742 216Q961 162 1105 187T1440 150V340H-160Z" fill="#477de2"/>
    <path d="M-160 212Q104 163 321 230T811 219Q1023 144 1440 240V340H-160Z" fill="#2154c1"/>
    <g fill="#fff">
      <path d="M432 172H848V248H432Z"/>
      <path d="M421 164H859V173H421Z" fill="#e2eeff"/>
      <path d="M432 173H848V181H432Z" fill="#aacaff"/>
      {[450,485,520,555,705,740,775,810].map(x=>
        <path key={x} transform={'translate('+x+' 0)'} d="M0 248V203a10 10 0 0 1 20 0v45Z" fill="#174bc4"/>
      )}
      <path d="M640 115V56" stroke="#10254a" strokeWidth="3"/>
      <path className="campusFlag" d="M641 56q14-7 29 0t26 0v23q-12 7-26 0t-29 0Z" fill="#2563eb"/>
      <path d="M584 248V153a56 56 0 0 1 112 0v95Z" fill="#c9ddff"/>
      <path d="M584 248V151a50 50 0 0 1 100 0v97Z"/>
      <path d="M608 248V205a32 32 0 0 1 64 0v43Z" fill="#174bc4"/>
      <path d="M614 248V211a26 26 0 0 1 52 0v37Z" fill="#10254a"/>
      <path d="M640 184V249M615 213H665" stroke="#709ff4" strokeWidth="2"/>
      <circle cx="640" cy="149" r="17" fill="#e2eeff" stroke="#2563eb" strokeWidth="3"/>
      <path d="M640 149l9 3" stroke="#10254a" strokeWidth="3"/>
      <path className="campusMinutes" d="M640 138v11" stroke="#10254a" strokeWidth="2"/>
      <path d="M410 246H870V254H410Z" fill="#e2eeff"/>
    </g>
    <path d="M-160 273Q72 216 289 239Q601 268 929 224T1440 259V340H-160Z" fill="#164196"/>
    <path d="M-160 237Q127 214 414 257T890 247Q1179 198 1440 257V340H-160Z" fill="#10254a"/>
    {!badge && <PaperPlane/>}
    <path d="M379 217q-46-14-75-13m-15-1h-.2M909 215q43-11 99-9m14 1h.2"
      fill="none" stroke="white" opacity=".88" strokeWidth="4" strokeLinecap="round"/>
    <path d="M-160 247Q124 225 413 267T889 257Q1179 208 1440 267" stroke="#477de2" fill="none"/>
  </svg>;
}

export function PassArt(){
  return <CampusPrint badge/>;
}

export function CampusCover(){
  return <CampusPrint/>;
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
