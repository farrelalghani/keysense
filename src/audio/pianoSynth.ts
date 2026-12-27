import { midiToFrequency } from '../utils/musicTheory';

/**
 * Low-latency Web Audio API Piano Synthesizer
 * Produces a warm electric/acoustic piano tone without requiring external soundfont CDNs.
 */
class PianoSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  private ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.45;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playNote(midi: number, durationSec = 0.9, velocity = 0.75) {
    const ctx = this.ensureContext();
    if (!this.masterGain) return;

    const now = ctx.currentTime;
    const freq = midiToFrequency(midi);

    // Voice gain envelope (percussive piano attack + smooth exponential decay)
    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(velocity * 0.42, now + 0.012);
    voiceGain.gain.exponentialRampToValueAtTime(velocity * 0.16, now + 0.22);
    voiceGain.gain.exponentialRampToValueAtTime(0.0008, now + Math.max(0.35, durationSec + 0.35));

    // Warm brightness filter that rolls off over time like real piano strings
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(8000, freq * 6.5), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(400, freq * 2.1), now + 0.4);

    // Blend fundamental + subtle 2nd and 3rd harmonics
    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);
    const g2 = ctx.createGain();
    g2.gain.value = 0.25;

    const osc3 = ctx.createOscillator();
    osc3.type = 'sine';
    osc3.frequency.setValueAtTime(freq * 3, now);
    const g3 = ctx.createGain();
    g3.gain.value = 0.08;

    osc1.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    osc3.connect(g3);
    g3.connect(filter);

    filter.connect(voiceGain);
    voiceGain.connect(this.masterGain);

    const stopTime = now + Math.max(0.4, durationSec + 0.45);
    osc1.start(now);
    osc2.start(now);
    osc3.start(now);
    osc1.stop(stopTime);
    osc2.stop(stopTime);
    osc3.stop(stopTime);
  }

  public playChord(midis: number[], durationSec = 1.1, velocity = 0.65) {
    midis.forEach((m, idx) => {
      // Gentle 12ms micro-roll for natural pianist touch
      setTimeout(() => this.playNote(m, durationSec, velocity), idx * 12);
    });
  }
}

export const pianoSynth = new PianoSynth();
