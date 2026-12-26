import {useCallback, useEffect, useRef, useState} from 'react';

const preferenceKey = 'bsu-sound';
const startKey = 'bsu-sound-start';
const stepLength = .46;

const score = [
  {chord:[50,57,60,64], melody:[69,72,76]},
  {chord:[45,52,55,59], melody:[67,71,64]},
  {chord:[46,53,57,60], melody:[65,69,72]},
  {chord:[48,55,62,65], melody:[67,74,72]},
  {chord:[50,57,64,65], melody:[76,72,69]},
  {chord:[43,50,57,60], melody:[67,72,69]},
  {chord:[46,53,60,62], melody:[65,69,74]},
  {chord:[45,52,55,60], melody:[72,67,64]},
];

function stored(key) {
  try { return sessionStorage.getItem(key); }
  catch { return null; }
}

function remember(key, value) {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch { /* Sound works for the current page without storage. */ }
}

const pitch = note => 440 * 2 ** ((note - 69) / 12);

function createSound(Audio, reportState) {
  const context = new Audio();
  const master = context.createGain();
  master.gain.value = 0;
  master.connect(context.destination);

  const keys = context.createBiquadFilter();
  keys.type = 'lowpass';
  keys.frequency.value = 1850;
  keys.connect(master);
  const echo = context.createDelay(.5);
  echo.delayTime.value = .29;
  const reflection = context.createGain();
  reflection.gain.value = .13;
  keys.connect(echo).connect(reflection).connect(master);

  const felt = context.createPeriodicWave(Float32Array.of(0,0,0,0,0), Float32Array.of(0,1,.24,.065,.025));
  const paper = context.createBuffer(1, Math.round(context.sampleRate * .18), context.sampleRate);
  const fibers = paper.getChannelData(0);
  for (let i = 0; i < fibers.length; i++) fibers[i] = Math.random() * 2 - 1;

  const voices = new Set();
  let musicTimer = 0;
  let sleepTimer = 0;
  let disposed = false;
  let lastAction = -1;

  context.onstatechange = () => reportState(context.state);

  function fade(level) {
    master.gain.cancelScheduledValues(context.currentTime);
    master.gain.setTargetAtTime(level, context.currentTime, .055);
  }

  function playVoice(source, envelope, time, duration) {
    voices.add(source);
    source.onended = () => {
      voices.delete(source);
      source.disconnect();
      envelope.disconnect();
    };
    source.start(time);
    source.stop(time + duration);
  }

  function note(number, time, strength, duration, swell = false, bus = keys) {
    const oscillator = context.createOscillator();
    if (!swell) oscillator.setPeriodicWave(felt);
    oscillator.frequency.value = pitch(number);
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(.0001, time);
    envelope.gain.exponentialRampToValueAtTime(strength, time + (swell ? .45 : .018));
    envelope.gain.exponentialRampToValueAtTime(strength * .32, time + duration * .44);
    envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
    oscillator.connect(envelope).connect(bus);
    playVoice(oscillator, envelope, time, duration + .025);
  }

  function playStep(step, time) {
    const phrase = score[Math.floor(step / 8) % score.length];
    const beat = step % 8;
    if (beat === 0) {
      note(phrase.chord[0], time, .27, 3.3);
      phrase.chord.slice(1).forEach((key, index) => {
        note(key, time + .045 + index * .06, .11 - index * .014, 2.9);
        note(key, time + .16, .033, 3.4, true);
      });
    }
    if (beat === 2 || beat === 5 || beat === 7) {
      const accent = beat === 2 ? 0 : beat === 5 ? 1 : 2;
      note(phrase.melody[accent], time, .13 - accent * .025, beat === 7 ? 1.2 : 2.2);
    }
  }

  function play(startedAt) {
    if (disposed || context.state !== 'running' || musicTimer) return;
    fade(.18);
    let step = 0;
    let next = 0;
    function findNextBeat() {
      const elapsed = (Date.now() - startedAt) / 1000;
      step = Math.max(0, Math.ceil(elapsed / stepLength));
      next = context.currentTime + Math.max(.035, step * stepLength - elapsed);
    }
    function schedule() {
      if (context.state !== 'running') return;
      if (next < context.currentTime - .12) findNextBeat();
      while (next <= context.currentTime + .23) {
        playStep(step++, next);
        next += stepLength;
      }
    }
    findNextBeat();
    schedule();
    musicTimer = window.setInterval(schedule, 90);
  }

  // A short, rounded contact sound for a press, or a softer paper brush for motion.
  function contact(time, start, end, duration, strength) {
    const source = context.createOscillator();
    source.frequency.setValueAtTime(start, time);
    source.frequency.exponentialRampToValueAtTime(end, time + duration);
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(0, time);
    envelope.gain.linearRampToValueAtTime(strength, time + .004);
    envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
    source.connect(envelope).connect(master);
    playVoice(source, envelope, time, duration);
  }

  function rustle(time, drag) {
    const source = context.createBufferSource();
    source.buffer = paper;
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.setValueAtTime(drag ? 520 + Math.random() * 300 : 760, time);
    band.frequency.exponentialRampToValueAtTime(drag ? 980 : 1420, time + .10);
    band.Q.value = .7;
    const envelope = context.createGain();
    envelope.gain.setValueAtTime(.0001, time);
    envelope.gain.exponentialRampToValueAtTime(drag ? .13 : .21, time + (drag ? .012 : .032));
    envelope.gain.exponentialRampToValueAtTime(.0001, time + (drag ? .115 : .17));
    source.connect(band).connect(envelope).connect(master);
    playVoice(source, envelope, time, .18);
  }

  return {
    get running() { return context.state === 'running'; },
    wake() {
      clearTimeout(sleepTimer);
      return context.state === 'running' ? Promise.resolve() : context.resume();
    },
    play,
    pause() {
      clearInterval(musicTimer);
      musicTimer = 0;
      fade(0);
      for (const voice of voices) voice.stop(context.currentTime + .19);
      clearTimeout(sleepTimer);
      sleepTimer = window.setTimeout(() => {
        if (!disposed && context.state === 'running') context.suspend().catch(() => {});
      }, 230);
    },
    cue(kind) {
      if (context.state !== 'running' || !musicTimer) return;
      const time = context.currentTime + .004;
      if (kind === 'notification') {
        note(76, time, .16, .32, false, master);
        note(81, time + .105, .12, .46, false, master);
        return;
      }
      if (kind === 'drag') return rustle(time, true);
      // Native click, submit and a component's own cue may be the same gesture.
      if (time - lastAction < .045) return;
      lastAction = time;
      switch (kind) {
        case 'turn':
        case 'page': return rustle(time, false);
        case 'lift': return contact(time, 305, 680, .095, .21);
        case 'drop': return contact(time, 430, 155, .115, .28);
        case 'save':
          contact(time, 490, 720, .07, .22);
          return contact(time + .058, 730, 980, .1, .13);
        case 'off': return contact(time, 680, 320, .09, .2);
        case 'select': return contact(time, 465, 745, .085, .2);
        default: return contact(time, 545, 265, .073, .23);
      }
    },
    close() {
      disposed = true;
      clearInterval(musicTimer);
      clearTimeout(sleepTimer);
      context.onstatechange = null;
      if (context.state !== 'closed') context.close().catch(() => {});
    },
  };
}

