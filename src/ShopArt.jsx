import React from 'react';

// Stretch only the canopy, so the shop's own artwork keeps its proportions.
export function Awning(){
  return <svg className="kAwning" aria-hidden="true" viewBox="0 0 450 64" preserveAspectRatio="none"
    stroke="#15476a" strokeWidth="2.5" strokeLinejoin="round">
    {Array.from({length:9},(_,i)=>{
      const x=i*50,top=18+i*46;
      return <g key={i}>
        <path d={`M${x} 34L${top} 3h46L${x+50} 34Z`} fill={i%2?'#fcfeff':'#75c1ed'}/>
        <g className="canopyEdge" style={{animationDelay:(i*.13-3)+'s'}}>
          <path d={`M${x} 34h50v5a25 19 0 0 1-50 0Z`} fill={i%2?'#e7f6ff':'#3481b5'}/>
          <path d={`M${x+8} 40q2 8 12 10`} fill="none" stroke="#fff" strokeOpacity=".7" strokeWidth="3.3" strokeLinecap="round"/>
        </g>
      </g>;
    })}
  </svg>;
}

export function Receipt(){
  return <svg className="kReceipt" viewBox="0 0 150 136" fill="none" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round">
    <g transform="rotate(11 75 68)" stroke="#123f61" strokeWidth="4">
      <path d="M26 17h89q14 0 14 14v16h-22v73l-13-9-12 10-12-10-12 10-12-10-12 10-11-10V17Z" fill="white" stroke="white" strokeWidth="16"/>
      <path d="M86 17h29q14 0 14 14v15h-23" fill="#5baadd"/>
      <path d="M23 17h92q-10 1-10 15v89l-12-10-12 10-12-10-12 10-12-10-12 10-10-10Z" fill="#f8fdff"/>
      <path d="M37 32h42M37 43h25m9 0h17" stroke="#7ebee4" strokeWidth="5"/>
      <path className="inkBlink" d="M46 61v5m28-5v5" strokeWidth="7"/>
      <path d="M48 75q13 16 25 0"/>
      <path d="M35 69l-3 4m9-4-3 4m45-4-2 4m9-4-3 4" stroke="#6bb9e4" strokeWidth="3"/>
      <path d="M35 97h53" stroke="#4087b5" strokeDasharray="4 7" strokeWidth="3"/>
      <circle cx="109" cy="89" r="23" stroke="white" strokeWidth="11"/>
      <circle cx="109" cy="89" r="23" fill="#22668b"/>
      <path className="receiptTick" pathLength="1" d="M98 89l8 8 14-17" stroke="white" strokeWidth="5.5"/>
    </g>
    <path d="M15 16Q16 27 26 28Q16 29 15 40Q14 29 4 28Q14 27 15 16M133 2q1 10 9 11-8 1-9 11-1-10-9-11 8-1 9-11" fill="currentColor"/>
  </svg>;
}
