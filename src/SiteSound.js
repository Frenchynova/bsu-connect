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
      const time = context.currentTime + .02;
      if (kind === 'page' || kind === 'turn') {
        const rustle = context.createBufferSource();
        rustle.buffer = paper;
        const band = context.createBiquadFilter();
        band.type = 'bandpass';
        band.frequency.setValueAtTime(760, time);
        band.frequency.exponentialRampToValueAtTime(1420, time + .10);
        band.Q.value = .7;
        const envelope = context.createGain();
        envelope.gain.setValueAtTime(.0001, time);
        envelope.gain.exponentialRampToValueAtTime(.21, time + .032);
        envelope.gain.exponentialRampToValueAtTime(.0001, time + .17);
        rustle.connect(band).connect(envelope).connect(master);
        playVoice(rustle, envelope, time, .18);
      } else {
        note(69, time, .095, .25);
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

export function useSiteSound() {
  const [soundOn, showSound] = useState(false);
  const wanted = useRef(stored(preferenceKey) === 'on');
  const startedAt = useRef(Number(stored(startKey)) || 0);
  const engine = useRef(null);

  const synchronize = useCallback(() => {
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
      }).catch(() => {});
    } catch { /* The entrance is still usable if this device has no audio output. */ }
  }, []);

  const setSound = useCallback(enabled => {
    wanted.current = enabled;
    startedAt.current = enabled ? startedAt.current || Date.now() + 45 : 0;
    remember(preferenceKey, enabled ? 'on' : 'off');
    remember(startKey, startedAt.current || null);
    synchronize();
  }, [synchronize]);

  useEffect(() => {
    if (wanted.current && !startedAt.current) startedAt.current = Date.now() + 45;
    function resumeOnGesture() {
      if (wanted.current && !engine.current?.running) synchronize();
    }
    function quietPage() { engine.current?.pause(); }

    synchronize();
    document.addEventListener('visibilitychange', synchronize);
    document.addEventListener('click', resumeOnGesture);
    document.addEventListener('keydown', resumeOnGesture);
    window.addEventListener('pageshow', synchronize);
    window.addEventListener('pagehide', quietPage);
    return () => {
      document.removeEventListener('visibilitychange', synchronize);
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

  return {soundOn, setSound, soundCue};
}
