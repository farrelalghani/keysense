import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Flame,
  Headphones,
  Mic,
  MicOff,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Hourglass,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import { SONGS, getSongById } from '../data/songs';
import { saveSessionResult } from '../data/storage';
import { pitchDetector, type MicStatus } from '../audio/pitchDetector';
import { pianoSynth } from '../audio/pianoSynth';
import { PracticeEngine } from '../engine/practiceEngine';
import {
  renderFallingNotesCanvas,
  spawnHitParticles,
  type HitParticle,
} from '../engine/canvasRenderer';
import { buildPianoLayout, midiToNoteName } from '../utils/musicTheory';
import type {
  AudioDetectionFrame,
  PracticeLiveStats,
  PracticeMode,
  SessionResult,
} from '../types/music';
import { VirtualPiano } from '../components/VirtualPiano';
import { ResultModal } from '../components/ResultModal';

const TEMPO_OPTIONS = [0.5, 0.75, 1, 1.25] as const;

export const PracticeArenaPage: React.FC = () => {
  const { songId } = useParams<{ songId: string }>();
  const navigate = useNavigate();

  const song = useMemo(() => getSongById(songId ?? '') ?? SONGS[0], [songId]);
  const nextSong = useMemo(() => {
    const idx = SONGS.findIndex((s) => s.id === song.id);
    return idx >= 0 && idx + 1 < SONGS.length ? SONGS[idx + 1] : null;
  }, [song.id]);

  const layout = useMemo(
    () => buildPianoLayout(song.minMidi, song.maxMidi),
    [song.minMidi, song.maxMidi]
  );

  const [mode, setMode] = useState<PracticeMode>('wait_mode');
  const [tempoScale, setTempoScale] = useState<number>(1);
  const [guideSound, setGuideSound] = useState<boolean>(false); // Off by default to prevent echo loop
  const [volume, setVolume] = useState<number>(() => pianoSynth.getVolume());
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [hasStarted, setHasStarted] = useState<boolean>(false);
  const [micStatus, setMicStatus] = useState<MicStatus>(pitchDetector.getStatus());
  const [latestAudio, setLatestAudio] = useState<AudioDetectionFrame | null>(null);
  const [wrongMidis, setWrongMidis] = useState<number[]>([]);
  const [targetMidis, setTargetMidis] = useState<number[]>([]);
  const [result, setResult] = useState<SessionResult | null>(null);
  const [liveStats, setLiveStats] = useState<PracticeLiveStats>({
    score: 0,
    hits: 0,
    misses: 0,
    wrongAttempts: 0,
    streak: 0,
    maxStreak: 0,
    accuracyPct: 100,
    progressPct: 0,
    isWaiting: false,
    waitingLabel: null,
    lastFeedback: null,
  });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<PracticeEngine | null>(null);
  const particlesRef = useRef<HitParticle[]>([]);
  const guideSoundRef = useRef<boolean>(guideSound);
  const wrongTimerRef = useRef<number | null>(null);
  const activeManualKeysRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    guideSoundRef.current = guideSound;
  }, [guideSound]);

  // Initialize PracticeEngine whenever song changes
  useEffect(() => {
    const engine = new PracticeEngine(song, mode, tempoScale, {
      onHit: (note) => {
        const canvas = canvasRef.current;
        if (canvas) {
          const rect = canvas.getBoundingClientRect();
          spawnHitParticles(
            particlesRef.current,
            note.midi,
            layout.byMidi,
            rect.width,
            rect.height,
            '#34d399'
          );
        }
        setWrongMidis([]);
      },
      onWrong: (_expected, detectedMidi) => {
        setWrongMidis([detectedMidi]);
        if (wrongTimerRef.current) window.clearTimeout(wrongTimerRef.current);
        wrongTimerRef.current = window.setTimeout(() => {
          setWrongMidis([]);
        }, 480);
      },
      onGuideTrigger: (note) => {
        if (guideSoundRef.current) {
          pianoSynth.playChord(note.midi, note.durationSec, 0.85);
        }
      },
      onComplete: (sessionRes) => {
        saveSessionResult(sessionRes);
        setResult(sessionRes);
        setIsPlaying(false);
      },
    });

    engineRef.current = engine;
    particlesRef.current = [];
    setResult(null);
    setHasStarted(false);
    setIsPlaying(false);
    setTargetMidis(engine.getTargetMidis());
    setLiveStats(engine.getLiveStats());

    return () => {
      if (wrongTimerRef.current) window.clearTimeout(wrongTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [song]);

  // Sync mode & tempo changes into live engine
  useEffect(() => {
    engineRef.current?.setMode(mode);
  }, [mode]);

  useEffect(() => {
    engineRef.current?.setTempoScale(tempoScale);
  }, [tempoScale]);

  // Subscribe to microphone audio stream
  useEffect(() => {
    const unsubStatus = pitchDetector.subscribeStatus(setMicStatus);
    const unsubFrame = pitchDetector.subscribe((frame) => {
      setLatestAudio(frame);
      const engine = engineRef.current;
      if (!engine || !engine.isPlaying) return;

      if (!frame.note && !frame.chord) {
        engine.notifySilence();
      } else {
        engine.processInput(frame.note, frame.chord);
      }
    });

    return () => {
      unsubStatus();
      unsubFrame();
    };
  }, []);

  // 60 FPS Simulation & Canvas Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();
    let lastHudSync = 0;

    const loop = (now: number) => {
      const deltaSec = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const engine = engineRef.current;
      const canvas = canvasRef.current;

      if (engine) {
        engine.tick(deltaSec);

        if (canvas) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const rect = canvas.getBoundingClientRect();
          const targetW = Math.max(1, Math.floor(rect.width * dpr));
          const targetH = Math.max(1, Math.floor(rect.height * dpr));

          if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
          }

          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.save();
            ctx.scale(dpr, dpr);
            renderFallingNotesCanvas(
              ctx,
              rect.width,
              rect.height,
              {
                notes: engine.notes,
                currentTimeSec: engine.currentTimeSec,
                lookaheadSec: 3.2,
                keyMap: layout.byMidi,
                keys: layout.keys,
                isWaiting: engine.getLiveStats().isWaiting,
                particles: particlesRef.current,
              },
              deltaSec
            );
            ctx.restore();
          }
        }

        // Sync React HUD state at ~15 Hz to keep 60 FPS canvas silky smooth
        if (now - lastHudSync > 65) {
          lastHudSync = now;
          const nextStats = engine.getLiveStats();
          setLiveStats(nextStats);
          setTargetMidis(engine.getTargetMidis());
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [layout]);

  const handlePlayPause = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.isPlaying) {
      engine.pause();
      setIsPlaying(false);
    } else {
      engine.play();
      setHasStarted(true);
      setIsPlaying(true);
    }
  }, []);

  const handleRestart = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.reset();
    particlesRef.current = [];
    setResult(null);
    setWrongMidis([]);
    engine.play();
    setHasStarted(true);
    setIsPlaying(true);
  }, []);

  const handleToggleMic = async () => {
    if (micStatus.isRunning) {
      pitchDetector.stop();
      setLatestAudio(null);
    } else {
      const ok = await pitchDetector.start();
      // Auto-mute guide sound when mic turns on in wait mode to avoid acoustic echo loop
      if (ok && mode === 'wait_mode') {
        setGuideSound(false);
      }
    }
  };

  // Virtual Piano manual click / computer keyboard input (plays synth + feeds engine!)
  const handleManualKeyPress = useCallback((midi: number) => {
    pianoSynth.playNote(midi, 0.85, 0.95);
    activeManualKeysRef.current.add(midi);

    const engine = engineRef.current;
    if (engine && engine.isPlaying) {
      engine.processInput(
        {
          midi,
          name: midiToNoteName(midi),
          pitchClass: ((midi % 12) + 12) % 12,
          octave: Math.floor(midi / 12) - 1,
          frequency: 440 * Math.pow(2, (midi - 69) / 12),
          cents: 0,
          clarity: 1,
        },
        null,
        {
          isManualTap: true,
          manualChordMidis: Array.from(activeManualKeysRef.current),
        }
      );
    }
  }, []);

  const handleManualKeyRelease = useCallback((midi: number) => {
    activeManualKeysRef.current.delete(midi);
    if (activeManualKeysRef.current.size === 0) {
      engineRef.current?.notifySilence();
    }
  }, []);

  const detectedMidis = useMemo(() => {
    if (latestAudio?.note) return [latestAudio.note.midi];
    return [];
  }, [latestAudio]);

  const showRecentFeedback =
    liveStats.lastFeedback &&
    performance.now() - liveStats.lastFeedback.timestamp < 1600;

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#060a14] text-slate-100">
      {/* Top Control Bar */}
      <header className="z-20 shrink-0 border-b border-slate-800/90 bg-[#0a1020]/95 px-3 py-2.5 backdrop-blur sm:px-5">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5">
          {/* Left: Back & Song Info */}
          <div className="flex items-center gap-3">
            <Link
              to="/"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 transition hover:border-slate-700 hover:text-white"
              title="Kembali ke Daftar Lagu"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <h1 className="text-sm font-bold leading-tight text-white sm:text-base">
                {song.title}
              </h1>
              <p className="text-[11px] text-slate-400">
                {song.artist} · {Math.round(song.bpm * tempoScale)} BPM ·{' '}
                {song.keySignature}
              </p>
            </div>
          </div>

          {/* Center: Mode, Tempo, Audio Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Play/Pause & Restart */}
            <button
              type="button"
              onClick={handlePlayPause}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-sky-400"
            >
              {isPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5 fill-current" />
                  Jeda
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5 fill-current" />
                  {hasStarted ? 'Lanjut' : 'Mulai'}
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleRestart}
              title="Ulangi dari awal"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-300 transition hover:bg-slate-800 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>

            {/* Wait Mode Toggle */}
            <button
              type="button"
              onClick={() =>
                setMode((m) => (m === 'wait_mode' ? 'play_along' : 'wait_mode'))
              }
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                mode === 'wait_mode'
                  ? 'border-sky-400/50 bg-sky-500/15 text-sky-300'
                  : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-white'
              }`}
              title="Mode Tunggu berhenti pada setiap nada sampai Anda memainkan nada yang tepat"
            >
              <Hourglass className="h-3.5 w-3.5" />
              {mode === 'wait_mode' ? 'Wait Mode: ON' : 'Play-Along'}
            </button>

            {/* Tempo selector */}
            <div className="hidden items-center rounded-xl border border-slate-800 bg-slate-900 p-0.5 sm:flex">
              {TEMPO_OPTIONS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTempoScale(t)}
                  className={`rounded-lg px-2 py-1 font-mono text-[11px] font-semibold transition ${
                    tempoScale === t
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {Math.round(t * 100)}%
                </button>
              ))}
            </div>

            {/* Guide Sound Toggle */}
            <button
              type="button"
              onClick={() => setGuideSound((g) => !g)}
              title={
                guideSound
                  ? 'Suara Panduan Aktif (Gunakan Headphone saat memakai Mikrofon)'
                  : 'Suara Panduan Mati (Direkomendasikan untuk mikrofon tanpa headphone)'
              }
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                guideSound
                  ? 'border-indigo-400/50 bg-indigo-500/15 text-indigo-200'
                  : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              {guideSound ? (
                <>
                  <Volume2 className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Guide ON</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Guide OFF</span>
                </>
              )}
            </button>

            {/* Piano Volume Slider (0% - 150% Boost) */}
            <div
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-1.5"
              title="Volume Suara Piano (hingga 150% Boost)"
            >
              <Volume2 className="h-3.5 w-3.5 shrink-0 text-sky-400" />
              <input
                type="range"
                min={0}
                max={150}
                step={5}
                value={Math.round(volume * 100)}
                onChange={(e) => {
                  const next = Number(e.target.value) / 100;
                  setVolume(next);
                  pianoSynth.setVolume(next);
                }}
                aria-label="Volume Piano"
                className="h-1.5 w-16 cursor-pointer accent-sky-400 sm:w-20"
              />
              <span className="w-8 text-right font-mono text-[10px] font-semibold text-slate-300">
                {Math.round(volume * 100)}%
              </span>
            </div>

            {/* Mic Toggle */}
            <button
              type="button"
              onClick={handleToggleMic}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                micStatus.isRunning
                  ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-sky-500/50'
              }`}
            >
              {micStatus.isRunning ? (
                <>
                  <Mic className="h-3.5 w-3.5 animate-pulse" />
                  Mic Live
                </>
              ) : (
                <>
                  <MicOff className="h-3.5 w-3.5" />
                  Aktifkan Mic
                </>
              )}
            </button>
          </div>

          {/* Right: Live Score / Accuracy / Streak */}
          <div className="hidden items-center gap-4 lg:flex">
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                Skor
              </div>
              <div className="font-mono text-sm font-bold text-sky-400">
                {liveStats.score.toLocaleString()}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[10px] uppercase tracking-wider text-slate-500">
                Akurasi
              </div>
              <div className="font-mono text-sm font-bold text-emerald-400">
                {liveStats.accuracyPct}%
              </div>
            </div>
            <div className="flex items-center gap-1 rounded-xl border border-amber-500/30 bg-amber-500/10 px-2.5 py-1">
              <Flame className="h-3.5 w-3.5 text-amber-400" />
              <span className="font-mono text-xs font-bold text-amber-300">
                {liveStats.streak}x
              </span>
            </div>
          </div>
        </div>

        {/* Thin Song Progress Bar */}
        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-slate-800/80">
          <div
            className="h-full bg-gradient-to-r from-sky-500 to-emerald-400 transition-all duration-150"
            style={{ width: `${liveStats.progressPct}%` }}
          />
        </div>
      </header>

      {/* Middle Area: 60 FPS Falling Notes Canvas */}
      <div className="relative flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full" />

        {/* Live Feedback HUD Pill (Top Center over Canvas) */}
        <div className="pointer-events-none absolute top-3 right-3 left-3 flex items-start justify-between gap-2">
          {/* Headphone warning if both Mic & Guide Sound are active */}
          <div>
            {micStatus.isRunning && guideSound && (
              <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-950/80 px-3 py-1 text-[11px] font-medium text-amber-200 backdrop-blur">
                <Headphones className="h-3.5 w-3.5" />
                Gunakan headphone agar mic tidak menangkap suara panduan
              </div>
            )}
          </div>

          {/* Center Feedback Toast */}
          <div className="flex flex-col items-center gap-1.5">
            {showRecentFeedback && liveStats.lastFeedback?.type === 'wrong' ? (
              <div className="inline-flex items-center gap-2 rounded-full border border-rose-500/60 bg-rose-950/90 px-4 py-1.5 text-xs font-bold text-rose-200 shadow-lg backdrop-blur">
                <XCircle className="h-4 w-4 text-rose-400" />
                Terdeteksi{' '}
                <span className="font-mono text-white">
                  {liveStats.lastFeedback.detected}
                </span>{' '}
                — Seharusnya{' '}
                <span className="font-mono text-sky-300">
                  {liveStats.lastFeedback.expected}
                </span>
              </div>
            ) : showRecentFeedback && liveStats.lastFeedback?.type === 'hit' ? (
              <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/50 bg-emerald-950/85 px-4 py-1.5 text-xs font-bold text-emerald-200 shadow-lg backdrop-blur">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Tepat! {liveStats.lastFeedback.expected}
              </div>
            ) : liveStats.isWaiting && liveStats.waitingLabel ? (
              <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/50 bg-slate-900/90 px-4 py-1.5 text-xs font-bold text-sky-200 shadow-lg backdrop-blur">
                <span className="h-2 w-2 animate-ping rounded-full bg-sky-400" />
                Tekan sekarang:{' '}
                <span className="font-mono text-white">
                  {liveStats.waitingLabel}
                </span>
              </div>
            ) : null}
          </div>

          {/* Right: Live Mic Detected Pitch Pill */}
          <div className="rounded-xl border border-slate-800/90 bg-slate-950/80 px-3 py-1.5 text-right backdrop-blur">
            <div className="text-[10px] uppercase tracking-wider text-slate-500">
              Mic Terdeteksi
            </div>
            <div className="font-mono text-xs font-bold text-white">
              {latestAudio?.chord
                ? `${latestAudio.chord.shortName} (${latestAudio.note?.name ?? ''})`
                : latestAudio?.note
                ? `${latestAudio.note.name} (${Math.round(latestAudio.note.frequency)} Hz)`
                : micStatus.isRunning
                ? 'Mendengarkan...'
                : 'Mic Mati'}
            </div>
          </div>
        </div>

        {/* Start / Pause Overlay */}
        {!isPlaying && !result && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-[2px]">
            <div className="w-full max-w-md rounded-3xl border border-slate-700/80 bg-slate-900/95 p-6 text-center shadow-2xl">
              <h2 className="text-xl font-extrabold text-white">{song.title}</h2>
              <p className="mt-1 text-xs text-slate-400">
                {mode === 'wait_mode'
                  ? 'Wait Mode aktif — nada akan berhenti dan menunggu Anda menekan tuts yang tepat.'
                  : 'Play-Along aktif — ikuti tempo nada yang jatuh secara real-time.'}
              </p>

              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={handlePlayPause}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-sky-500 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-sky-500/25 transition hover:bg-sky-400"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {hasStarted ? 'Lanjutkan Latihan' : 'Mulai Latihan'}
                </button>

                {!micStatus.isRunning && (
                  <button
                    type="button"
                    onClick={handleToggleMic}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/15 py-2.5 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25"
                  >
                    <Mic className="h-4 w-4" />
                    Aktifkan Mikrofon untuk Piano Fisik
                  </button>
                )}
              </div>

              <p className="mt-4 text-[11px] text-slate-500">
                Tip: Anda juga bisa klik tuts virtual di bawah atau gunakan keyboard
                komputer (<span className="font-mono text-slate-300">A–K</span> untuk
                C4–C5).
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Area: Pixel-Aligned Virtual Piano Keyboard */}
      <div className="shrink-0 bg-slate-950">
        <VirtualPiano
          startMidi={song.minMidi}
          endMidi={song.maxMidi}
          targetMidis={targetMidis}
          detectedMidis={detectedMidis}
          wrongMidis={wrongMidis}
          showLabels
          interactive
          enableComputerKeyboard
          heightClass="h-36 sm:h-44 md:h-48"
          onKeyPress={handleManualKeyPress}
          onKeyRelease={handleManualKeyRelease}
        />
      </div>

      {/* End-of-Session Result Modal */}
      {result && (
        <ResultModal
          result={result}
          hasNextSong={nextSong !== null}
          onReplay={handleRestart}
          onNextSong={() => {
            if (nextSong) navigate(`/play/${nextSong.id}`);
          }}
          onBackToLibrary={() => navigate('/')}
        />
      )}
    </div>
  );
};
