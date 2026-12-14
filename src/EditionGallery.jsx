import React, {useEffect, useRef} from 'react';

export function EditionSheets({items, index, motion, step}) {
  const drag = useRef(null);
  const frame = useRef(0);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  function move(event) {
    if (!motion || event.pointerType !== 'mouse') return;
    cancelAnimationFrame(frame.current);
    const surface = event.currentTarget;
    const {clientX, clientY} = event;
    frame.current = requestAnimationFrame(() => {
      const {left, top, width, height} = surface.getBoundingClientRect();
      surface.style.setProperty('--sheet-yaw', ((clientX - left) / width - .5) * 8 + 'deg');
      surface.style.setProperty('--sheet-pitch', ((clientY - top) / height - .5) * -6 + 'deg');
    });
  }

  function reset(event) {
    cancelAnimationFrame(frame.current);
    event.currentTarget.style.removeProperty('--sheet-yaw');
    event.currentTarget.style.removeProperty('--sheet-pitch');
  }

  return <div className="editionSheets" onPointerMove={move} onPointerLeave={reset}
    onPointerDown={event => {
      if (event.isPrimary && event.pointerType !== 'mouse') drag.current = {x:event.clientX, y:event.clientY};
    }}
    onPointerCancel={() => {drag.current = null;}}
    onPointerUp={event => {
      if (!event.isPrimary || !drag.current) return;
      const {x, y} = drag.current;
      drag.current = null;
      const dx = event.clientX - x;
      if (Math.abs(dx) > 35 && Math.abs(dx) > Math.abs(event.clientY - y)) step(dx < 0 ? 1 : -1);
    }}>
    <div className="editionStack">
      <div className="editionMat">
        <div className="editionImage">
          {items.map((item, number) => <img key={item.id} src={item.photo} alt={index === number ? item.alt : ''}
            aria-hidden={index !== number} data-current={index === number} decoding="async" draggable="false"
            fetchPriority={number === 0 ? 'high' : 'low'}/>)}
        </div>
        <div className="editionImprint" aria-hidden="true"><i className="archMark"/><span>BSU Connect</span></div>
      </div>
    </div>
  </div>;
}

export default function EditionGallery({items, index, select, stage, viewport, want3D, failed, toggle3D, children}) {
  const item = items[index] || items[0];
  return <section className="campusEdition" ref={stage} aria-labelledby="edition-title">
    <div className="editionLayout">
      <div className="editionIntro">
        <p className="editionLabel">Bath Spa RAK student marketplace</p>
        <h1 id="edition-title"><span>Made on</span><em>campus.</em></h1>
        <p className="editionDescription">Discover what students make, sell and share across campus.</p>
        <div className="editionActions">
          <a className="editionBrowse" href="#seller-index">Browse marketplace <span aria-hidden="true">↓</span></a>
          {children}
        </div>
      </div>
      <div className="editionGalleryPanel" data-dimensional={want3D}>
        {viewport}
        <div className="editionControls">
          <div className="editionDepartments" role="group" aria-label="Gallery departments">
            {items.map((entry, number) => <button type="button" aria-pressed={index === number} onClick={() => select(number)} key={entry.id}>
              {entry.title}
            </button>)}
          </div>
          <div className="editionRail">
            <button className="editionJump" type="button" onClick={item.open}>Browse {item.title} <span aria-hidden="true">↗</span></button>
            <div className="editionStepper">
              <button type="button" onClick={() => select(index - 1)} aria-label="Previous exhibit">←</button>
              <button type="button" onClick={() => select(index + 1)} aria-label="Next exhibit">→</button>
            </div>
          </div>
        </div>
        <button className="editionDimension" type="button" onClick={toggle3D}>
          {want3D ? 'Show photographs' : 'Explore in 3D'}
        </button>
        {failed && <p className="editionFallback" role="status">3D is unavailable here. You can still browse the gallery.</p>}
      </div>
    </div>
  </section>;
}

export function OutingsEdition() {
  return <section className="outingsEdition" aria-labelledby="outings-edition-title">
    <div className="outingsEditionArt" aria-hidden="true"><i/><i/><i/><div className="outingsEditionSeal"><span className="archMark"/></div></div>
    <div className="outingsEditionCopy">
      <h2 id="outings-edition-title">Make a plan <em>together.</em></h2>
      <p>Pick a place, invite your friends and vote on a time in a private group.</p>
      <a href="/groups">Explore outings <span aria-hidden="true">↗</span></a>
    </div>
  </section>;
}
