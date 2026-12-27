/**
 * KeySense Real-Time YIN Pitch Detector AudioWorkletProcessor
 * Runs off the main thread for <50ms acoustic latency.
 * Piano 88-key range: 27.5 Hz (A0) to 4186.01 Hz (C8)
 */
class PitchProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.bufferSize = 2048;
    this.hopSize = 512; // ~11.6ms at 44.1kHz
    this.buffer = new Float32Array(this.bufferSize);
    this.writeIndex = 0;
    this.samplesSinceLastRun = 0;

    // Configurable parameters
    this.noiseGateThreshold = 0.015;
    this.yinThreshold = 0.14;
    this.minFreq = 27.5;
    this.maxFreq = 4186.01;

    // Note stabilization buffer (debounce ~30-45ms)
    this.lastMidi = null;
    this.stableCount = 0;
    this.requiredStableFrames = 2;

    this.port.onmessage = (event) => {
      const data = event.data;
      if (!data) return;
      if (typeof data.noiseGate === 'number') {
        this.noiseGateThreshold = data.noiseGate;
      }
      if (typeof data.yinThreshold === 'number') {
        this.yinThreshold = data.yinThreshold;
      }
    };
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;

    const channelData = input[0];
    for (let i = 0; i < channelData.length; i++) {
      this.buffer[this.writeIndex] = channelData[i];
      this.writeIndex = (this.writeIndex + 1) % this.bufferSize;
    }

    this.samplesSinceLastRun += channelData.length;
    if (this.samplesSinceLastRun >= this.hopSize) {
      this.samplesSinceLastRun = 0;
      this.analyzeWindow();
    }

    return true;
  }

  analyzeWindow() {
    // Copy circular buffer into contiguous time-ordered frame
    const frame = new Float32Array(this.bufferSize);
    let sumSq = 0;
    for (let i = 0; i < this.bufferSize; i++) {
      const sample = this.buffer[(this.writeIndex + i) % this.bufferSize];
      frame[i] = sample;
      sumSq += sample * sample;
    }

    const rms = Math.sqrt(sumSq / this.bufferSize);

    if (rms < this.noiseGateThreshold) {
      this.lastMidi = null;
      this.stableCount = 0;
      this.port.postMessage({
        type: 'pitch',
        frequency: null,
        clarity: 0,
        rms,
      });
      return;
    }

    const result = this.detectYIN(frame, sampleRate);
    if (!result) {
      this.port.postMessage({
        type: 'pitch',
        frequency: null,
        clarity: 0,
        rms,
      });
      return;
    }

    // Stabilize detected MIDI note to suppress transient harmonics / key thumps
    const midi = Math.round(69 + 12 * Math.log2(result.frequency / 440));
    if (midi === this.lastMidi) {
      this.stableCount++;
    } else {
      this.lastMidi = midi;
      this.stableCount = 1;
    }

    if (this.stableCount >= this.requiredStableFrames) {
      this.port.postMessage({
        type: 'pitch',
        frequency: result.frequency,
        clarity: result.clarity,
        rms,
      });
    } else {
      this.port.postMessage({
        type: 'pitch',
        frequency: null,
        clarity: 0,
        rms,
      });
    }
  }

  /**
   * YIN fundamental frequency estimator with parabolic interpolation.
   */
  detectYIN(buf, sr) {
    const halfLen = buf.length >> 1;
    const minTau = Math.max(2, Math.floor(sr / this.maxFreq));
    const maxTau = Math.min(halfLen - 1, Math.floor(sr / this.minFreq));

    if (minTau >= maxTau) return null;

    const yinBuffer = new Float32Array(maxTau + 1);

    // Step 1: Difference function
    for (let tau = 1; tau <= maxTau; tau++) {
      let sum = 0;
      for (let i = 0; i < halfLen; i++) {
        const delta = buf[i] - buf[i + tau];
        sum += delta * delta;
      }
      yinBuffer[tau] = sum;
    }

    // Step 2: Cumulative mean normalized difference function (CMNDF)
    yinBuffer[0] = 1;
    let runningSum = 0;
    for (let tau = 1; tau <= maxTau; tau++) {
      runningSum += yinBuffer[tau];
      yinBuffer[tau] = runningSum > 0 ? (yinBuffer[tau] * tau) / runningSum : 1;
    }

    // Step 3: Absolute threshold search
    let tauEstimate = -1;
    for (let tau = minTau; tau <= maxTau; tau++) {
      if (yinBuffer[tau] < this.yinThreshold) {
        while (tau + 1 <= maxTau && yinBuffer[tau + 1] < yinBuffer[tau]) {
          tau++;
        }
        tauEstimate = tau;
        break;
      }
    }

    if (tauEstimate === -1) return null;

    // Step 4: Parabolic interpolation for sub-sample precision
    let betterTau = tauEstimate;
    if (tauEstimate > 1 && tauEstimate < maxTau) {
      const s0 = yinBuffer[tauEstimate - 1];
      const s1 = yinBuffer[tauEstimate];
      const s2 = yinBuffer[tauEstimate + 1];
      const denom = 2 * (2 * s1 - s2 - s0);
      if (Math.abs(denom) > 1e-8) {
        betterTau = tauEstimate + (s2 - s0) / denom;
      }
    }

    const frequency = sr / betterTau;
    if (frequency < this.minFreq || frequency > this.maxFreq) return null;

    const clarity = Math.max(0, Math.min(1, 1 - yinBuffer[tauEstimate]));
    return { frequency, clarity };
  }
}

registerProcessor('pitch-processor', PitchProcessor);
