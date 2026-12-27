import React, { useEffect, useMemo, useState } from 'react';
import { buildPianoLayout, midiToNoteName } from '../utils/musicTheory';

export interface VirtualPianoProps {
  startMidi: number;
  endMidi: number;
  /** Target notes that should be played now (highlighted Blue) */
  targetMidis?: number[];
  /** Currently detected notes from Mic or Keyboard */
  detectedMidis?: number[];
  /** Wrong notes currently being pressed (highlighted Red) */
  wrongMidis?: number[];
  /** Show C4 / D4 labels on keys */
  showLabels?: boolean;
  /** Allow playing via mouse/touch/computer keyboard */
  interactive?: boolean;
  /** Optional computer keyboard shortcut mapping for C4..C5 */
  enableComputerKeyboard?: boolean;
  onKeyPress?: (midi: number) => void;
  onKeyRelease?: (midi: number) => void;
  heightClass?: string;
}

// Computer keyboard -> MIDI mapping centered on Middle C (C4 = 60)
const KEYBOARD_MIDI_MAP: Record<string, number> = {
  a: 60, // C4
  w: 61, // C#4
  s: 62, // D4
  e: 63, // D#4
  d: 64, // E4
  f: 65, // F4
  t: 66, // F#4
  g: 67, // G4
  y: 68, // G#4
  h: 69, // A4
  u: 70, // A#4
  j: 71, // B4
  k: 72, // C5
  o: 73, // C#5
  l: 74, // D5
  p: 75, // D#5
  ';': 76, // E5
};

