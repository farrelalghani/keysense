import React from 'react';
import { Award, CheckCircle2, Flame, RotateCcw, ArrowRight, Home, XCircle } from 'lucide-react';
import type { SessionResult } from '../types/music';

interface ResultModalProps {
  result: SessionResult;
  hasNextSong: boolean;
  onReplay: () => void;
  onNextSong: () => void;
  onBackToLibrary: () => void;
}

export const ResultModal: React.FC<ResultModalProps> = ({
  result,
  hasNextSong,
  onReplay,
  onNextSong,
  onBackToLibrary,
}) => {
  const headline =
    result.stars === 3
      ? 'Luar Biasa! Sempurna!'
      : result.stars === 2
      ? 'Kerja Bagus! Terus Berlatih!'
      : 'Sesi Selesai! Ayo Coba Lagi!';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-md">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-700/80 bg-slate-900 shadow-2xl">
        {/* Header banner */}
        <div className="bg-gradient-to-br from-sky-500/20 via-indigo-500/15 to-slate-900 px-6 pt-7 pb-5 text-center">
          <div className="mx-auto mb-3 flex items-center justify-center gap-2">
            {[1, 2, 3].map((starIdx) => (
              <svg
                key={starIdx}
                viewBox="0 0 24 24"
                className={`h-11 w-11 transition-transform ${
                  starIdx <= result.stars
                    ? 'scale-105 fill-amber-400 text-amber-300 drop-shadow-[0_0_12px_rgba(251,191,36,0.6)]'
                    : 'fill-slate-800 text-slate-700'
                }`}
              >
                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
              </svg>
            ))}
          </div>
          <h2 className="text-2xl font-extrabold text-white">{headline}</h2>
          <p className="mt-1 text-sm text-slate-400">{result.songTitle}</p>
        </div>

        {/* Stats grid */}
        <div className="grid grid-cols-2 gap-3 p-6">
          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 text-center">
            <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Akurasi
            </div>
            <div className="mt-1 text-3xl font-extrabold text-emerald-400">
              {result.accuracyPct}%
            </div>
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-4 text-center">
            <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Skor Total
            </div>
            <div className="mt-1 text-3xl font-extrabold text-sky-400">
              {result.score.toLocaleString()}
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/50 px-3.5 py-2.5">
            <CheckCircle2 className="h-5 w-5 text-emerald-400" />
            <div>
              <div className="text-xs text-slate-400">Nada Benar</div>
              <div className="font-bold text-white">{result.hits}</div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/50 px-3.5 py-2.5">
            <XCircle className="h-5 w-5 text-rose-400" />
            <div>
              <div className="text-xs text-slate-400">Salah / Terlewat</div>
              <div className="font-bold text-white">
                {result.wrongAttempts + result.misses}
              </div>
            </div>
          </div>

          <div className="col-span-2 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/50 px-4 py-2.5">
            <div className="flex items-center gap-2 text-sm text-slate-300">
              <Flame className="h-4 w-4 text-amber-400" />
              <span>Streak Tertinggi</span>
            </div>
            <span className="font-mono font-bold text-amber-300">
              {result.maxStreak}x
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col gap-2.5 px-6 pb-6">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onReplay}
              className="flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-700"
            >
              <RotateCcw className="h-4 w-4" />
              Main Lagi
            </button>
            {hasNextSong ? (
              <button
                type="button"
                onClick={onNextSong}
                className="flex items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
              >
                Lagu Berikutnya
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onBackToLibrary}
                className="flex items-center justify-center gap-2 rounded-xl bg-sky-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-sky-400"
              >
                <Award className="h-4 w-4" />
                Selesai
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onBackToLibrary}
            className="flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-medium text-slate-400 transition hover:text-white"
          >
            <Home className="h-3.5 w-3.5" />
            Kembali ke Daftar Lagu
          </button>
        </div>
      </div>
    </div>
  );
};
