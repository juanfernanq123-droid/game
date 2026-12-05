const JUNGLE_BASS = [
  82.41, 82.41, 98.00, 82.41, 110.00, 98.00, 82.41, 73.42,
  82.41, 82.41, 123.47, 110.00, 98.00, 87.31, 73.42, 98.00,
];
const JUNGLE_LEAD = [
  329.63, 0, 392.00, 440.00, 493.88, 0, 440.00, 392.00,
  329.63, 392.00, 523.25, 493.88, 440.00, 392.00, 349.23, 392.00,
];

const BOSS_BASS = [
  65.41, 65.41, 69.30, 65.41, 92.50, 87.31, 69.30, 65.41,
  65.41, 65.41, 98.00, 92.50, 87.31, 77.78, 69.30, 61.74,
];
const BOSS_LEAD = [
  261.63, 277.18, 369.99, 277.18, 392.00, 369.99, 311.13, 277.18,
  523.25, 493.88, 392.00, 369.99, 311.13, 277.18, 261.63, 246.94,
];

export class GameAudioEngine {
  constructor() {
    this.ctx = null;
    this.noiseBuffer = null;
    this.trackMode = 'SILENT'; // 'SILENT' | 'JUNGLE_COMBAT' | 'BOSS_THREAT'
    this.musicEnabled = true;
    this.musicVolume = 0.65;
    this.sfxEnabled = true;
    this.sfxVolume = 0.75;

    this._stepIndex = 0;
    this._barCount = 0;
    this._timerId = null;
    this._nextStepTime = 0;
  }

