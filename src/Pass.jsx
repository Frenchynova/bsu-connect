import {PassArt} from './CampusArt';
import {Sky,Wave} from './KonnektArt';
import Icon from './Icon';
import React, {useEffect, useRef, useState} from 'react';

export default function Pass() {
  const stage = useRef(null);
  const studio = useRef(null);
  const controller = useRef(null);
  const [interactive, setInteractive] = useState(false);

  useEffect(() => {
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    let version = 0;
    function dispose() {
      controller.current?.dispose();
      controller.current = null;
    }
    async function sync() {
      const current = ++version;
      dispose();
      setInteractive(false);
      if (reducedMotion.matches || document.documentElement.dataset.motion === 'off') return;
      try {
        const {animatePass} = await import('/pass-motion.js');
        if (current !== version || !stage.current) return;
        controller.current = animatePass(stage.current);
        setInteractive(Boolean(controller.current));
      } catch {
        // The print and woven strap are also rendered in CSS.
      }
    }
    sync();
    reducedMotion.addEventListener('change', sync);
    window.addEventListener('bsu-motion-change', sync);
    return () => {
      version++;
      dispose();
      reducedMotion.removeEventListener('change', sync);
      window.removeEventListener('bsu-motion-change', sync);
    };
  }, []);

  function aimLight(event) {
    if (!controller.current || event.pointerType !== 'mouse') return;
    const {left, top, width, height} = studio.current.getBoundingClientRect();
    studio.current.style.setProperty('--access-light-x', ((event.clientX-left)/width-.5)*28 + 'px');
    studio.current.style.setProperty('--access-light-y', ((event.clientY-top)/height-.5)*24 + 'px');
  }

  function resetLight() {
    studio.current.style.removeProperty('--access-light-x');
    studio.current.style.removeProperty('--access-light-y');
  }

  return <div className="accessStudio" ref={studio} onPointerMove={aimLight} onPointerLeave={resetLight}>
    <div className="kPassSky"><Sky/></div>
    <Wave/>
    <div className="kHello" aria-hidden="true">Hello,<br/><span>campus.</span></div>
    <div className="accessDisplay" aria-hidden="true">
      <div className="accessPassStage" ref={stage} data-interactive={interactive}>
        <canvas width="360" height="380"/>
        <div className="accessPassSleeve">
          <div className="accessPassClip"/>
          <div className="accessPassCard">
            <span className="accessPassBrand"><img src="/images/konnekt-dark.png" alt="Konnekt"/></span>
            <div className="accessPassStamp"><PassArt/></div>
            <div className="accessPassType"><strong>Campus pass</strong><small>BSU · RAK</small></div>
            <div className="passCode"/>
          </div>
        </div>
      </div>
    </div>
    <div className="accessCaption">
      <p>Bath Spa University <span>Ras Al Khaimah</span></p>
      {interactive && <button type="button" onClick={()=>controller.current?.swing()}>Swing pass <span aria-hidden="true"><Icon name="spark"/></span></button>}
    </div>
  </div>;
}
