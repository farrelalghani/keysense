import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Mic,
  MicOff,
  Volume2,
  Sliders,
  AlertCircle,
  Play,
} from 'lucide-react';
import { pitchDetector, type MicStatus } from '../audio/pitchDetector';
import { pianoSynth } from '../audio/pianoSynth';
import { isMicCalibrated, setMicCalibrated } from '../data/storage';
import type { AudioDetectionFrame } from '../types/music';
import { TunerGauge } from '../components/TunerGauge';
import { VirtualPiano } from '../components/VirtualPiano';

const TARGET_CALIBRATION_MIDI = 60; // C4

export const MicSetupPage: React.FC = () => {
  const [micStatus, setMicStatus] = useState<MicStatus>(pitchDetector.getStatus());
  const [frame, setFrame] = useState<AudioDetectionFrame | null>(null);
  const [calibrated, setCalibrated] = useState<boolean>(isMicCalibrated());
  const [c4HoldMs, setC4HoldMs] = useState<number>(0);

  const waveCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastC4TsRef = useRef<number | null>(null);

  useEffect(() => {
    const unsubStatus = pitchDetector.subscribeStatus(setMicStatus);
    const unsubFrame = pitchDetector.subscribe((incoming) => {
      setFrame(incoming);

      // Check C4 calibration hold (detect C4 steadily for ~250ms)
      if (incoming.note && incoming.note.midi === TARGET_CALIBRATION_MIDI) {
        const now = performance.now();
        if (lastC4TsRef.current === null) {
          lastC4TsRef.current = now;
        }
        const elapsed = now - lastC4TsRef.current;
        setC4HoldMs(Math.min(300, elapsed));
        if (elapsed >= 250) {
          setCalibrated(true);
          setMicCalibrated(true);
        }
      } else {
        lastC4TsRef.current = null;
        setC4HoldMs(0);
      }
    });

    return () => {
      unsubStatus();
      unsubFrame();
    };
  }, []);

  // 60 FPS Oscilloscope waveform visualizer
  useEffect(() => {
    let rafId = 0;
    const draw = () => {
      const canvas = waveCanvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          // Center baseline
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.15)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(0, h / 2);
          ctx.lineTo(w, h / 2);
          ctx.stroke();

          const samples = pitchDetector.getWaveformSnapshot();
          if (samples && micStatus.isRunning) {
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2;
            ctx.beginPath();
            const step = Math.max(1, Math.floor(samples.length / w));
            let x = 0;
            for (let i = 0; i < samples.length; i += step) {
              const v = samples[i];
              const y = h / 2 + v * (h * 1.6);
              if (x === 0) ctx.moveTo(x, y);
              else ctx.lineTo(x, y);
              x += 1;
              if (x > w) break;
            }
            ctx.stroke();
          }
        }
      }
      rafId = requestAnimationFrame(draw);
    };
    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [micStatus.isRunning]);

  const handleToggleMic = async () => {
    if (micStatus.isRunning) {
      pitchDetector.stop();
      setFrame(null);
    } else {
      await pitchDetector.start();
    }
  };

  const detectedMidis = frame?.note ? [frame.note.midi] : [];
  const levelPct = frame?.levelPct ?? 0;

  return (
    <div className="min-h-screen bg-[#080c18] text-slate-100">
      <header className="border-b border-slate-800/80 bg-[#080c18]/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 transition hover:border-slate-700 hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Daftar Lagu
          </Link>
          <h1 className="text-sm font-bold text-white sm:text-base">
            Kalibrasi &amp; Tes Mikrofon
          </h1>
          <div className="w-24" />
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Column: Controls, Gain Meter, Visualizer & C4 Calibration */}
          <div className="flex flex-col gap-5 lg:col-span-7">
            {/* Mic Activation Card */}
            <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-base font-bold text-white">
                    1. Aktifkan Mikrofon Perangkat
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Letakkan HP/Laptop dekat piano atau speaker keyboard Anda.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleToggleMic}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${
                    micStatus.isRunning
                      ? 'border border-rose-500/40 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                      : 'bg-sky-500 text-slate-950 shadow-lg shadow-sky-500/25 hover:bg-sky-400'
                  }`}
                >
                  {micStatus.isRunning ? (
                    <>
                      <MicOff className="h-4 w-4" />
                      Matikan Mikrofon
                    </>
                  ) : (
                    <>
                      <Mic className="h-4 w-4" />
                      Izinkan &amp; Mulai Mikrofon
                    </>
                  )}
                </button>
              </div>

              {micStatus.errorMessage && (
                <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <span>{micStatus.errorMessage}</span>
                </div>
              )}

              {/* Input Gain Meter */}
              <div className="mt-5">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-400">
                    Level Input Audio (Gain)
                  </span>
                  <span className="font-mono text-slate-300">{levelPct}%</span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-slate-950 border border-slate-800">
                  <div
                    className={`h-full transition-all duration-75 ${
                      levelPct > 85
                        ? 'bg-rose-500'
                        : levelPct > 25
                        ? 'bg-emerald-400'
                        : 'bg-sky-500'
                    }`}
                    style={{ width: `${levelPct}%` }}
                  />
                </div>
              </div>

              {/* Waveform Visualizer */}
              <div className="mt-4 overflow-hidden rounded-xl border border-slate-800 bg-slate-950/80 p-2">
                <canvas
                  ref={waveCanvasRef}
                  width={560}
                  height={84}
                  className="h-20 w-full"
                />
              </div>

              {/* Noise Gate Slider */}
              <div className="mt-4 rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
                    <Sliders className="h-3.5 w-3.5 text-sky-400" />
                    Noise Gate (Filter Kebisingan Ruangan)
                  </span>
                  <span className="font-mono text-sky-300">
                    {(micStatus.noiseGate * 1000).toFixed(0)} mV
                  </span>
                </div>
                <input
                  type="range"
                  min={0.004}
                  max={0.08}
                  step={0.002}
                  value={micStatus.noiseGate}
                  onChange={(e) =>
                    pitchDetector.setNoiseGate(parseFloat(e.target.value))
                  }
                  className="mt-2 w-full accent-sky-500"
                />
                <div className="mt-1 flex justify-between text-[10px] text-slate-500">
                  <span>Lebih Sensitif (Ruang Sunyi)</span>
                  <span>Redam Kebisingan (Ruang Ramai)</span>
                </div>
              </div>
            </div>

            {/* Step 2: C4 Calibration Test */}
            <div
              className={`rounded-2xl border p-5 transition ${
                calibrated
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : 'border-slate-800 bg-slate-900/70'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-bold text-white">
                    {calibrated ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                    ) : (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-500/20 text-xs font-bold text-sky-300">
                        2
                      </span>
                    )}
                    Uji Deteksi Nada C4 (Middle C)
                  </h2>
                  <p className="mt-1 text-xs text-slate-300">
                    {calibrated
                      ? 'Kalibrasi berhasil! Mikrofon Anda menangkap suara piano dengan jernih.'
                      : 'Tekan tuts C4 (261.6 Hz) pada piano/keyboard fisik Anda hingga indikator penuh.'}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => pianoSynth.playNote(TARGET_CALIBRATION_MIDI, 1.0)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
                >
                  <Volume2 className="h-3.5 w-3.5 text-sky-400" />
                  Dengar Nada C4
                </button>
              </div>

              {!calibrated && (
                <div className="mt-3.5 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-75"
                    style={{ width: `${Math.min(100, (c4HoldMs / 250) * 100)}%` }}
                  />
                </div>
              )}

              {calibrated && (
                <div className="mt-4 flex flex-wrap gap-2.5">
                  <Link
                    to="/play/twinkle-twinkle"
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-400 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-300"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    Mulai Latihan Sekarang
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setCalibrated(false);
                      setMicCalibrated(false);
                    }}
                    className="rounded-xl border border-slate-700 px-3.5 py-2.5 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                  >
                    Ulangi Tes C4
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Live Tuner Gauge */}
          <div className="flex flex-col gap-4 lg:col-span-5">
            <TunerGauge
              note={frame?.note ?? null}
              chord={frame?.chord ?? null}
              targetNoteName="C4"
            />

            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 text-xs leading-relaxed text-slate-400">
              <strong className="text-slate-200">Tips Akurasi Terbaik:</strong>
              <ul className="mt-2 list-disc space-y-1 pl-4">
                <li>
                  Gunakan <span className="text-sky-300">Headphone</span> jika ingin
                  menyalakan suara panduan agar tidak terjadi echo loop.
                </li>
                <li>
                  Pipeline audio otomatis memfilter frekuensi di luar rentang piano
                  88-tuts (<span className="font-mono">27.5 Hz – 4186 Hz</span>).
                </li>
                <li>
                  Coba tekan akor <span className="font-mono text-indigo-300">C-E-G</span>{' '}
                  secara bersamaan untuk menguji detektor akor Chromagram!
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Live Virtual Piano Preview */}
        <section className="mt-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-300">
              Visualisasi Tuts Real-Time (Biru = Target C4, Hijau = Terdeteksi)
            </span>
            <span className="text-[11px] text-slate-500">
              Klik tuts untuk mendengar bunyi referensi
            </span>
          </div>
          <VirtualPiano
            startMidi={48}
            endMidi={72}
            targetMidis={calibrated ? [] : [TARGET_CALIBRATION_MIDI]}
            detectedMidis={detectedMidis}
            heightClass="h-32 sm:h-36"
            onKeyPress={(midi) => pianoSynth.playNote(midi, 0.8)}
          />
        </section>
      </main>
    </div>
  );
};
