import type { AudioDetectionFrame, DetectedChord, DetectedNote } from '../types/music';
import { frequencyToNoteInfo } from '../utils/musicTheory';
import { detectChordFromSpectrum } from './chordDetector';

export type PitchListener = (frame: AudioDetectionFrame) => void;

export interface MicStatus {
  isRunning: boolean;
  permissionState: 'idle' | 'granted' | 'denied' | 'error';
  errorMessage: string | null;
  sampleRate: number;
  noiseGate: number;
}

/**
 * KeySense Acoustic Pitch & Chord Detector Engine
 * Pipeline:
 * Microphone -> High-Pass (27.5 Hz) -> Low-Pass (4186 Hz)
 *   ├─> AudioWorkletNode (YIN monophonic pitch + noise gate + debounce)
 *   └─> AnalyserNode (8192-pt FFT Chromagram chord detection + waveform visualizer)
 */
class PitchDetectorEngine {
  private audioCtx: AudioContext | null = null;
  private stream: MediaStream | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private highPassFilter: BiquadFilterNode | null = null;
  private lowPassFilter: BiquadFilterNode | null = null;
  private workletNode: AudioWorkletNode | null = null;
  private analyserNode: AnalyserNode | null = null;
  private freqBuffer: Float32Array<ArrayBuffer> | null = null;
  private timeBuffer: Float32Array<ArrayBuffer> | null = null;

  private listeners = new Set<PitchListener>();
  private statusListeners = new Set<(status: MicStatus) => void>();

  private lastChord: DetectedChord | null = null;
  private lastChordCheckTs = 0;
  private fallbackRafId: number | null = null;

  private status: MicStatus = {
    isRunning: false,
    permissionState: 'idle',
    errorMessage: null,
    sampleRate: 44100,
    noiseGate: 0.015,
  };

  public getStatus(): MicStatus {
    return { ...this.status };
  }

