import React from 'react';

export function CoffeeBreak(){
  return <svg className="coffeeBreak kLoop" aria-hidden="true" viewBox="0 0 153 94" fill="none"
    stroke="#14486e" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M7 86h122m7 0h8" stroke="var(--brass)" strokeWidth="2.5"/>
    <path d="M105 43h23a10 10 0 0 1 0 20h-22" strokeWidth="8"/>
    <path d="M105 43h23a10 10 0 0 1 0 20h-22" strokeWidth="3.5" stroke="#c5e5fa"/>
    <path d="M66 33h56v32q0 18-20 18H88q-22 0-22-18Z" fill="#75c3ef"/>
    <path d="M67 34h47v30q0 17-18 17H84q-17 0-17-16Z" fill="#fafdff" stroke="none"/>
    <ellipse cx="94" cy="34" rx="29" ry="6" fill="#d8f1ff"/>
    <ellipse cx="94" cy="35" rx="24" ry="3.4" fill="#22668b" stroke="none"/>
    <path d="M84 54v3m19-3v3" strokeWidth="5" className="inkBlink"/>
    <path d="M89 62q5 7 10 0"/>
    <path d="M78 60l-2 2m5-1-2 3m28-3-2 3m6-3-2 2" strokeWidth="2" stroke="#68b8e9"/>
    {[83,95,106].map((x,i)=><g key={x} transform={'translate('+x+' 26)'}>
      <path className="steam" d="M0 1c8-9-9-10-2-21" stroke="var(--accent)" strokeWidth="2.6" style={{animationDelay:(i*-.86)+'s'}}/>
    </g>)}
    <g strokeWidth="2.6">
      <path d="M67 82H20q-6 0-6-7t6-7h47q-4 7 0 14Z" fill="#9ad5f7"/>
      <path d="M24 67h45q7 0 7-7t-7-7H24q4 7 0 14Z" fill="white"/>
      <path d="M28 60h21m-22 15h30" stroke="#5ba6d6"/>
      <path d="M55 57h10v19l-5-3-5 3Z" fill="#3d8dbd"/>
    </g>
    <path className="lensShine" d="M44 19q1 13 12 14-11 1-12 14-1-13-12-14 11-1 12-14" fill="#85c8f3" strokeWidth="2"/>
  </svg>;
}

export function Keepsakes(){
  return <svg className="keepsakes kLoop" aria-hidden="true" viewBox="0 0 224 138" stroke="#133f62"
    strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" fill="none">
    <ellipse cx="112" cy="126" rx="81" ry="5" fill="var(--k-tint)" stroke="none"/>
    <path d="M49 55q0-7 7-7h34l11 9h68q7 0 7 7l-7 54H54Z" fill="#3889bc"/>
    <g className="printLeft">
      <g transform="rotate(-12 88 87)">
        <rect x="60" y="30" width="58" height="75" rx="5" fill="white"/>
        <path d="M66 37h46v44H66Z" fill="#ade1ff" strokeWidth="1.8"/>
        <circle cx="80" cy="48" r="6" fill="white" stroke="none"/>
        <path d="m66 66 19-11 10 8 17-11v29H66Z" fill="#529eca" strokeWidth="2"/>
      </g>
    </g>
    <g className="printRight">
      <g transform="rotate(11 141 84)">
        <rect x="103" y="26" width="55" height="72" rx="5" fill="#f6fcff"/>
        <path d="M111 38h17m-17 9h9m-9 10h31" stroke="#5ba8d3"/>
        <path d="M133 26V46l7-5 7 5V26Z" fill="#83ccf3"/>
      </g>
    </g>
    <path d="M45 80q-1-8 7-8H176q8 0 6 8l-10 37q-1 7-8 7H63q-7 0-8-7Z" fill="#86cbf5"/>
    <path d="M57 81h42m7 0h6" stroke="white" strokeWidth="3"/>
    <g className="inkBlink"><path d="M99 94v4m27-4v4" strokeWidth="5.5"/></g>
    <path d="M106 104q6 9 13 0"/>
    <path d="m89 98-3 4m9-4-3 4m42-4-3 4m9-4-3 4" stroke="#3180b4"/>
    <path className="lensShine" d="M27 64Q28 78 39 79 28 80 27 94 26 80 15 79 26 78 27 64" fill="white"/>
    <path className="skyGlint" d="M184 17q1 16 15 17-14 2-15 18-2-16-16-18 14-1 16-17" fill="#80c4ee"/>
  </svg>;
}
