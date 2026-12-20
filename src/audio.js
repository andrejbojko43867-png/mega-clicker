// Tiny WebAudio SFX engine — no assets, all synthesized
let ctx = null;
let master = null;
let enabled = true;

export function unlockAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) { enabled = false; return; }
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.32;
    master.connect(ctx.destination);
  } catch (e) { enabled = false; }
}

function tone(freq, dur, { type = 'sine', vol = 1, delay = 0, slideTo = 0, slideTime = 0 } = {}) {
  if (!enabled || !ctx) return;
  try {
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + (slideTime || dur));
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g); g.connect(master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  } catch (e) { /* ignore */ }
}

const SFX = {
  collect() { tone(660, 0.12, { type: 'triangle', vol: 0.5 }); tone(990, 0.16, { type: 'triangle', vol: 0.4, delay: 0.07 }); },
  coin() { tone(1180, 0.09, { type: 'square', vol: 0.22 }); tone(1560, 0.22, { type: 'triangle', vol: 0.3, delay: 0.06 }); },
  berry() { tone(520, 0.1, { type: 'sine', vol: 0.5 }); tone(780, 0.14, { type: 'sine', vol: 0.4, delay: 0.08 }); },
  jump() { tone(300, 0.14, { type: 'sine', vol: 0.3, slideTo: 520, slideTime: 0.12 }); },
  land() { tone(160, 0.1, { type: 'sine', vol: 0.35, slideTo: 90, slideTime: 0.09 }); },
  split() { tone(700, 0.3, { type: 'sawtooth', vol: 0.25, slideTo: 180, slideTime: 0.28 }); tone(340, 0.2, { type: 'triangle', vol: 0.3, delay: 0.1, slideTo: 140, slideTime: 0.18 }); },
  merge() { tone(220, 0.3, { type: 'sawtooth', vol: 0.22, slideTo: 660, slideTime: 0.26 }); tone(440, 0.24, { type: 'triangle', vol: 0.3, delay: 0.08, slideTo: 880, slideTime: 0.2 }); },
  quest() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, { type: 'triangle', vol: 0.4, delay: i * 0.11 })); },
  reward() { [659, 784, 988, 1319, 1568].forEach((f, i) => tone(f, 0.24, { type: 'sine', vol: 0.38, delay: i * 0.08 })); },
  click() { tone(720, 0.05, { type: 'square', vol: 0.16 }); },
  chat() { tone(840, 0.07, { type: 'sine', vol: 0.3 }); tone(1120, 0.09, { type: 'sine', vol: 0.22, delay: 0.05 }); },
  denied() { tone(190, 0.22, { type: 'square', vol: 0.2, slideTo: 120, slideTime: 0.2 }); },
  door() { tone(140, 0.18, { type: 'sawtooth', vol: 0.16, slideTo: 90, slideTime: 0.16 }); },
  chest() { tone(300, 0.16, { type: 'triangle', vol: 0.3, slideTo: 500, slideTime: 0.14 }); [880, 1108, 1319].forEach((f, i) => tone(f, 0.3, { type: 'sine', vol: 0.3, delay: 0.14 + i * 0.09 })); },
  splash() { tone(400, 0.25, { type: 'sine', vol: 0.2, slideTo: 140, slideTime: 0.22 }); },
  toast() { tone(980, 0.08, { type: 'triangle', vol: 0.3 }); },
};

export function sfx(name) {
  if (!enabled || !ctx) return;
  const fn = SFX[name];
  if (fn) { try { fn(); } catch (e) { /* ignore */ } }
}
