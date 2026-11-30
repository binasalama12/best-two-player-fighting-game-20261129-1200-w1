// Ember Clash — procedural WebAudio effects. No audio files: every sound
// is an oscillator blip or a burst of filtered noise, shaped per event.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.unlocked = false;
  }

  // Browsers only allow audio after a gesture; call this on the first one.
  unlock() {
    this.unlocked = true;
    this.ensure();
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  ensure() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.32;
    this.master.connect(this.ctx.destination);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.32;
    return this.muted;
  }

  tone(freq, dur, type = "square", vol = 0.5, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol = 0.4, cutoff = 1800, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = cutoff;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  play(name) {
    if (!this.ctx || this.muted) return;
    switch (name) {
      case "hit":
        this.noise(0.09, 0.55, 2600);
        this.tone(190, 0.1, "square", 0.4, 70);
        break;
      case "block":
        this.tone(320, 0.07, "square", 0.3, 240);
        this.noise(0.05, 0.2, 3200);
        break;
      case "whiff":
        this.noise(0.07, 0.14, 900);
        break;
      case "jump":
        this.tone(240, 0.16, "sine", 0.3, 520);
        break;
      case "special":
        this.tone(140, 0.3, "sawtooth", 0.35, 720);
        this.noise(0.22, 0.18, 1200);
        break;
      case "ko":
        this.tone(420, 0.55, "sawtooth", 0.5, 40);
        this.noise(0.4, 0.5, 700);
        this.tone(90, 0.6, "square", 0.4, 30, 0.05);
        break;
      case "count":
        this.tone(660, 0.09, "square", 0.3);
        break;
      case "land":
        this.noise(0.06, 0.22, 500);
        break;
      case "round":
        this.tone(523, 0.12, "square", 0.32);
        this.tone(784, 0.18, "square", 0.32, null, 0.11);
        break;
      default:
        break;
    }
  }
}
