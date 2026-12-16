import React from 'react';

// Inline shapes keep navigation consistent across mobile emoji fonts.
const paths = {
  upRight: 'M5 19 19 5M6 5h13v13',
  right: 'M3 12h18m-8-8 8 8-8 8',
  left: 'M21 12H3m8-8-8 8 8 8',
  down: 'M12 3v18m-8-8 8 8 8-8',
  up: 'M12 21V3m-8 8 8-8 8 8',
  expand: 'M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6',
  close: 'M5 5 19 19M19 5 5 19',
  copy: 'M8 8h12v13H8zM15 5V3H4v13h1',
  plus: 'M12 4v16M4 12h16',
  settings: 'M3 7h4m6 0h8M3 17h8m6 0h4M13 7a3 3 0 1 1-6 0 3 3 0 1 1 6 0M17 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  check: 'm4 12 5 5L20 6',
  pause: 'M8 5v14M16 5v14',
  play: 'M6 4v16l13-8Z',
  asterisk: 'M12 2v20M2 12h20M5 5l14 14M5 19 19 5',
  spark: 'M12 1C13 8 16 11 23 12 16 13 13 16 12 23 11 16 8 13 1 12 8 11 11 8 12 1Z',
  heart: 'M12 21C9 18 2 13 2 8a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 5-7 10-10 13Z',
};

export default function Icon({name='upRight'}) {
  const solid=['heart','spark','play'].includes(name);
  return <svg className="clipIcon" aria-hidden="true" focusable="false" viewBox="0 0 24 24"
    width="1em" height="1em" fill={solid?'currentColor':'none'} stroke={solid?'none':'currentColor'}
    strokeWidth={name==='pause'?3:2} strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]}/>
  </svg>;
}
