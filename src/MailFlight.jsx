import React from 'react';

// The same fold flies over the campus roof and delivers messages to the inbox.
export function Plane({campus=false}){
  return <g className={campus?'roofFlight':'mailFlight'} transform={campus?'translate(115 32) rotate(-16)':'translate(101 49) rotate(-26)'}
    stroke="#123f62" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
    <path d="M-26-11 27 0-21 15-14 3Z" fill="white" stroke="white" strokeWidth="7"/>
    <path d="M-26-11 27 0-21 15-14 3Z" fill="#e1f4ff"/>
    <path d="M-14 3 27 0-21 15Z" fill="#71bdea"/>
    <path d="M-14 3-12 13-6 7 27 0Z" fill="#22668b"/>
    <path d="M-12 13-6 7 27 0Z" fill="#fff"/>
  </g>;
}

export function MailFlight(){
  return <svg className="postScene kLoop" viewBox="0 0 310 129" fill="none" aria-hidden="true"
    strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.4" stroke="#14486e">
    <g fill="#c3e7fa" stroke="none">
      <path className="cloudDrift" d="M32 38a9 9 0 0 1 10-9c3-15 24-16 29-2a11 11 0 0 1 12 11Z"/>
      <path className="cloudDrift" d="M130 87q2-8 9-7 5-13 17-4 10-4 14 4 9-2 10 7Z"/>
    </g>
    <path d="M17 117h215m7 0h44m6 0h6" stroke="var(--brass)" strokeWidth="2"/>
    <path d="M31 116q-12-12-3-16 5-2 9 7-4-21 5-20t3 21q6-12 12-6t-6 14m196 0q-7-15 0-14t7 6q1-21 9-17 6 4-3 19 13-14 15-6t-11 12" fill="#88cbed" strokeWidth="1.9"/>
    <path className="airTrail" d="M19 68C67 94 104 30 135 35C169 40 140 70 132 44S159 11 211 66"
      stroke="var(--accent)" strokeDasharray="2 6" strokeWidth="2"/>
    <path d="M107 12q1 10 9 11-8 1-9 11-1-10-9-11 8-1 9-11M75 86q1 7 7 8-6 1-7 8-1-7-7-8 6-1 7-8" fill="var(--accent)" stroke="none"/>
    <path d="M218 82h12v34h-12Z" fill="#68afd8"/>
    <path d="M190 85V60a22 22 0 0 1 22-22h30q22 0 22 22v25Z" fill="white" stroke="white" strokeWidth="9"/>
    <path d="M190 85V60a22 22 0 0 1 22-22h30q22 0 22 22v25Z" fill="#71bdea"/>
    <path d="M190 85V60a22 22 0 0 1 44 0v25Z" fill="#fff"/>
    <path d="M201 56h22" strokeWidth="5.5"/>
    <g className="inkBlink"><path d="M204 66v2m16-2v2" strokeWidth="3.8"/></g>
    <path d="M208 72q4 6 9 0m17 8h29" strokeWidth="1.9"/>
    <g className="postFlag"><path d="M245 63V26h19l-3 6 3 6h-19" fill="#f8fcff"/></g>
    <circle cx="245" cy="63" r="4" fill="#fff"/>
    <Plane/>
  </svg>;
}
