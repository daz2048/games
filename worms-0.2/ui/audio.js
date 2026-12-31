// All sound is synthesised with Web Audio and only starts after the player turns it on.
export function createAudio() {
  let ctx = null;
  let master = null;
  let noise = null;
  let enabled = false;
  let failed = false;

  function ensure() {
    if (failed) return false;
    try {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        master = ctx.createGain();
        master.gain.value = 0.55;
        master.connect(ctx.destination);
        const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
        noise = buffer;
      }
      if (ctx.state === 'suspended') ctx.resume().catch(() => { failed = true; });
      return true;
    } catch (error) {
      console.warn('Audio unavailable:', error);
      failed = true;
      return false;
    }
  }

  const gainEnv = (peak, attack, length, start = 0) => {
    const g = ctx.createGain();
    const t = ctx.currentTime + start;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + length);
    return g;
  };

  function tone(type, from, to, length, peak = 0.2, start = 0, filter = null) {
    const t = ctx.currentTime + start;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + length);
    const g = gainEnv(peak, 0.008, length, start);
    let node = osc;
    if (filter) {
      const f = ctx.createBiquadFilter();
      f.type = filter.type;
      f.frequency.value = filter.frequency;
      f.Q.value = filter.q ?? 1;
      osc.connect(f);
      node = f;
    }
    node.connect(g).connect(master);
    osc.start(t);
    osc.stop(t + length + 0.05);
  }

  function burst(length, peak, filterType, from, to, start = 0, q = 0.8) {
    const t = ctx.currentTime + start;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = filterType;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(30, to), t + length);
    f.Q.value = q;
    const g = gainEnv(peak, 0.01, length, start);
    src.connect(f).connect(g).connect(master);
    src.start(t, Math.random());
    src.stop(t + length + 0.05);
  }

  const SOUNDS = {
    explosion(size = 1) {
      burst(0.5 + size * 0.5, 0.9, 'lowpass', 2400, 140, 0, 0.6);
      tone('sine', 120, 28, 0.5 + size * 0.3, 0.8);
    },
    launch() { burst(0.4, 0.35, 'bandpass', 500, 2600, 0, 0.9); tone('square', 180, 90, 0.12, 0.08); },
    bounce() { tone('triangle', 300, 170, 0.07, 0.14); },
    thud(hard) { tone('sine', hard ? 150 : 120, 50, hard ? 0.25 : 0.12, hard ? 0.5 : 0.28); if (hard) burst(0.12, 0.2, 'lowpass', 900, 200); },
    splash() { burst(0.6, 0.5, 'bandpass', 1500, 500, 0, 0.7); for (let i = 0; i < 4; i++) tone('sine', 500 + Math.random() * 400, 900 + Math.random() * 500, 0.1, 0.08, 0.08 * i); },
    jump() { tone('sine', 280, 520, 0.13, 0.16); },
    hurt(pitch = 1) { tone('sawtooth', 420 * pitch, 220 * pitch, 0.26, 0.16, 0, { type: 'bandpass', frequency: 900, q: 2 }); },
    death() { tone('sawtooth', 320, 60, 0.7, 0.2, 0, { type: 'lowpass', frequency: 900 }); },
    click() { tone('triangle', 900, 700, 0.05, 0.12); },
    tick() { tone('square', 1500, 1300, 0.03, 0.06); },
    turn() { tone('sine', 660, 660, 0.35, 0.16); tone('sine', 990, 990, 0.4, 0.12, 0.12); },
    shotgun() { burst(0.16, 0.8, 'highpass', 3000, 900); tone('sine', 160, 60, 0.16, 0.4); },
    punch() { tone('sine', 190, 60, 0.18, 0.5); burst(0.1, 0.3, 'lowpass', 1400, 300); },
    warp() { tone('sine', 300, 1600, 0.4, 0.18); tone('sine', 1600, 300, 0.3, 0.12, 0.2); },
    drill() { tone('sawtooth', 90, 130, 0.5, 0.12, 0, { type: 'lowpass', frequency: 700 }); burst(0.5, 0.2, 'bandpass', 900, 700); },
    crate() { [660, 830, 990, 1320].forEach((f, i) => tone('triangle', f, f, 0.22, 0.14, i * 0.07)); },
    plank() { tone('square', 200, 120, 0.09, 0.14); burst(0.08, 0.25, 'lowpass', 1200, 400); },
    win() { [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.45, 0.2, i * 0.13)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => tone('triangle', f, f, 0.5, 0.18, i * 0.16)); },
  };

  return {
    get enabled() { return enabled; },
    get failed() { return failed; },
    setEnabled(value) {
      enabled = Boolean(value);
      if (enabled && !ensure()) enabled = false;
      return enabled;
    },
    play(name, ...args) {
      if (!enabled || !ctx || ctx.state === 'closed') return;
      try {
        SOUNDS[name]?.(...args);
      } catch (error) {
        console.warn('Sound failed:', error);
        failed = true;
        enabled = false;
      }
    },
    // Maps simulation events to sounds.
    handle(event, match) {
      switch (event.type) {
        case 'explosion': this.play('explosion', Math.min(2, event.radius / 56)); break;
        case 'fire': this.play(event.weapon === 'shotgun' ? 'shotgun' : 'launch'); break;
        case 'shotgun': break;
        case 'bounce': this.play('bounce'); break;
        case 'splash': this.play('splash'); break;
        case 'sfx': this.play(event.name, event.hard); break;
        case 'damage': this.play('hurt', 0.9 + ((event.worm * 37) % 10) / 20); break;
        case 'death': this.play('death'); break;
        case 'turn': this.play('turn'); break;
        case 'crate': this.play('crate'); break;
        case 'punch': this.play('punch'); break;
        case 'warp': this.play('warp'); break;
        case 'drill': this.play('drill'); break;
        case 'plank': this.play('plank'); break;
        case 'mineTrigger': this.play('tick'); break;
        case 'weapon': this.play('click'); break;
        case 'result': this.play(match && match.teams[event.winner]?.controller === 'human' ? 'win' : 'lose'); break;
        default:
      }
    },
  };
}