  public subscribe(listener: PitchListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public subscribeStatus(listener: (status: MicStatus) => void): () => void {
    this.statusListeners.add(listener);
    listener(this.getStatus());
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  private emitStatus() {
    const snap = this.getStatus();
    this.statusListeners.forEach((cb) => cb(snap));
  }

  private emitFrame(frame: AudioDetectionFrame) {
    this.listeners.forEach((cb) => cb(frame));
  }

  public setNoiseGate(threshold: number) {
    const clamped = Math.max(0.002, Math.min(0.15, threshold));
    this.status.noiseGate = clamped;
    if (this.workletNode) {
      this.workletNode.port.postMessage({ noiseGate: clamped });
    }
    this.emitStatus();
  }

  public getWaveformSnapshot(): Float32Array | null {
    if (!this.analyserNode || !this.timeBuffer) return null;
    this.analyserNode.getFloatTimeDomainData(this.timeBuffer);
    return this.timeBuffer;
  }

  public getSpectrumSnapshot(): Float32Array | null {
    if (!this.analyserNode || !this.freqBuffer) return null;
    this.analyserNode.getFloatFrequencyData(this.freqBuffer);
    return this.freqBuffer;
  }

  public async start(): Promise<boolean> {
    if (this.status.isRunning && this.audioCtx?.state === 'running') {
      return true;
    }

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error(
          'Browser tidak mendukung akses mikrofon (WebRTC/getUserMedia). Pastikan mengakses via HTTPS atau localhost.'
        );
      }

      // Disable voice DSP (AGC/NS/AEC) because browsers filter out sustained piano tones!
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
          channelCount: 1,
        },
        video: false,
      });

      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.audioCtx = new AudioCtx({ latencyHint: 'interactive' });
      if (this.audioCtx.state === 'suspended') {
        await this.audioCtx.resume();
      }

      this.sourceNode = this.audioCtx.createMediaStreamSource(this.stream);

      // Piano 88-key bandpass range: 27.5 Hz (A0) to 4186 Hz (C8)
      this.highPassFilter = this.audioCtx.createBiquadFilter();
      this.highPassFilter.type = 'highpass';
      this.highPassFilter.frequency.value = 27.5;
      this.highPassFilter.Q.value = 0.707;

      this.lowPassFilter = this.audioCtx.createBiquadFilter();
      this.lowPassFilter.type = 'lowpass';
      this.lowPassFilter.frequency.value = 4186;
      this.lowPassFilter.Q.value = 0.707;

      this.analyserNode = this.audioCtx.createAnalyser();
      this.analyserNode.fftSize = 8192;
      this.analyserNode.smoothingTimeConstant = 0.65;

      this.freqBuffer = new Float32Array(this.analyserNode.frequencyBinCount);
      this.timeBuffer = new Float32Array(2048);

      this.sourceNode.connect(this.highPassFilter);
      this.highPassFilter.connect(this.lowPassFilter);
      this.lowPassFilter.connect(this.analyserNode);

      // Prefer AudioWorklet background thread; gracefully fall back if unavailable
      let workletLoaded = false;
      if (this.audioCtx.audioWorklet) {
        try {
          await this.audioCtx.audioWorklet.addModule('/audio/pitch-processor.js');
          this.workletNode = new AudioWorkletNode(this.audioCtx, 'pitch-processor');
          this.workletNode.port.postMessage({ noiseGate: this.status.noiseGate });

          this.workletNode.port.onmessage = (event) => {
            const { frequency, clarity, rms } = event.data as {
              frequency: number | null;
              clarity: number;
              rms: number;
            };
            this.handleDetection(frequency, clarity, rms);
          };

          this.lowPassFilter.connect(this.workletNode);
          // Connect silently to destination so audio graph pulls samples on all browsers
          const silentGain = this.audioCtx.createGain();
          silentGain.gain.value = 0;
          this.workletNode.connect(silentGain);
          silentGain.connect(this.audioCtx.destination);
          workletLoaded = true;
        } catch (err) {
          console.warn('AudioWorklet load failed, switching to Analyser fallback:', err);
        }
      }

      if (!workletLoaded) {
        this.startAnalyserFallbackLoop();
      }

      this.status = {
        ...this.status,
        isRunning: true,
        permissionState: 'granted',
        errorMessage: null,
        sampleRate: this.audioCtx.sampleRate,
      };
      this.emitStatus();
      return true;
    } catch (err) {
      const msg =
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Izin mikrofon ditolak. Aktifkan izin mikrofon di pengaturan browser Anda.'
          : err instanceof Error
          ? err.message
          : 'Gagal mengakses mikrofon.';

      this.status = {
        ...this.status,
        isRunning: false,
        permissionState:
          err instanceof DOMException && err.name === 'NotAllowedError'
            ? 'denied'
            : 'error',
        errorMessage: msg,
      };
      this.emitStatus();
      return false;
    }
  }

  private handleDetection(frequency: number | null, clarity: number, rms: number) {
    const now = performance.now();

    let note: DetectedNote | null = null;
    if (frequency && frequency >= 27.5 && frequency <= 4186.01 && clarity >= 0.72) {
      const info = frequencyToNoteInfo(frequency);
      note = {
        ...info,
        frequency,
        clarity,
      };
    }

    // Run Chromagram chord detection every ~45ms when audio is above noise gate
    if (
      this.analyserNode &&
      this.freqBuffer &&
      this.audioCtx &&
      now - this.lastChordCheckTs > 45
    ) {
      this.lastChordCheckTs = now;
      if (rms >= this.status.noiseGate * 1.15) {
        this.analyserNode.getFloatFrequencyData(this.freqBuffer);
        this.lastChord = detectChordFromSpectrum(
          this.freqBuffer,
          this.audioCtx.sampleRate,
          this.analyserNode.fftSize
        );
      } else {
        this.lastChord = null;
      }
    }

    const levelPct = Math.min(100, Math.round(Math.sqrt(rms) * 260));

    this.emitFrame({
      note,
      chord: this.lastChord,
      rms,
      levelPct,
      timestamp: now,
    });
  }

  /**
   * Main-thread YIN fallback if AudioWorklet is unavailable in an environment.
   */
  private startAnalyserFallbackLoop() {
    const loop = () => {
      if (!this.analyserNode || !this.timeBuffer || !this.audioCtx) return;
      this.analyserNode.getFloatTimeDomainData(this.timeBuffer);

      let sumSq = 0;
      for (let i = 0; i < this.timeBuffer.length; i++) {
        sumSq += this.timeBuffer[i] * this.timeBuffer[i];
      }
      const rms = Math.sqrt(sumSq / this.timeBuffer.length);

      if (rms >= this.status.noiseGate) {
        const res = simpleYIN(this.timeBuffer, this.audioCtx.sampleRate);
        this.handleDetection(res?.frequency ?? null, res?.clarity ?? 0, rms);
      } else {
        this.handleDetection(null, 0, rms);
      }

      this.fallbackRafId = requestAnimationFrame(loop);
    };
    this.fallbackRafId = requestAnimationFrame(loop);
  }

  public stop() {
    if (this.fallbackRafId !== null) {
      cancelAnimationFrame(this.fallbackRafId);
      this.fallbackRafId = null;
    }

    try {
      this.workletNode?.disconnect();
      this.analyserNode?.disconnect();
      this.lowPassFilter?.disconnect();
      this.highPassFilter?.disconnect();
      this.sourceNode?.disconnect();
    } catch {
      // Ignore already disconnected nodes
    }

    this.stream?.getTracks().forEach((t) => t.stop());
    this.audioCtx?.close().catch(() => {});

    this.workletNode = null;
    this.analyserNode = null;
    this.lowPassFilter = null;
    this.highPassFilter = null;
    this.sourceNode = null;
    this.stream = null;
    this.audioCtx = null;
    this.lastChord = null;

    this.status = {
      ...this.status,
      isRunning: false,
    };
    this.emitStatus();
  }
}

function simpleYIN(
  buf: Float32Array,
  sr: number
): { frequency: number; clarity: number } | null {
  const halfLen = buf.length >> 1;
  const minTau = Math.max(2, Math.floor(sr / 4186));
  const maxTau = Math.min(halfLen - 1, Math.floor(sr / 27.5));
  const yin = new Float32Array(maxTau + 1);

  for (let tau = 1; tau <= maxTau; tau++) {
    let sum = 0;
    for (let i = 0; i < halfLen; i++) {
      const d = buf[i] - buf[i + tau];
      sum += d * d;
    }
    yin[tau] = sum;
  }

  yin[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= maxTau; tau++) {
    running += yin[tau];
    yin[tau] = running > 0 ? (yin[tau] * tau) / running : 1;
  }

  let tauEst = -1;
  for (let tau = minTau; tau <= maxTau; tau++) {
    if (yin[tau] < 0.14) {
      while (tau + 1 <= maxTau && yin[tau + 1] < yin[tau]) tau++;
      tauEst = tau;
      break;
    }
  }
  if (tauEst === -1) return null;
  return {
    frequency: sr / tauEst,
    clarity: Math.max(0, Math.min(1, 1 - yin[tauEst])),
  };
}

export const pitchDetector = new PitchDetectorEngine();
