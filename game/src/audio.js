// audio.js — pitched Web Audio synthesis. No samples, no network:
// every sound is a small oscillator or filtered-noise gesture, tuned
// to a pentatonic ladder so the dock always sounds musical.

const LADDER = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0];

export class AnglerAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.reelStep = 0;
  }

  // Browsers want a gesture first; call from the first pointer press.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startAmbience();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, { type = 'sine', dur = 0.18, gain = 0.25, slideTo = null, delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  noise({ dur = 0.25, gain = 0.2, from = 400, to = 1200, type = 'bandpass', delay = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(from, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(env).connect(this.master);
    src.start(t0);
  }

  // Gentle water lapping under everything, started once.
  startAmbience() {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.2;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.05;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.14;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.025;
    lfo.connect(lfoGain).connect(gain.gain);
    src.connect(filter).connect(gain).connect(this.master);
    src.start();
    lfo.start();
  }

  chargeTick(power) {
    const step = Math.min(LADDER.length - 1, Math.floor(power * LADDER.length));
    this.tone(LADDER[step], { type: 'triangle', dur: 0.09, gain: 0.1 });
  }

  cast() {
    this.noise({ dur: 0.42, gain: 0.16, from: 500, to: 2400 });
    this.tone(392, { type: 'triangle', dur: 0.3, gain: 0.08, slideTo: 784 });
  }

  plip(big = false) {
    this.tone(big ? 520 : 700, { dur: 0.16, gain: 0.2, slideTo: 180 });
    this.noise({ dur: 0.12, gain: 0.06, from: 900, to: 300, type: 'lowpass' });
  }

  nibble() {
    this.tone(880, { type: 'triangle', dur: 0.07, gain: 0.08 });
  }

  bite() {
    this.tone(1318.5, { type: 'triangle', dur: 0.14, gain: 0.22 });
    this.tone(1760, { type: 'triangle', dur: 0.22, gain: 0.22, delay: 0.09 });
    this.plip(true);
  }

  hook(perfect) {
    this.noise({ dur: 0.18, gain: 0.14, from: 1800, to: 500 });
    this.tone(perfect ? 1046.5 : 783.99, { type: 'triangle', dur: 0.25, gain: 0.2 });
    if (perfect) this.tone(1568, { type: 'triangle', dur: 0.3, gain: 0.16, delay: 0.08 });
  }

  reelClick(tension) {
    const step = Math.min(LADDER.length - 1, Math.floor(tension * LADDER.length));
    this.tone(LADDER[step] * 2, { type: 'square', dur: 0.035, gain: 0.045 });
  }

  creak() {
    this.tone(140, { type: 'sawtooth', dur: 0.22, gain: 0.05, slideTo: 95 });
  }

  splash(size = 1) {
    this.noise({ dur: 0.35 * size, gain: 0.2, from: 1400, to: 350, type: 'lowpass' });
    this.tone(300, { dur: 0.25, gain: 0.1, slideTo: 120 });
  }

  catchFanfare(rare) {
    const notes = rare ? [523.25, 659.25, 783.99, 1046.5, 1318.5] : [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      this.tone(freq, { type: 'triangle', dur: 0.32, gain: 0.2, delay: i * 0.09 });
    });
  }

  coin() {
    this.tone(1568, { type: 'square', dur: 0.09, gain: 0.07 });
    this.tone(2093, { type: 'square', dur: 0.18, gain: 0.07, delay: 0.07 });
  }

  snap() {
    this.noise({ dur: 0.12, gain: 0.25, from: 3000, to: 400, type: 'highpass' });
    this.tone(880, { type: 'sawtooth', dur: 0.35, gain: 0.12, slideTo: 110 });
  }

  escape() {
    this.tone(659.25, { type: 'triangle', dur: 0.4, gain: 0.14, slideTo: 329.63 });
    this.plip();
  }

  buy() {
    this.coin();
    this.tone(1046.5, { type: 'triangle', dur: 0.25, gain: 0.16, delay: 0.12 });
  }

  denied() {
    this.tone(220, { type: 'triangle', dur: 0.18, gain: 0.14 });
    this.tone(196, { type: 'triangle', dur: 0.24, gain: 0.14, delay: 0.1 });
  }

  dayEnd() {
    [392, 329.63, 261.63].forEach((freq, i) => {
      this.tone(freq, { type: 'triangle', dur: 0.5, gain: 0.16, delay: i * 0.22 });
    });
  }
}