export const VirtualPiano: React.FC<VirtualPianoProps> = ({
  startMidi,
  endMidi,
  targetMidis = [],
  detectedMidis = [],
  wrongMidis = [],
  showLabels = true,
  interactive = true,
  enableComputerKeyboard = true,
  onKeyPress,
  onKeyRelease,
  heightClass = 'h-40 sm:h-48',
}) => {
  const layout = useMemo(
    () => buildPianoLayout(startMidi, endMidi),
    [startMidi, endMidi]
  );

  const [pressedManual, setPressedManual] = useState<Set<number>>(new Set());

  const targetSet = useMemo(() => new Set(targetMidis), [targetMidis]);
  const detectedSet = useMemo(() => new Set(detectedMidis), [detectedMidis]);
  const wrongSet = useMemo(() => new Set(wrongMidis), [wrongMidis]);

  useEffect(() => {
    if (!interactive || !enableComputerKeyboard) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      const midi = KEYBOARD_MIDI_MAP[e.key.toLowerCase()];
      if (midi !== undefined && midi >= startMidi && midi <= endMidi) {
        setPressedManual((prev) => new Set(prev).add(midi));
        onKeyPress?.(midi);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const midi = KEYBOARD_MIDI_MAP[e.key.toLowerCase()];
      if (midi !== undefined) {
        setPressedManual((prev) => {
          const next = new Set(prev);
          next.delete(midi);
          return next;
        });
        onKeyRelease?.(midi);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [interactive, enableComputerKeyboard, startMidi, endMidi, onKeyPress, onKeyRelease]);

  const whiteKeys = useMemo(
    () => layout.keys.filter((k) => !k.isBlack),
    [layout.keys]
  );
  const blackKeys = useMemo(
    () => layout.keys.filter((k) => k.isBlack),
    [layout.keys]
  );

  const handlePointerDown = (midi: number, e: React.PointerEvent) => {
    if (!interactive) return;
    e.preventDefault();
    setPressedManual((prev) => new Set(prev).add(midi));
    onKeyPress?.(midi);
  };

  const handlePointerUp = (midi: number) => {
    if (!interactive) return;
    setPressedManual((prev) => {
      if (!prev.has(midi)) return prev;
      const next = new Set(prev);
      next.delete(midi);
      return next;
    });
    onKeyRelease?.(midi);
  };

  const getKeyVisualState = (midi: number) => {
    const isWrong = wrongSet.has(midi);
    const isDetected = detectedSet.has(midi) || pressedManual.has(midi);
    const isTarget = targetSet.has(midi);
    const isCorrectHit = isDetected && isTarget && !isWrong;
    return { isWrong, isDetected, isTarget, isCorrectHit };
  };

  return (
    <div
      className={`relative w-full select-none overflow-hidden rounded-b-2xl border-t-2 border-slate-700/80 bg-slate-950 shadow-2xl ${heightClass}`}
      style={{ touchAction: 'none' }}
    >
      {/* White Keys */}
      {whiteKeys.map((key) => {
        const { isWrong, isDetected, isTarget, isCorrectHit } = getKeyVisualState(
          key.midi
        );

        let bgClass =
          'bg-gradient-to-b from-slate-100 via-white to-slate-200 hover:from-white hover:to-slate-100 text-slate-500';
        if (isWrong) {
          bgClass =
            'bg-gradient-to-b from-rose-400 to-rose-600 text-white shadow-[inset_0_-4px_12px_rgba(136,19,55,0.5)]';
        } else if (isCorrectHit || (isDetected && !isWrong)) {
          bgClass =
            'bg-gradient-to-b from-emerald-300 to-emerald-500 text-emerald-950 shadow-[inset_0_-4px_12px_rgba(6,78,59,0.4)]';
        } else if (isTarget) {
          bgClass =
            'bg-gradient-to-b from-sky-200 via-sky-400 to-sky-500 text-sky-950 shadow-[inset_0_-4px_14px_rgba(3,105,161,0.45)]';
        }

        const isMiddleC = key.midi === 60;

        return (
          <button
            key={key.midi}
            type="button"
            aria-label={`Piano key ${key.name}`}
            onPointerDown={(e) => handlePointerDown(key.midi, e)}
            onPointerUp={() => handlePointerUp(key.midi)}
            onPointerLeave={() => handlePointerUp(key.midi)}
            style={{
              left: `${key.xNorm * 100}%`,
              width: `${key.widthNorm * 100}%`,
            }}
            className={`absolute top-0 bottom-0 flex flex-col items-center justify-end border-r border-slate-300/90 pb-2 transition-colors duration-75 ${bgClass} ${
              isDetected ? 'translate-y-[2px]' : ''
            }`}
          >
            {isTarget && !isDetected && (
              <span className="mb-1.5 h-2.5 w-2.5 animate-pulse rounded-full bg-white shadow" />
            )}
            {showLabels && (
              <span
                className={`text-[10px] sm:text-xs font-bold tracking-tight ${
                  isMiddleC && !isTarget && !isDetected && !isWrong
                    ? 'rounded bg-sky-600 px-1 py-0.5 text-white'
                    : ''
                }`}
              >
                {midiToNoteName(key.midi)}
              </span>
            )}
          </button>
        );
      })}

      {/* Black Keys */}
      {blackKeys.map((key) => {
        const { isWrong, isDetected, isTarget, isCorrectHit } = getKeyVisualState(
          key.midi
        );

        let bgClass =
          'bg-gradient-to-b from-slate-800 via-slate-900 to-black text-slate-400 border-slate-700/70';
        if (isWrong) {
          bgClass = 'bg-gradient-to-b from-rose-500 to-rose-700 text-white border-rose-400';
        } else if (isCorrectHit || (isDetected && !isWrong)) {
          bgClass =
            'bg-gradient-to-b from-emerald-400 to-emerald-600 text-emerald-950 border-emerald-300';
        } else if (isTarget) {
          bgClass =
            'bg-gradient-to-b from-sky-400 to-sky-600 text-white border-sky-300 shadow-[0_0_12px_rgba(56,189,248,0.75)]';
        }

        return (
          <button
            key={key.midi}
            type="button"
            aria-label={`Piano key ${key.name}`}
            onPointerDown={(e) => handlePointerDown(key.midi, e)}
            onPointerUp={() => handlePointerUp(key.midi)}
            onPointerLeave={() => handlePointerUp(key.midi)}
            style={{
              left: `${key.xNorm * 100}%`,
              width: `${key.widthNorm * 100}%`,
              height: '62%',
            }}
            className={`absolute top-0 z-10 flex flex-col items-center justify-end rounded-b-md border-x border-b pb-1.5 shadow-lg transition-colors duration-75 ${bgClass} ${
              isDetected ? 'translate-y-[2px]' : ''
            }`}
          >
            {showLabels && (
              <span className="text-[9px] font-semibold opacity-90">
                {key.name.replace(/\d+$/, '')}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
