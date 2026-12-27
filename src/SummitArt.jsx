import React from 'react';

export default function SummitArt(){
  return <svg className="kLoop summitArt" viewBox="0 0 360 154" aria-hidden="true" fill="none"
    stroke="#14486e" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M28 116Q15 73 67 53Q108 4 175 27Q246-4 306 45Q352 77 327 119Z" fill="#d6f1ff" stroke="none"/>
    <circle cx="231" cy="65" r="26" fill="white" stroke="#9ddaf7"/>
    <g className="summitCloud" fill="white" stroke="none">
      <path d="M70 33q0-8 10-9q13-27 31-5q10-4 17 5q10-1 10 9Z"/>
      <path d="M237 62q1-9 13-9q11-19 25-3q13-3 17 12Z"/>
    </g>
    <path d="M154 21q6-1 9 5q2-6 9-6m7-6q5-1 7 3q2-5 7-5" strokeWidth="2.6"/>
    <path d="M44 119 110 65l19 15 20-10 17 12 29-22 13 12 27-9 62 61Z" fill="#9dd7f7" stroke="#549aca"/>
    <path d="M43 91V60M312 18v71M39 59l10-1m258-40 10-2" strokeWidth="6"/>
    <path d="M44 59 312 17" stroke="white" strokeWidth="7"/>
    <path d="M44 59 312 17"/>
    <path d="M16 121 74 61l19 12 10 19 46 15 32-20 21 14 58-37 10 6 12-21 62 72Z"
      fill="#75c1ec" stroke="white" strokeWidth="11"/>
    <path d="M16 121 74 61l19 12 10 19 46 15 32-20 21 14 58-37 10 6 12-21 62 72Z" fill="#75c1ec"/>
    <path d="M74 63 54 104l20-13 17 15 22 12-21-24-2-17ZM282 52l-24 55 24-17 29 15Z" fill="#3185ba" stroke="none"/>
    <path d="M29 119l27-15m36-26 11 24m151-24-25 26m60-24 3 7m-5 17 11-2" stroke="white"/>
    <path d="M12 123h336M47 133h70m9 0h11m64 0h120m-243 10h19m108 0h31" stroke="white" strokeWidth="8"/>
    <path d="M12 123h336M47 133h70m9 0h11m64 0h120m-243 10h19m108 0h31"/>
    <g transform="translate(176 38)">
      <g className="summitCar">
        <g transform="rotate(-8.9)">
          <path d="M-9-5H9" strokeWidth="5"/>
          {[-9,9].map(x=><g key={x} transform={'translate('+x+' -5)'}>
            <circle r="5" fill="#fff"/>
            <path className="summitSpokes" d="M-2 0h4M0-2v4" strokeWidth="1.7"/>
          </g>)}
        </g>
        <g className="summitCabin">
          <path d="M0-4V5Q0 16 11 16V23M-11 22v-4h22" strokeWidth="4"/>
          <path d="M-32 26Q-32 20-24 20H24Q32 20 32 26L37 56Q37 73 23 73H-23Q-37 73-37 56Z"
            fill="white" stroke="white" strokeWidth="11"/>
          <path d="M-32 26Q-32 20-24 20H24Q32 20 32 26L37 56Q37 73 23 73H-23Q-37 73-37 56Z" fill="#67b9eb"/>
          <path d="M-26 29H26L29 49H-29Z" fill="#e4f8ff"/>
          <path d="M-19 43l7-9m20 9 7-9m0 9 5-6" stroke="#93d6ff" strokeWidth="4"/>
          <path d="M0 30v18M-34 55h13m42 0h13" strokeWidth="4"/>
          <path d="M-12 56v3m24-3v3" strokeWidth="5"/>
          <path d="M-6 62q6 7 12 0"/>
          <path d="M-20 60l-2 3m41-3 2 3" stroke="white"/>
        </g>
      </g>
    </g>
  </svg>;
}
