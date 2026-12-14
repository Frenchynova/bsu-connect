import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';

const arrivalKey = 'bsu-folio-entered';

function showArrival() {
  try {
    return sessionStorage.getItem(arrivalKey) !== 'yes';
  } catch {
    return true;
  }
}

function rememberArrival() {
  try {
    sessionStorage.setItem(arrivalKey, 'yes');
  } catch {
    // The current visit can proceed when session storage is unavailable.
  }
}

export function Arrival({ready, onEnter}) {
  const [visible, setVisible] = useState(showArrival);
  const [leaving, setLeaving] = useState(false);
  const modal = useRef(null);

  useLayoutEffect(() => {
    const dialog = modal.current;
    if (!dialog) return;
    dialog.showModal();
    dialog.querySelector('h2')?.focus({preventScroll:true});
    return () => dialog.close();
  }, [visible]);

  function dismiss() {
    modal.current?.close();
    setVisible(false);
    document.getElementById('content')?.focus({preventScroll:true});
  }

  useEffect(() => {
    if (!visible || !leaving) return;
    // If the motion preference changes mid-fold, animationend may not fire.
    const timeout = setTimeout(dismiss, 460);
    return () => clearTimeout(timeout);
  }, [visible, leaving]);

  function enter(withSound) {
    if (leaving) return;
    rememberArrival();
    onEnter(withSound);
    if (document.documentElement.dataset.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      dismiss();
    } else {
      setLeaving(true);
    }
  }

  if (!visible) return null;
  return <dialog className="siteArrival" ref={modal} data-leaving={leaving} aria-labelledby="arrival-title"
    onCancel={event => {event.preventDefault(); enter(false);}}
    onAnimationEnd={event => {
      if (leaving && event.currentTarget === event.target && event.animationName === 'arrival-depart') dismiss();
    }}>
    <div className="siteArrivalContent">
      <i className="archMark arrivalMark" aria-hidden="true"/>
      <h2 id="arrival-title" tabIndex={-1}>BSU <em>Connect</em></h2>
      <div className="arrivalStatus" data-loading={!ready} role="status">
        {ready ? 'The campus folio is ready.' : 'Opening the campus folio…'}
      </div>
      <div className="arrivalActions">
        <button type="button" className="arrivalSound" onClick={() => enter(true)} disabled={!ready || leaving}>Enter with sound</button>
        <button type="button" onClick={() => enter(false)} disabled={leaving}>Enter quietly</button>
      </div>
    </div>
  </dialog>;
}

export function RouteLoading({label = 'Opening this page…'}) {
  return <div className="routeLoading" role="status">
    <i className="archMark arrivalMark" aria-hidden="true"/>
    <span>{label}</span>
  </div>;
}
