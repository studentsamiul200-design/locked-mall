// Procedural Web Audio sound engine (zero external audio files)
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.humGain = null;
    this.humOsc = null;
    this.noiseBuffer = null;
    this.unlocked = false;
    this.dripTimer = 4;
    this.creakTimer = 11;
    this.stepAccum = 0;
  }

  unlock() {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.unlocked = true;

      // Short noise buffer for footsteps / creaks / rustle
      const sr = this.ctx.sampleRate;
      const len = sr * 1.2;
      this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      // Subtle fluorescent electric hum (controlled by power state)
      this.humOsc = this.ctx.createOscillator();
      this.humOsc.type = 'sawtooth';
      this.humOsc.frequency.value = 100;

      const humFilter = this.ctx.createBiquadFilter();
      humFilter.type = 'lowpass';
      humFilter.frequency.value = 180;

      this.humGain = this.ctx.createGain();
      this.humGain.gain.value = 0.0;

      this.humOsc.connect(humFilter);
      humFilter.connect(this.humGain);
      this.humGain.connect(this.ctx.destination);
      this.humOsc.start();
    } catch {
      // Fail silently on restricted devices
    }
  }

  update(dt, powerOn, isMoving, isSprinting) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Electric hum
    if (this.humGain) {
      const target = powerOn ? 0.014 : 0.0;
      this.humGain.gain.setTargetAtTime(target, now, 0.25);
    }

    // Footsteps
    if (isMoving) {
      this.stepAccum += dt * (isSprinting ? 1.55 : 1.0);
      if (this.stepAccum >= 0.52) {
        this.stepAccum = 0;
        this.playStep(isSprinting ? 0.14 : 0.08);
      }
    } else {
      this.stepAccum = 0.35;
    }

    // Random water drips
    this.dripTimer -= dt;
    if (this.dripTimer <= 0) {
      this.dripTimer = 4 + Math.random() * 9;
      this.playDrip();
    }

    // Distant metallic/wood creaks
    this.creakTimer -= dt;
    if (this.creakTimer <= 0) {
      this.creakTimer = 12 + Math.random() * 18;
      this.playCreak();
    }
  }

  playStep(vol = 0.08) {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 320 + Math.random() * 160;
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now, Math.random() * 0.4, 0.13);
  }

  playDrip() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const f = 850 + Math.random() * 650;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 1.45, now + 0.06);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.025, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playCreak() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    const base = 65 + Math.random() * 50;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.linearRampToValueAtTime(base * 0.72, now + 0.9);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0005, now);
    g.gain.linearRampToValueAtTime(0.022, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 1.0);

    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 1.05);
  }

  playTone(freq, dur = 0.12, vol = 0.08, type = 'sine', endFreq = null) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, now + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  playKeyPickup() {
    this.playTone(980, 0.11, 0.09, 'triangle', 1320);
    setTimeout(() => this.playTone(1320, 0.14, 0.07, 'sine', 1650), 75);
  }

  playUnlock() {
    this.playTone(260, 0.1, 0.12, 'square', 140);
    setTimeout(() => this.playTone(540, 0.16, 0.09, 'triangle', 720), 90);
  }

  playClick() {
    this.playTone(520, 0.04, 0.05, 'square', 300);
  }

  playPowerToggle(on) {
    if (on) this.playTone(120, 0.35, 0.08, 'sawtooth', 320);
    else this.playTone(240, 0.45, 0.1, 'sawtooth', 55);
  }
}
