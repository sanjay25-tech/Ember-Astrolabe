/* ============================================================
   EMBER ASTROLABE — audio.js
   Procedural Web Audio API sound & fantasy workshop soundtrack.
   ============================================================ */
(function (global) {
  "use strict";

  class AudioEngine {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.musicVolume = 0.55;
      this.sfxVolume = 0.75;
      this.started = false;
      this.musicTimer = null;
      this.fireNode = null;
      this.fireGain = null;
      this.masterGain = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.noteIndex = 0;
      this.stepToggle = false;
    }

    unlock() {
      if (this.ctx) {
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.85;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = this.musicVolume;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.masterGain);

      this.startFurnaceAmbience();
      this.startMusicLoop();
      this.started = true;
    }

    setMuted(muted) {
      this.muted = !!muted;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.85, this.ctx.currentTime, 0.04);
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    setMusicVolume(v) {
      this.musicVolume = Math.max(0, Math.min(1, v));
      if (this.musicGain && this.ctx) {
        this.musicGain.gain.setTargetAtTime(this.musicVolume, this.ctx.currentTime, 0.04);
      }
    }

    setSfxVolume(v) {
      this.sfxVolume = Math.max(0, Math.min(1, v));
      if (this.sfxGain && this.ctx) {
        this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.04);
      }
    }

    startFurnaceAmbience() {
      if (!this.ctx || this.fireNode) return;
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.04 * white) / 1.04;
        lastOut = data[i];
        if (Math.random() < 0.00055) {
          data[i] += (Math.random() * 2 - 1) * 0.45;
        }
      }

      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 320;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.09;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      src.start();

      this.fireNode = src;
      this.fireGain = gain;
    }

    startMusicLoop() {
      if (this.musicTimer) return;
      // Warm D-Dorian fantasy celesta / forge harp arpeggio
      const melody = [
        293.66, 349.23, 440.0, 523.25,
        440.0, 392.0, 349.23, 329.63,
        293.66, 440.0, 587.33, 523.25,
        493.88, 440.0, 392.0, 293.66
      ];
      const shimmer = [
        587.33, 0, 880.0, 0,
        698.46, 0, 659.25, 0,
        587.33, 0, 1046.5, 0,
        880.0, 0, 783.99, 0
      ];
      const bass = [146.83, 146.83, 130.81, 130.81, 116.54, 116.54, 130.81, 146.83];

      this.musicTimer = setInterval(() => {
        if (!this.ctx || this.ctx.state !== "running" || this.muted || this.musicVolume <= 0.001) return;
        const now = this.ctx.currentTime;
        const idx = this.noteIndex % melody.length;
        const freq = melody[idx];

        // Celesta melody
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.06, now + 0.025);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.68);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.72);

        // Starlight shimmer overtone
        const sFreq = shimmer[idx];
        if (sFreq > 0) {
          const sOsc = this.ctx.createOscillator();
          const sG = this.ctx.createGain();
          sOsc.type = "sine";
          sOsc.frequency.setValueAtTime(sFreq, now + 0.14);
          sG.gain.setValueAtTime(0.0001, now + 0.14);
          sG.gain.linearRampToValueAtTime(0.022, now + 0.17);
          sG.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
          sOsc.connect(sG);
          sG.connect(this.musicGain);
          sOsc.start(now + 0.14);
          sOsc.stop(now + 0.66);
        }

        // Warm forge bass pad every 2 beats
        if (this.noteIndex % 2 === 0) {
          const bFreq = bass[(this.noteIndex / 2) % bass.length];
          const bOsc = this.ctx.createOscillator();
          const bG = this.ctx.createGain();
          bOsc.type = "sine";
          bOsc.frequency.setValueAtTime(bFreq, now);
          bG.gain.setValueAtTime(0.0001, now);
          bG.gain.linearRampToValueAtTime(0.08, now + 0.12);
          bG.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);
          bOsc.connect(bG);
          bG.connect(this.musicGain);
          bOsc.start(now);
          bOsc.stop(now + 1.4);
        }

        this.noteIndex++;
      }, 640);
    }

    playTone(freq, endFreq, duration, type = "triangle", volume = 0.14, delay = 0) {
      if (!this.ctx || this.muted || !this.sfxGain) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
      }
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(volume, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + duration + 0.04);
    }

    playClick() {
      this.unlock();
      this.playTone(540, 320, 0.065, "triangle", 0.12);
    }

    playStep() {
      if (!this.ctx || this.muted) return;
      this.stepToggle = !this.stepToggle;
      const base = this.stepToggle ? 128 : 146;
      this.playTone(base, base * 0.62, 0.045, "triangle", 0.065);
    }

    playJump() {
      this.playTone(210, 440, 0.13, "sine", 0.13);
      this.playTone(320, 580, 0.09, "triangle", 0.05, 0.02);
    }

    playLand() {
      this.playTone(118, 56, 0.09, "triangle", 0.1);
    }

    playRingRotate(dir) {
      const start = dir > 0 ? 310 : 370;
      const end = dir > 0 ? 480 : 250;
      this.playTone(start, end, 0.13, "sawtooth", 0.055);
      this.playTone(start * 2, end * 1.9, 0.1, "triangle", 0.09, 0.02);
    }

    playRingAlign() {
      this.playTone(523.25, 523.25, 0.42, "triangle", 0.15, 0);
      this.playTone(659.25, 659.25, 0.48, "triangle", 0.14, 0.08);
      this.playTone(783.99, 783.99, 0.65, "sine", 0.16, 0.16);
      this.playTone(1046.5, 1046.5, 0.72, "sine", 0.09, 0.24);
    }

    playRingMismatch() {
      this.playTone(210, 165, 0.14, "sawtooth", 0.075, 0);
      this.playTone(175, 130, 0.18, "triangle", 0.07, 0.07);
    }

    playTriangulation() {
      const notes = [440, 554.37, 659.25, 880, 1108.73, 1318.51];
      notes.forEach((f, i) => {
        this.playTone(f, f, 0.65, i % 2 === 0 ? "triangle" : "sine", 0.13, i * 0.08);
      });
    }

    playGravityShift() {
      if (!this.ctx || this.muted) return;
      this.playTone(230, 72, 0.48, "sawtooth", 0.11);
      this.playTone(145, 440, 0.34, "sine", 0.12, 0.05);
      this.playTone(560, 240, 0.36, "triangle", 0.09, 0.16);
    }

    playDraftWarn() {
      this.playTone(720, 980, 0.16, "sine", 0.065);
      this.playTone(920, 1120, 0.12, "triangle", 0.04, 0.14);
    }

    playDraftBlast() {
      if (!this.ctx || this.muted || !this.sfxGain) return;
      const len = Math.floor(this.ctx.sampleRate * 0.34);
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.value = 500;
      const g = this.ctx.createGain();
      g.gain.value = 0.14;
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxGain);
      src.start();
    }

    playDamage() {
      this.playTone(190, 66, 0.28, "sawtooth", 0.19);
      this.playTone(135, 50, 0.34, "square", 0.08, 0.04);
    }

    playShardPickup() {
      this.playTone(660, 990, 0.16, "triangle", 0.14);
      this.playTone(990, 1320, 0.24, "sine", 0.13, 0.07);
    }

    playVictory() {
      const notes = [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66];
      notes.forEach((f, i) => {
        this.playTone(f, f, 0.62, "triangle", 0.14, i * 0.11);
      });
    }

    playGameOver() {
      const notes = [293.66, 261.63, 233.08, 196.0];
      notes.forEach((f, i) => {
        this.playTone(f, f * 0.94, 0.62, "sawtooth", 0.09, i * 0.18);
      });
    }
  }

  global.EA_AUDIO = AudioEngine;
})(window);
