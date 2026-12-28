import React from 'react';

// Both scenes share the same cool light source and folded paper finishes.
function Materials(){
  return <defs>
    <linearGradient id="directoryBlue" x2=".8" y2="1">
      <stop stopColor="#9bdcff"/><stop offset=".38" stopColor="#387bff"/><stop offset="1" stopColor="#125381"/>
    </linearGradient>
    <linearGradient id="directoryFold" x2=".25" y2="1">
      <stop stopColor="#1a55db"/><stop offset="1" stopColor="#0a2566"/>
    </linearGradient>
    <linearGradient id="directoryPaper" x2=".6" y2="1">
      <stop stopColor="#fff"/><stop offset=".45" stopColor="#f8fcff"/><stop offset="1" stopColor="#abcaff"/>
    </linearGradient>
    <linearGradient id="directoryEdge" x2="1" y2=".15">
      <stop stopColor="#658bd6"/><stop offset=".9" stopColor="#b2d8ff"/><stop offset="1" stopColor="#e7f3ff"/>
    </linearGradient>
    <radialGradient id="directoryShade">
      <stop stopColor="#0e47b1" stopOpacity=".36"/><stop offset="1" stopColor="#1b5ed8" stopOpacity="0"/>
    </radialGradient>
  </defs>;
}

function Parcel(){
  return <>
    <ellipse cx="132" cy="124" rx="122" ry="23" fill="url(#directoryShade)"/>
    <g className="marketTote">
      <path d="M147 42C147 0 194-7 194 37" stroke="url(#directoryEdge)" strokeWidth="6"/>
      <path d="M98 42 197 31 226 39 125 51Z" fill="#163e91" stroke="#91baff" strokeWidth="2"/>
      <path d="M98 42 125 51 121 142 89 127Z" fill="url(#directoryFold)"/>
      <path d="M89 127 111 113 121 142Z" fill="#427cf0"/>
      <path d="M111 48V113L89 127" stroke="#9aceff" opacity=".6"/>
      <path d="M125 51 226 39 235 124 121 142Z" fill="url(#directoryBlue)"/>
      <path d="M121 141 125 51 226 39" stroke="#baddff" strokeWidth="1.8"/>
      <image href="/images/konnekt-light.png" width="52" height="52" transform="matrix(1 -.13 .03 1 139 74)"/>
      <path d="M218 52l5 45m1 7v.3" stroke="white" strokeWidth="3"/>
      <path d="M149 61C145 2 198-4 201 54" stroke="#1549c4" strokeWidth="9" opacity=".55"/>
      <path d="M148 59C144 0 197-6 200 52" stroke="url(#directoryPaper)" strokeWidth="7"/>
      <path d="M147 56C146 13 174 7 185 17" stroke="white" strokeWidth="1.5"/>
      <g transform="rotate(-16 201 53)">
        <path d="M201 53Q197 62 192 69" stroke="#fff" strokeWidth="2"/>
        <path d="M179 80 191 66 203 80V106H179Z" fill="#0c3589" opacity=".45"/>
        <path d="M178 77 190 63 202 77V103H178Z" fill="url(#directoryPaper)" stroke="white"/>
        <circle cx="190" cy="73" r="2.7" fill="#2255bd"/>
        <path d="M183 94H197M183 98H192" stroke="#437dde" strokeWidth="1.5"/>
      </g>
    </g>
    <g>
      <path d="M24 84 72 68 121 78 124 127 69 145 21 132Z" fill="url(#directoryPaper)"/>
      <path d="M68 97 121 78 124 127 69 145Z" fill="url(#directoryEdge)"/>
      <path d="M20 84 68 97 123 79 77 67Z" fill="#fff"/>
      <path d="M20 84 68 97 123 79V93L68 111 19 98Z" fill="url(#directoryPaper)"/>
      <path d="M68 97 123 79V93L68 111Z" fill="#a3c7ff"/>
      <path d="M23 99 68 111 122 94" stroke="#315da3" strokeWidth="2.5" opacity=".2"/>
      <path d="M38 89 93 71 106 74 51 93 50 140 36 136Z" fill="url(#directoryBlue)"/>
      <path d="M42 77 56 73 104 85 90 90Z" fill="#4385ff"/>
      <path d="M90 90 104 85 106 133 91 138Z" fill="url(#directoryFold)"/>
      <path d="M71 80C23 73 50 35 71 80 101 34 120 71 71 80Z" stroke="url(#directoryBlue)" strokeWidth="6"/>
    </g>
  </>;
}

function Studio(){
  return <>
    <ellipse cx="119" cy="129" rx="111" ry="21" fill="url(#directoryShade)"/>
    <g transform="translate(33 29) matrix(1 .24 -.19 .7 0 0)">
      {[15,7,0].map(y=><rect key={y} y={y} width="150" height="103" rx="9"
        fill={y?'url(#directoryEdge)':'url(#directoryBlue)'} stroke="#d0e7ff" strokeWidth="1.3"/>)}
    </g>
    <g transform="translate(50 11) rotate(7)">
      <rect y="4" width="141" height="99" rx="8" fill="#87abea"/>
      <rect width="141" height="99" rx="8" fill="url(#directoryPaper)" stroke="#fff" strokeWidth="2"/>
      <rect x="11" y="13" width="119" height="74" rx="4" fill="#e2eeff"/>
      <path d="M18 75C28 77 39 74 63 47S97 21 114 34L123 75Z" fill="url(#directoryBlue)"/>
      <path d="M18 75C28 77 39 74 63 47S97 21 114 34" stroke="#1a56df" strokeWidth="2.6"/>
      <path d="M106 40q6 4 7 14m1 6v.25" stroke="white" strokeWidth="3"/>
      <path d="M39 74 87 20" stroke="#184caa" strokeWidth="1.3"/>
      <circle cx="39" cy="74" r="3.5" fill="white"/>
      <circle cx="87" cy="20" r="3.5" fill="#2661d6"/>
      <rect x="58.5" y="42.5" width="9" height="9" fill="white" stroke="#1557db" strokeWidth="2"/>
    </g>
    <g className="studioPencil">
      <g transform="translate(112 62) rotate(63)">
        <path d="M-13-105Q-13-116 0-116T13-105V-19L0 6-13-19Z" fill="url(#directoryBlue)"/>
        <path d="M3-116Q13-115 13-105V-19H4Z" fill="url(#directoryFold)"/>
        <path d="M-13-19H13L0 6Z" fill="url(#directoryPaper)"/>
        <path d="M-5-3H5L0 6Z" fill="#10254a"/>
        <path d="M-13-98H13V-90H-13Z" fill="url(#directoryEdge)"/>
        <path d="M-8-84V-42m0 8v.3" stroke="white" strokeWidth="2.8"/>
      </g>
    </g>
  </>;
}

export default function DirectoryScene({services}){
  return <svg className="directoryScenery kLoop" viewBox="0 0 252 154" fill="none" aria-hidden="true"
    focusable="false" strokeLinecap="round" strokeLinejoin="round">
    <Materials/>
    {services?<Studio/>:<Parcel/>}
  </svg>;
}
