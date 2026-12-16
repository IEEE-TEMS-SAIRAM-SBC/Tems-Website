// Synthesised engine and effects, so there are no audio files to load.
export function createSound() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return { engine() {}, beep() {}, mute() {}, close() {} };
  const ctx = new Audio();
  const master = ctx.createGain();
  master.connect(ctx.destination);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  const engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  filter.connect(engineGain).connect(master);
  const oscillators = [1, 1.5].map((ratio) => {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.ratio = ratio;
    o.connect(filter);
    o.start();
    return o;
  });

  return {
    engine(speed, on) {
      ctx.resume();
      // Fake gear changes: pitch climbs, drops, and climbs again.
      const gear = Math.min(5, Math.floor(speed / 10));
      const pitch = 55 + gear * 12 + ((speed - gear * 10) / 10) * 70;
      for (const o of oscillators) o.frequency.setTargetAtTime(pitch * o.ratio, ctx.currentTime, 0.05);
      engineGain.gain.setTargetAtTime(on ? 0.045 : 0, ctx.currentTime, 0.08);
    },
    beep(frequency, length = 0.15) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'square';
      o.frequency.value = frequency;
      g.gain.setValueAtTime(0.08, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + length);
      o.connect(g).connect(master);
      o.start();
      o.stop(ctx.currentTime + length);
    },
    mute(muted) {
      master.gain.value = muted ? 0 : 1;
    },
    close() {
      ctx.close();
    },
  };
}