function createRecordedSound(reportState) {
  const track = new Audio('/audio/quad-ambience.wav');
  track.loop = true;
  track.preload = 'none';
  track.onpause = () => reportState('suspended');
  track.onended = track.onpause;
  return {
    get running() { return !track.paused && !track.ended; },
    wake() { return track.play(); },
    play(startedAt) {
      if (!Number.isFinite(track.duration) || !track.duration) return;
      const phase = Math.max(0, (Date.now() - startedAt) / 1000) % track.duration;
      if (Math.abs(track.currentTime - phase) > .25) track.currentTime = phase;
    },
    pause() { track.pause(); },
    close() {
      track.onpause = null;
      track.onended = null;
      track.pause();
      track.removeAttribute('src');
      track.load();
    },
  };
}

// Delegate to controls so dynamically opened editors and dialogs sound the same.
function listenForActions(cue) {
  const listeners = new AbortController();
  const options = {capture:true, passive:true, signal:listeners.signal};
  let drag, dropped;

  function press(event) {
    if (event.detail && dropped?.contains(event.target)) return;
    const control = event.target.closest('button,a[href],summary,[role="button"],[role="switch"],input,.tripViewport canvas');
    if (!control) {
      if (event.target.matches('.canvasSurface[data-placing=true]')) cue('drop');
      return;
    }
    if (control.matches(':disabled,[aria-disabled=true]')) return;
    if (control.matches('a')) return cue('page');
    if (control.matches('.quickSave,.saveListing,.saveItem,.savedActions button'))
      return cue(control.matches('[aria-pressed=true],.savedActions button') ? 'off' : 'save');
    if (control.matches('input[type=checkbox],input[type=radio]')) return cue(control.checked ? 'select' : 'off');
    if (control.matches('input:not([type=button],[type=submit],[type=reset],[type=range],[type=file],[type=color])')) return;
    if (control.matches('[aria-checked=true],[aria-pressed=true],details[open]>summary')) return cue('off');
    if (control.matches('[role=switch],[aria-pressed],summary')) return cue('select');
    cue('press');
  }

  function begin(event) {
    if (!event.isPrimary || event.button !== 0) return;
    dropped = null;
    const target = event.target.closest('button.canvasSticker,input[type=range],.accessPassStage[data-interactive=true] .accessPassSleeve,.tripViewport');
    if (!target || target.matches(':disabled')) return;
    drag = {target, id:event.pointerId, x:event.clientX, y:event.clientY, horizontal:target.matches('input,.tripViewport')};
  }

  function move(event) {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = Math.abs(event.clientX - drag.x), dy = Math.abs(event.clientY - drag.y);
    // Vertical swipes over the ticket/map belong to page scrolling.
    if (drag.horizontal ? dx < 7 || dx < dy : Math.hypot(dx, dy) < 7) return;
    if (drag.moving && event.timeStamp - drag.last < 75) return;
    cue(drag.moving ? 'drag' : 'lift');
    drag.moving = true;
    drag.last = event.timeStamp;
    drag.x = event.clientX;
    drag.y = event.clientY;
  }

  function finish(event) {
    if (!drag || drag.id !== event.pointerId) return;
    if (event.type === 'pointerup' && drag.moving) {
      dropped = drag.target;
      cue('drop');
    }
    drag = null;
  }

  document.addEventListener('click', press, options);
  document.addEventListener('change', event => {
    if (event.target.matches('select,input[type=color],input[type=file]')) cue('select');
  }, options);
  document.addEventListener('submit', event => {
    if (!event.submitter) cue('press');
  }, options);
  document.addEventListener('keydown', event => {
    if (event.key.startsWith('Arrow') && event.target.matches('button.canvasSticker,.tripViewport,input[type=range]')) cue('press');
    if (event.key === 'Enter' && event.target.matches('.tripViewport')) cue('select');
  }, options);
  document.addEventListener('pointerdown', begin, options);
  document.addEventListener('pointermove', move, options);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) document.addEventListener(type, finish, options);
  window.addEventListener('blur', () => { drag = dropped = null; }, {signal:listeners.signal});
  return () => listeners.abort();
}

