import React, {useState} from 'react';
import Icon from './Icon';
import {displayText} from './displayText';
import {InstantPrint} from './MarketStickers';
import {interestUrl, tagName} from './Interests';

export function Picks({items}) {
  const [index, setIndex] = useState(0);
  const [start, setStart] = useState(null);
  if (!items?.length) return null;
  const pick = items[index % items.length];
  const link = '/?section=' + (pick.category === 'Services' ? 'services' : 'shopping') +
    '&shop=' + encodeURIComponent(pick.shop) + '&product=' + encodeURIComponent(pick._id);
  const move = step => setIndex(i => (i + step + items.length) % items.length);
  return <section className="topicPick" aria-label="Interest highlights"
    onTouchStart={event => setStart(event.touches[0].clientX)}
    onTouchEnd={event => {
      const dx = event.changedTouches[0].clientX - start;
      if (start !== null && Math.abs(dx) > 60) move(dx < 0 ? 1 : -1);
      setStart(null);
    }}>
    <a href={link} className="pickArt" tabIndex={-1} aria-label={displayText(pick.name)}>
      {pick.hasPhoto ? <img src={'/api/products/'+pick._id+'/image'} alt={pick.alt || ''} loading="lazy"/> :
        <InstantPrint name={displayText(pick.name)}/>}
    </a>
    <div className="pickText" aria-live="polite" aria-atomic="true">
      <small>{pick.bestseller ? 'Bestseller in ' : 'New pick in '}
        <a href={interestUrl(pick.category)}>{tagName(pick.category)}</a></small>
      <h2>{displayText(pick.name)}</h2>
      <a className="pickLink" href={link}>View listing</a>
    </div>
    {items.length > 1 && <div className="pickNav">
      <button type="button" aria-label="Previous interest" onClick={() => move(-1)}><Icon name="left"/></button>
      <span>{index % items.length+1} / {items.length}</span>
      <button type="button" aria-label="Next interest" onClick={() => move(1)}><Icon name="right"/></button>
    </div>}
  </section>;
}

const skills = [
  ['Photos','photo',<path d="M5 15h9l3-5h12l3 5h4q2 0 2 3v15H4V17ZM28 24a7 7 0 1 1-14 0 7 7 0 1 1 14 0M31 19h2"/>],
  ['Design','design',<path d="M7 29L29 6q2-2 5 1l2 2q2 2 0 5L14 36l-10 2zM8 28l7 7M25 11l7 7M4 11h10M9 6v10M30 31h9m-4-5v10"/>],
  ['Tutoring','tutor',<path d="M21 12Q13 6 4 9v23q9-3 17 3 8-6 17-3V9q-9-3-17 3v23M9 16l6 1m-6 5 6 1m12-6 6-1m-6 7 6-1"/>],
  ['All skills','',<path d="M21 4l5 11 12 2-9 9 2 12-10-6-11 6 2-12-9-9 13-2z"/>],
];

export function SkillLinks({search, change}) {
  return <nav className="skillLinks" aria-label="Service shortcuts">
    {skills.map(([name, term, drawing]) => <button type="button" key={name}
      aria-pressed={search === term} onClick={() => change({search:term})}>
      <svg aria-hidden="true" viewBox="0 0 42 42" fill="none" stroke="currentColor" strokeWidth="2.6"
        strokeLinejoin="round" strokeLinecap="round">{drawing}</svg>{name}
    </button>)}
  </nav>;
}
