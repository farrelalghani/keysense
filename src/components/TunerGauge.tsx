import React from 'react';
import type { DetectedChord, DetectedNote } from '../types/music';

interface TunerGaugeProps {
  note: DetectedNote | null;
  chord: DetectedChord | null;
  targetNoteName?: string;
}

export const TunerGauge: React.FC<TunerGaugeProps> = ({
  note,
  chord,
  targetNoteName,
}) => {
  const cents = note ? Math.max(-50, Math.min(50, note.cents)) : 0;
  const indicatorPct = ((cents + 50) / 100) * 100;
  const isInTune = note !== null && Math.abs(note.cents) <= 12;
  const isTargetMatch =
    targetNoteName && note && note.name.toUpperCase() === targetNoteName.toUpperCase();

  return (
    <div className="flex flex-col items-center rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-xl">
      {/* Main Detected Note Circle */}
      <div
        className={`relative flex h-36 w-36 flex-col items-center justify-center rounded-full border-4 transition-all duration-150 ${
          isTargetMatch
            ? 'border-emerald-400 bg-emerald-500/15 shadow-[0_0_35px_rgba(52,211,153,0.4)]'
            : note
            ? isInTune
              ? 'border-sky-400 bg-sky-500/10 shadow-[0_0_30px_rgba(56,189,248,0.28)]'
              : 'border-amber-400/80 bg-amber-500/10'
            : 'border-slate-700 bg-slate-950/60'
        }`}
      >
        <span className="text-5xl font-extrabold tracking-tight text-white">
          {note ? note.name : '--'}
        </span>
        <span className="mt-1 font-mono text-xs text-slate-400">
          {note ? `${note.frequency.toFixed(1)} Hz · MIDI ${note.midi}` : 'Menunggu nada...'}
        </span>
      </div>

      {/* Cents Deviation Bar (GuitarTuna Style) */}
      <div className="mt-6 w-full max-w-sm">
        <div className="mb-1.5 flex justify-between font-mono text-[11px] text-slate-400">
          <span>-50¢ Flat</span>
          <span className={isInTune ? 'font-bold text-emerald-400' : ''}>
            {note ? `${note.cents > 0 ? '+' : ''}${note.cents}¢` : '0¢'}
          </span>
          <span>+50¢ Sharp</span>
        </div>

        <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-800">
          {/* Center Green Zone */}
          <div className="absolute top-0 bottom-0 left-[42%] right-[42%] bg-emerald-500/25" />
          <div className="absolute top-0 bottom-0 left-1/2 w-0.5 -translate-x-1/2 bg-emerald-400" />

          {/* Moving Needle */}
          {note && (
            <div
              className={`absolute top-0 bottom-0 w-3 -translate-x-1/2 rounded-full transition-all duration-75 ${
                isInTune ? 'bg-emerald-400 shadow-[0_0_10px_#34d399]' : 'bg-amber-400'
              }`}
              style={{ left: `${indicatorPct}%` }}
            />
          )}
        </div>
      </div>

      {/* Detected Chord Pill */}
      <div className="mt-5 flex items-center gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-slate-400">
          Akor Terdeteksi:
        </span>
        {chord ? (
          <span className="rounded-full border border-indigo-400/40 bg-indigo-500/20 px-3 py-0.5 text-sm font-bold text-indigo-200">
            {chord.name} ({Math.round(chord.confidence * 100)}%)
          </span>
        ) : (
          <span className="rounded-full bg-slate-800 px-3 py-0.5 text-xs text-slate-500">
            Mainkan 3 nada bersamaan (mis. C-E-G)
          </span>
        )}
      </div>
    </div>
  );
};