export function useSiteSound() {
  const [soundOn, showSound] = useState(false);
  const wanted = useRef(stored(preferenceKey) === 'on');
  const startedAt = useRef(Number(stored(startKey)) || 0);
  const engine = useRef(null);

  const synchronize = useCallback((confirm = false) => {
    if (!wanted.current || document.hidden) {
      engine.current?.pause();
      showSound(false);
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    try {
      if (!engine.current) {
        const reportState = state => { if (state !== 'running') showSound(false); };
        engine.current = AudioContext ? createSound(AudioContext, reportState) : createRecordedSound(reportState);
      }
      const player = engine.current;
      player.wake().then(() => {
        if (engine.current !== player || !wanted.current || document.hidden || !player.running) return;
        player.play(startedAt.current);
        showSound(true);
        if (confirm === true) player.cue?.('select');
      }).catch(() => {});
    } catch { /* The entrance is still usable if this device has no audio output. */ }
  }, []);

  const setSound = useCallback(enabled => {
    wanted.current = enabled;
    startedAt.current = enabled ? startedAt.current || Date.now() + 45 : 0;
    remember(preferenceKey, enabled ? 'on' : 'off');
    remember(startKey, startedAt.current || null);
    synchronize(enabled);
  }, [synchronize]);

  useEffect(() => {
    if (wanted.current && !startedAt.current) startedAt.current = Date.now() + 45;
    function resumeOnGesture() {
      if (wanted.current && !engine.current?.running) synchronize();
    }
    function quietPage() { engine.current?.pause(); }

    synchronize();
    document.addEventListener('visibilitychange', synchronize);
    document.addEventListener('pointerdown', resumeOnGesture, true);
    document.addEventListener('click', resumeOnGesture);
    document.addEventListener('keydown', resumeOnGesture);
    window.addEventListener('pageshow', synchronize);
    window.addEventListener('pagehide', quietPage);
    return () => {
      document.removeEventListener('visibilitychange', synchronize);
      document.removeEventListener('pointerdown', resumeOnGesture, true);
      document.removeEventListener('click', resumeOnGesture);
      document.removeEventListener('keydown', resumeOnGesture);
      window.removeEventListener('pageshow', synchronize);
      window.removeEventListener('pagehide', quietPage);
      engine.current?.close();
      engine.current = null;
    };
  }, [synchronize]);

  const soundCue = useCallback(kind => {
    if (wanted.current && !document.hidden) engine.current?.cue?.(kind);
  }, []);

  useEffect(() => {
    if (soundOn) return listenForActions(soundCue);
  }, [soundOn, soundCue]);

  return {soundOn, setSound, soundCue};
}