  _ensureContext() {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this._createNoiseBuffer();
    }
    return this.ctx;
  }

  _createNoiseBuffer() {
    if (!this.ctx || this.noiseBuffer) return;
    const len = this.ctx.sampleRate;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  async unlock() {
    const ctx = this._ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Safari may wait until direct user gesture
      }
    }
    if (!this._timerId) {
      this._nextStepTime = ctx.currentTime + 0.04;
      this._timerId = window.setInterval(() => this._scheduler(), 45);
    }
  }

  setTrackMode(mode) {
    if (this.trackMode === mode) return;
    this.trackMode = mode;
    if (mode !== 'SILENT' && this.ctx && this.ctx.state === 'running') {
      this._nextStepTime = Math.max(this._nextStepTime, this.ctx.currentTime + 0.03);
    }
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') {
      this.ctx.suspend().catch(() => {});
    }
  }

  resumeIfNeeded() {
    if (this.ctx && this.ctx.state === 'suspended' && this.trackMode !== 'SILENT') {
      this.ctx.resume().catch(() => {});
    }
  }

  _scheduler() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (!this.musicEnabled || this.musicVolume <= 0.01 || this.trackMode === 'SILENT') {
      this._nextStepTime = this.ctx.currentTime + 0.05;
      return;
    }

    const isBoss = this.trackMode === 'BOSS_THREAT';
    const stepDur = isBoss ? 0.115 : 0.145;
    const lookAhead = 0.14;

    while (this._nextStepTime < this.ctx.currentTime + lookAhead) {
      this._scheduleMusicStep(this._nextStepTime, stepDur, isBoss, this._stepIndex, this._barCount);
      this._nextStepTime += stepDur;
      this._stepIndex = (this._stepIndex + 1) % 16;
      if (this._stepIndex === 0) this._barCount += 1;
    }
  }

  _scheduleMusicStep(t, dur, isBoss, step, bar) {
    const ctx = this.ctx;
    const mVol = this.musicVolume * 0.28;
    const bassFreq = isBoss ? BOSS_BASS[step] : JUNGLE_BASS[step];
    const leadFreq = isBoss ? BOSS_LEAD[step] : JUNGLE_LEAD[step];

    // Bass
    if (bassFreq > 0) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isBoss ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(bassFreq, t);
      gain.gain.setValueAtTime(mVol * 0.65, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.92);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur);
    }

    // Lead melody
    if (leadFreq > 0 && (isBoss || bar % 2 === 1 || step % 2 === 0)) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(leadFreq, t);
      gain.gain.setValueAtTime(mVol * 0.26, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.85);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + dur * 0.9);

      if (isBoss) {
        const sub = ctx.createOscillator();
        const subG = ctx.createGain();
        sub.type = 'square';
        sub.frequency.setValueAtTime(leadFreq * 1.012, t);
        subG.gain.setValueAtTime(mVol * 0.14, t);
        subG.gain.exponentialRampToValueAtTime(0.001, t + dur * 0.8);
        sub.connect(subG);
        subG.connect(ctx.destination);
        sub.start(t);
        sub.stop(t + dur * 0.85);
      }
    }

    // Percussion
    const kickHit = isBoss ? step % 2 === 0 : step % 4 === 0;
    if (kickHit) {
      const kick = ctx.createOscillator();
      const kGain = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(155, t);
      kick.frequency.exponentialRampToValueAtTime(40, t + 0.075);
      kGain.gain.setValueAtTime(mVol * 0.85, t);
      kGain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      kick.connect(kGain);
      kGain.connect(ctx.destination);
      kick.start(t);
      kick.stop(t + 0.09);
    }

    const snareHit = step === 4 || step === 12 || (isBoss && (step === 6 || step === 14));
    if (snareHit && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 900;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(mVol * 0.42, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      src.start(t);
      src.stop(t + 0.07);
    } else if (step % 2 === 1 && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 4200;
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(mVol * 0.14, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.03);
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(ctx.destination);
      src.start(t);
      src.stop(t + 0.035);
    }
  }

  playSfx(event) {
    if (!this.sfxEnabled || this.sfxVolume <= 0.01) return;
    const ctx = this._ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    const t = ctx.currentTime;
    const vol = this.sfxVolume * 0.36;

    switch (event) {
      case 'SHOOT_PISTOL': {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(780, t);
        osc.frequency.exponentialRampToValueAtTime(120, t + 0.075);
        g.gain.setValueAtTime(vol * 0.55, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.08);
        break;
      }
      case 'SHOOT_MG': {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(620, t);
        osc.frequency.exponentialRampToValueAtTime(160, t + 0.055);
        g.gain.setValueAtTime(vol * 0.42, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.06);
        break;
      }
      case 'SHOOT_PLASMA': {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(980, t);
        osc.frequency.linearRampToValueAtTime(340, t + 0.14);
        g.gain.setValueAtTime(vol * 0.65, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.15);
        break;
      }
      case 'ENEMY_HIT': {
        if (!this.noiseBuffer) break;
        const src = ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol * 0.35, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
        src.connect(g);
        g.connect(ctx.destination);
        src.start(t);
        src.stop(t + 0.065);
        break;
      }
      case 'CAPSULE_PICKUP': {
        const notes = [523.25, 659.25, 783.99];
        notes.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, t + idx * 0.07);
          g.gain.setValueAtTime(vol * 0.5, t + idx * 0.07);
          g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.07 + 0.08);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(t + idx * 0.07);
          osc.stop(t + idx * 0.07 + 0.09);
        });
        break;
      }
      case 'BOSS_ALERT': {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, t);
        osc.frequency.linearRampToValueAtTime(380, t + 0.14);
        osc.frequency.linearRampToValueAtTime(220, t + 0.28);
        osc.frequency.linearRampToValueAtTime(380, t + 0.42);
        osc.frequency.linearRampToValueAtTime(210, t + 0.55);
        g.gain.setValueAtTime(vol * 0.55, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.56);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.57);
        break;
      }
      case 'UPGRADE_PICKED': {
        const notes = [440, 554.37, 659.25, 880];
        notes.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(f, t + idx * 0.075);
          g.gain.setValueAtTime(vol * 0.52, t + idx * 0.075);
          g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.075 + 0.09);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(t + idx * 0.075);
          osc.stop(t + idx * 0.075 + 0.1);
        });
        break;
      }
      case 'UPGRADE_ALARM': {
        const pulses = [
          { t: 0, f1: 680, f2: 960 },
          { t: 0.24, f1: 740, f2: 1080 },
          { t: 0.48, f1: 880, f2: 1280 },
        ];
        for (const p of pulses) {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(p.f1, t + p.t);
          osc.frequency.linearRampToValueAtTime(p.f2, t + p.t + 0.14);
          g.gain.setValueAtTime(vol * 0.48, t + p.t);
          g.gain.exponentialRampToValueAtTime(0.001, t + p.t + 0.18);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(t + p.t);
          osc.stop(t + p.t + 0.19);
        }
        break;
      }
      case 'UPGRADE_READY': {
        const notes = [587.33, 739.99, 880, 1174.66];
        notes.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(f, t + idx * 0.06);
          g.gain.setValueAtTime(vol * 0.45, t + idx * 0.06);
          g.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.06 + 0.14);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(t + idx * 0.06);
          osc.stop(t + idx * 0.06 + 0.15);
        });
        break;
      }
      case 'DYNAMITE_THROW': {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(340, t);
        osc.frequency.exponentialRampToValueAtTime(590, t + 0.08);
        osc.frequency.exponentialRampToValueAtTime(220, t + 0.19);
        g.gain.setValueAtTime(vol * 0.55, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.21);
        break;
      }
      case 'KAMIKAZE_BOOM': {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(160, t);
        osc.frequency.exponentialRampToValueAtTime(34, t + 0.28);
        g.gain.setValueAtTime(vol * 0.72, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.30);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.31);
        break;
      }
    }
  }
}
