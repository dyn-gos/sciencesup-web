// Música y efectos sintetizados en el propio móvil: composición propia, sin archivos ni licencias.
let ctx, loop, master;
export const sound = {
  get muted() { return localStorage.getItem('muted') === '1'; },
  toggle() { localStorage.setItem('muted', this.muted ? '0' : '1'); if (master) master.gain.value = this.muted ? 0 : 1; },
  // Los navegadores solo permiten sonido tras una pulsación.
  unlock() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC(); master = ctx.createGain(); master.gain.value = this.muted ? 0 : 1; master.connect(ctx.destination);
    }
    ctx.resume();
  },
  ok() { note(784, 0, .1, .12); note(1047, .09, .18, .12); },
  pass() { note(330, 0, .12, .1, 'square'); note(247, .1, .18, .1, 'square'); },
  foul() { note(165, 0, .3, .14, 'sawtooth'); },
  tick() { note(988, 0, .07, .1); },
  turn() { [659, 880, 659, 880].forEach((f, i) => note(f, i * .14, .16, .14)); },
  end() { [523, 659, 784, 1047].forEach((f, i) => note(f, i * .12, .3, .12)); },
  music() {
    this.stop();
    if (!ctx) return;
    // Bajo caminante con swing sobre una rueda ii-V-I-VI en do mayor.
    const bass = [38, 41, 45, 44, 43, 47, 50, 49, 48, 52, 55, 46, 45, 49, 52, 39];
    const chords = [[65, 69, 72], [65, 71, 74], [64, 67, 71], [67, 73, 76]];
    const beat = 60 / 132, hz = m => 440 * 2 ** ((m - 69) / 12);
    let step = 0, t = ctx.currentTime + .05;
    const plan = () => {
      while (t < ctx.currentTime + .4) {
        const dt = t - ctx.currentTime, i = step % 16;
        note(hz(bass[i]), dt, beat * .9, .16, 'triangle');
        if (i % 4 === 1) chords[i >> 2].forEach(m => note(hz(m), dt + beat * .66, .12, .035, 'sawtooth'));
        hat(dt, .03); if (i % 2) hat(dt + beat * .66, .02);
        step++; t += beat;
      }
    };
    plan(); loop = setInterval(plan, 150);
  },
  stop() { clearInterval(loop); loop = null; }
};
function note(freq, delay, dur, vol, type = 'sine') {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + Math.max(0, delay);
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + .05);
}
let noise;
function hat(delay, vol) {
  if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate * .05, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(), t = ctx.currentTime + Math.max(0, delay);
  s.buffer = noise; f.type = 'highpass'; f.frequency.value = 7000;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + .05);
  s.connect(f).connect(g).connect(master); s.start(t);
}
