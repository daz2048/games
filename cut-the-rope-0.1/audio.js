/* Every sound is synthesised with the Web Audio API, after the first interaction. */
(function (root) {
  'use strict';

  function createAudio() {
    const Context = root.AudioContext || root.webkitAudioContext;
    let context = null;
    let master = null;
    let musicGain = null;
    let noise = null;
    let enabled = true;
    let music = true;
    let timer = 0;
    let beat = 0;
    let nextTime = 0;

    function unlock() {
      if (!Context || !enabled) return null;
      if (!context) {
        context = new Context();
        master = context.createGain();
        master.gain.value = 0.55;
        master.connect(context.destination);
        musicGain = context.createGain();
        musicGain.gain.value = 0.1;
        musicGain.connect(master);
        noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
        const data = noise.getChannelData(0);
        for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
        schedule();
      }
      if (context.state === 'suspended') context.resume().catch(() => {});
      return context;
    }

    function tone(frequency, { type = 'sine', at = 0, time = 0.2, gain = 0.2, to = null, out = master } = {}) {
      const start = context.currentTime + at;
      const osc = context.createOscillator();
      const envelope = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, start);
      if (to) osc.frequency.exponentialRampToValueAtTime(to, start + time);
      envelope.gain.setValueAtTime(0.0001, start);
      envelope.gain.exponentialRampToValueAtTime(gain, start + 0.012);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + time);
      osc.connect(envelope).connect(out);
      osc.start(start);
      osc.stop(start + time + 0.02);
    }

    function hiss(frequency, { at = 0, time = 0.15, gain = 0.2, to = null, q = 1 } = {}) {
      const start = context.currentTime + at;
      const source = context.createBufferSource();
      const filter = context.createBiquadFilter();
      const envelope = context.createGain();
      source.buffer = noise;
      filter.type = 'bandpass';
      filter.Q.value = q;
      filter.frequency.setValueAtTime(frequency, start);
      if (to) filter.frequency.exponentialRampToValueAtTime(to, start + time);
      envelope.gain.setValueAtTime(gain, start);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + time);
      source.connect(filter).connect(envelope).connect(master);
      source.start(start, Math.random() * 0.5, time + 0.05);
    }

    const SOUNDS = {
      click: () => tone(520, { type: 'triangle', time: 0.08, gain: 0.12 }),
      cut: () => { hiss(3200, { time: 0.09, gain: 0.35, to: 900 }); tone(180, { type: 'triangle', time: 0.1, gain: 0.18, to: 70 }); },
      star: n => { [0, 4, 7].forEach((step, i) => tone(660 * 2 ** ((step + n * 3) / 12), { at: i * 0.055, time: 0.28, gain: 0.16, type: 'triangle' })); },
      bubble: () => tone(260, { time: 0.25, gain: 0.2, to: 720 }),
      pop: () => { hiss(1800, { time: 0.07, gain: 0.4, q: 3 }); tone(700, { time: 0.08, gain: 0.16, to: 200 }); },
      puff: () => hiss(500, { time: 0.3, gain: 0.45, to: 1600, q: 0.7 }),
      attach: () => tone(330, { type: 'square', time: 0.12, gain: 0.06, to: 660 }),
      bounce: () => tone(160, { time: 0.22, gain: 0.3, to: 420 }),
      teleport: () => { tone(300, { type: 'sawtooth', time: 0.3, gain: 0.09, to: 1400 }); tone(900, { at: 0.12, time: 0.25, gain: 0.1, to: 200 }); },
      gravity: () => { tone(220, { time: 0.4, gain: 0.2, to: 440 }); tone(331, { time: 0.4, gain: 0.12, to: 110 }); },
      spider: () => [0, 1, 2, 3].forEach(i => tone(1100 - i * 90, { type: 'square', at: i * 0.07, time: 0.05, gain: 0.04 })),
      drag: () => tone(240, { type: 'triangle', time: 0.05, gain: 0.05 }),
      win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, { type: 'triangle', at: i * 0.11, time: 0.35, gain: 0.2 })),
      lose: () => [392, 330, 262].forEach((f, i) => tone(f, { type: 'triangle', at: i * 0.18, time: 0.3, gain: 0.16 })),
      chomp: () => [0, 1, 2].forEach(i => hiss(700, { at: i * 0.16, time: 0.08, gain: 0.3, q: 2 })),
      gold: () => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, { type: 'triangle', at: i * 0.09, time: 0.5, gain: 0.14 })),
    };

    // A gentle pentatonic tune, scheduled a little ahead of time.
    const TUNE = [0, 4, 7, 9, 7, 4, 2, 4, 0, 2, 4, 7, 4, 2, 0, -3, 0, 4, 9, 12, 9, 7, 4, 7, 2, 4, 2, 0, -3, 0, 2, -3];
    function schedule() {
      clearInterval(timer);
      nextTime = context.currentTime + 0.2;
      timer = setInterval(() => {
        if (!context || context.state !== 'running' || !music || !enabled) {
          if (context) nextTime = context.currentTime + 0.2;
          return;
        }
        while (nextTime < context.currentTime + 0.6) {
          const at = nextTime - context.currentTime;
          const note = TUNE[beat % TUNE.length];
          tone(392 * 2 ** (note / 12), { at, time: 0.55, gain: 0.5, type: 'sine', out: musicGain });
          if (beat % 4 === 0) tone(98 * 2 ** ([0, -3, -7, -5][(beat / 4) % 4] / 12) * 2, { at, time: 1.4, gain: 0.45, type: 'triangle', out: musicGain });
          beat += 1;
          nextTime += 0.36;
        }
      }, 200);
    }

    return {
      unlock,
      play(name, value = 0) {
        if (!enabled || !unlock() || !SOUNDS[name]) return;
        SOUNDS[name](value);
      },
      setEnabled(value) {
        enabled = value;
        if (!enabled && context) context.suspend().catch(() => {});
        else if (enabled && context) context.resume().catch(() => {});
      },
      setMusic(value) { music = value; },
      pause(value) {
        if (!context) return;
        if (value) context.suspend().catch(() => {});
        else if (enabled) context.resume().catch(() => {});
      },
    };
  }

  root.RopeAudio = { createAudio };
})(typeof self !== 'undefined' ? self : this);
