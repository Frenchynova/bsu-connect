import React from 'react';

// Inline shapes keep navigation consistent across mobile emoji fonts.
const paths = {
  dashboard:'M3 3h7v9H3zM14 3h7v5h-7zM3 16h7v5H3zM14 12h7v9h-7z',
  flag:'M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0',
  bell:'M5 10a7 7 0 0 1 14 0v3l2.2 3.4q.6 1.1-.9 1.1H3.7q-1.5 0-.9-1.1L5 13ZM10 21q2 1.8 4 0M12 3V1.8',
  inbox:'M3 4h18v16H3zM3 6l9 7 9-7',
  bookmark:'M5 4q0-2 2-2h10q2 0 2 2v18l-7-5-7 5Z',
  sort:'M7 4v16l-4-4m4 4 4-4m6 4V4l4 4m-4-4-4 4',
  refresh:'M21 4v6h-6M3 20v-6h6M5 8A8 8 0 0 1 19 7l2 3M3 14l2 3a8 8 0 0 0 14-1',
  search:'M16 16l5 5M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0Z',
  edit:'M14 5l5 5M3 21l5-1L21 7 17 3 4 16Z',
  calendar:'M3 5h18v16H3zM7 3v5m10-5v5M3 11h18M7 15h3m4 0h3',
  minus:'M5 12h14',
  orders:'M5 3h14v18l-3-2-4 2-4-2-3 2zM8 8h8m-8 4h5',
  bag:'M4 7h16l1 14H3L4 7Zm4 2V6a4 4 0 0 1 8 0v3',
  services:'M6 3v6M3 6h6m9 9v6m-3-3h6M4 20l-1-2L17 4q1-1 3 1t1 3L7 22zM14 7l4 4',
  compass:'M22 12A10 10 0 1 1 2 12a10 10 0 0 1 20 0ZM8 16l2-6 6-2-2 6-6 2Z',
  user:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-1a8 6 0 0 1 16 0v1',
  moon:'M20.8 14.2A9.3 9.3 0 0 1 9.8 3.1 9.1 9.1 0 1 0 20.8 14.2Z',
  sound:'M2 10v4m5-8v12m5-16v20m5-16v12m5-8v4',
  chevron:'m6 9 6 6 6-6',
  logout:'M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5',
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
