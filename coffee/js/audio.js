/* Synthesised sounds (no audio files): roaster, grinder, pump, pouring, steam.
   Muted by default; the nav button toggles it. Each source is tied to the
   element that drives it, so two labs do not fight over one voice. */
(() => {
  const CM = (globalThis.CM = globalThis.CM || {});
  const U = CM.util;

  let ctx = null;
  let master = null;
  let pumpVoice = null;
  let steamVoice = null;
  let grindVoice = null;
  let roastVoice = null;
  let pourVoice = null;

  /* motor hum in Hz (0: none) and the pitch of the crunching */
  const GRINDERS = Object.freeze({
    conical: { hum: 95, crunch: 900, level: 0.16 },
    flat: { hum: 190, crunch: 1500, level: 0.2 },
    hand: { hum: 0, crunch: 700, level: 0.12 },
    blade: { hum: 340, crunch: 2400, level: 0.24 },
  });

  function ensure() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.6;
    master.connect(ctx.destination);

    // pump: 50 Hz buzz with harmonics through a low-pass, plus a little rattle
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 50;
    const osc2 = ctx.createOscillator();
    osc2.type = 'square';
    osc2.frequency.value = 100;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 420;
    const g = ctx.createGain();
    g.gain.value = 0;
    const g2 = ctx.createGain();
    g2.gain.value = 0.25;
    osc.connect(lp);
    osc2.connect(g2).connect(lp);
    lp.connect(g).connect(master);
    osc.start();
    osc2.start();
    pumpVoice = { gain: g, filter: lp };

    // steam: white noise through a band-pass; a second band adds the "chirp"
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 3200;
    bp.Q.value = 0.7;
    const sg = ctx.createGain();
    sg.gain.value = 0;
    const bp2 = ctx.createBiquadFilter();
    bp2.type = 'bandpass';
    bp2.frequency.value = 7000;
    bp2.Q.value = 3;
    const cg = ctx.createGain();
    cg.gain.value = 0;
    noise.connect(bp).connect(sg).connect(master);
    noise.connect(bp2).connect(cg).connect(master);
    noise.start();
    steamVoice = { gain: sg, filter: bp, chirp: cg, chirpFilter: bp2 };

    // grinder: motor hum plus noise chopped up like cracking beans
    const hum = ctx.createOscillator();
    hum.type = 'sawtooth';
    const humLp = ctx.createBiquadFilter();
    humLp.type = 'lowpass';
    humLp.frequency.value = 900;
    const humGain = ctx.createGain();
    humGain.gain.value = 0;
    hum.connect(humLp).connect(humGain).connect(master);
    hum.start();
    const crunch = ctx.createBiquadFilter();
    crunch.type = 'bandpass';
    crunch.Q.value = 0.9;
    const crunchGain = ctx.createGain();
    crunchGain.gain.value = 0;
    noise.connect(crunch).connect(crunchGain).connect(master);
    grindVoice = { hum, humGain, crunch, crunchGain };

    // roaster: low rumble of the drum; pouring: brighter, wavering noise
    const voice = (type, freq, q) => {
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      noise.connect(filter).connect(gain).connect(master);
      return { filter, gain };
    };
    roastVoice = voice('lowpass', 260, 0.6);
    pourVoice = voice('bandpass', 1900, 1.6);
    return true;
  }

  function audible() {
    return !U.state.muted && ctx && ctx.state === 'running';
  }

  /** Pump on/off with pressure (bar); pressure makes it lower and harder. */
  function pump(on, pressure = 0) {
    if (!pumpVoice) return;
    const t = ctx.currentTime;
    const level = audible() && on ? 0.18 + Math.min(1, pressure / 12) * 0.12 : 0;
    pumpVoice.gain.gain.setTargetAtTime(level, t, 0.05);
    pumpVoice.filter.frequency.setTargetAtTime(520 - Math.min(1, pressure / 12) * 220, t, 0.1);
  }

  /** Steam level 0..~1.3; depth (cm) while stretching shapes the sound. */
  function steam(level, depth = 9) {
    if (!steamVoice) return;
    const t = ctx.currentTime;
    const on = audible() && level > 0.01;
    steamVoice.gain.gain.setTargetAtTime(on ? 0.12 + 0.12 * level : 0, t, 0.08);
    const screaming = depth < 0.3;
    const chirping = depth >= 0.3 && depth < 1.3;
    const chirp = on && (screaming || chirping) ? (screaming ? 0.22 : 0.08 * (0.6 + 0.4 * Math.sin(t * 40))) : 0;
    steamVoice.chirp.gain.setTargetAtTime(chirp, t, 0.03);
    steamVoice.chirpFilter.frequency.setTargetAtTime(screaming ? 2400 : 7000, t, 0.1);
    steamVoice.filter.frequency.setTargetAtTime(depth > 1.3 && on ? 900 : 3200, t, 0.1);
  }

  /** Grinder on/off; `load` 0..1 is how many beans are between the burrs. */
  function grinder(on, type = 'conical', load = 0) {
    if (!grindVoice) return;
    const t = ctx.currentTime;
    const g = GRINDERS[type];
    const live = audible() && on;
    grindVoice.hum.frequency.setTargetAtTime(Math.max(20, g.hum * (1.12 - 0.12 * load)), t, 0.08);
    grindVoice.humGain.gain.setTargetAtTime(live && g.hum ? g.level * 0.45 : 0, t, 0.06);
    grindVoice.crunch.frequency.setTargetAtTime(g.crunch, t, 0.05);
    const crackle = 0.55 + 0.45 * Math.random();
    grindVoice.crunchGain.gain.setTargetAtTime(live ? g.level * (0.15 + load) * crackle : 0, t, 0.015);
  }

  /** Drum rumble, 0 off … 1 full. */
  function roaster(level) {
    if (roastVoice) roastVoice.gain.gain.setTargetAtTime(audible() ? 0.3 * level : 0, ctx.currentTime, 0.2);
  }

  /** One bean cracking: a short click; second crack is thinner and sharper. */
  function crack(second = false) {
    if (!audible()) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(second ? 3400 : 1500, t);
    osc.frequency.exponentialRampToValueAtTime(second ? 1500 : 320, t + 0.03);
    gain.gain.setValueAtTime(second ? 0.1 : 0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + (second ? 0.03 : 0.06));
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + 0.08);
  }

  /** Water stream, 0 off … 1 strong. */
  function pour(level) {
    if (!pourVoice) return;
    const t = ctx.currentTime;
    pourVoice.gain.gain.setTargetAtTime(audible() && level > 0.01 ? 0.05 + 0.07 * level : 0, t, 0.08);
    pourVoice.filter.frequency.setTargetAtTime(1500 + 500 * Math.sin(t * 9) + 500 * level, t, 0.06);
  }

  function setMuted(muted) {
    U.state.muted = muted;
    if (!muted && ensure() && ctx.state !== 'running') ctx.resume();
    if (muted && ctx) {
      pump(0);
      steam(0);
      grinder(0);
      roaster(0);
      pour(0);
    }
  }

  CM.audio = { pump, steam, grinder, roaster, crack, pour, setMuted };
})();
