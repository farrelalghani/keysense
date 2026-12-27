import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  Gauge,
  Mic,
  Music2,
  Play,
  Search,
  Sparkles,
  CheckCircle2,
  Layers,
  History,
} from 'lucide-react';
import { SONGS } from '../data/songs';
import {
  getBestResultForSong,
  getSavedSessions,
  isMicCalibrated,
} from '../data/storage';
import { formatDuration } from '../utils/musicTheory';
import type { Difficulty } from '../types/music';
import { MicStatusPill } from '../components/MicStatusPill';

const DIFFICULTY_LABELS: Record<Difficulty, { label: string; badgeClass: string }> = {
  beginner: {
    label: 'Beginner',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  intermediate: {
    label: 'Intermediate',
    badgeClass: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
  },
  advanced: {
    label: 'Advanced',
    badgeClass: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  },
};

export const HomePage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | Difficulty>('all');
  const [genreFilter, setGenreFilter] = useState<string>('all');

  const calibrated = isMicCalibrated();
  const recentSessions = useMemo(() => getSavedSessions().slice(0, 4), []);

  const genres = useMemo(() => {
    const set = new Set(SONGS.map((s) => s.genre));
    return ['all', ...Array.from(set)];
  }, []);

  const filteredSongs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SONGS.filter((song) => {
      if (difficultyFilter !== 'all' && song.difficulty !== difficultyFilter) {
        return false;
      }
      if (genreFilter !== 'all' && song.genre !== genreFilter) {
        return false;
      }
      if (q) {
        return (
          song.title.toLowerCase().includes(q) ||
          song.artist.toLowerCase().includes(q) ||
          song.keySignature.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [search, difficultyFilter, genreFilter]);

  return (
    <div className="min-h-screen bg-[#080c18] text-slate-100">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#080c18]/85 backdrop-blur-lg">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-600 shadow-lg shadow-sky-500/25">
              <Music2 className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold tracking-tight text-white">
                KeySense
              </h1>
              <p className="text-[11px] font-medium text-slate-400">
                Interactive Acoustic Piano Trainer
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <MicStatusPill />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Hero Banner */}
        <section className="relative overflow-hidden rounded-3xl border border-slate-800 bg-gradient-to-br from-slate-900 via-[#0e1730] to-indigo-950/60 p-6 sm:p-8 shadow-2xl">
          <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-sky-500/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-indigo-500/15 blur-3xl" />

          <div className="relative flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/10 px-3 py-1 text-xs font-semibold text-sky-300">
                <Sparkles className="h-3.5 w-3.5" />
                Real-Time Acoustic Pitch &amp; Chord Detection
              </div>
              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
                Belajar Piano Lebih Cepat dengan Umpan Balik Langsung
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-300 sm:text-base">
                Mainkan piano akustik atau keyboard fisik Anda — tanpa kabel MIDI.
                Mikrofon perangkat mendeteksi nada dan akor secara real-time, lengkap
                dengan <span className="font-semibold text-sky-300">Wait Mode</span>{' '}
                yang menunggu Anda menekan tuts yang tepat.
              </p>
            </div>

            <div className="flex shrink-0 flex-col gap-2.5 sm:flex-row md:flex-col">
              <Link
                to="/setup"
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-sky-500 px-5 py-3.5 text-sm font-bold text-slate-950 shadow-lg shadow-sky-500/25 transition hover:bg-sky-400"
              >
                <Mic className="h-4 w-4" />
                {calibrated ? 'Uji Ulang Mikrofon' : 'Kalibrasi Mikrofon'}
              </Link>
              {calibrated && (
                <div className="flex items-center justify-center gap-1.5 text-xs font-medium text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" />
                  Mikrofon sudah terkalibrasi
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Search & Filters */}
        <section className="mt-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari judul lagu, komposer, atau kunci nada..."
              className="w-full rounded-xl border border-slate-800 bg-slate-900/80 py-2.5 pr-4 pl-10 text-sm text-white placeholder-slate-500 outline-none transition focus:border-sky-500/60 focus:ring-2 focus:ring-sky-500/20"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(['all', 'beginner', 'intermediate', 'advanced'] as const).map((diff) => {
              const active = difficultyFilter === diff;
              return (
                <button
                  key={diff}
                  type="button"
                  onClick={() => setDifficultyFilter(diff)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? 'bg-sky-500 text-slate-950 shadow'
                      : 'border border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:text-white'
                  }`}
                >
                  {diff === 'all' ? 'Semua Level' : DIFFICULTY_LABELS[diff].label}
                </button>
              );
            })}

            <select
              value={genreFilter}
              onChange={(e) => setGenreFilter(e.target.value)}
              aria-label="Filter genre"
              className="rounded-xl border border-slate-800 bg-slate-900/70 px-3 py-2 text-xs font-semibold text-slate-300 outline-none focus:border-sky-500/60"
            >
              {genres.map((g) => (
                <option key={g} value={g}>
                  {g === 'all' ? 'Semua Genre' : g}
                </option>
              ))}
            </select>
          </div>
        </section>

        {/* Song Library Grid */}
        <section className="mt-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-lg font-bold text-white">
              Daftar Lagu ({filteredSongs.length})
            </h3>
            <span className="text-xs text-slate-400">
              Pilih lagu untuk membuka Practice Arena
            </span>
          </div>

          {filteredSongs.length === 0 ? (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/50 py-14 text-center">
              <p className="text-sm text-slate-400">
                Tidak ada lagu yang cocok dengan filter pencarian Anda.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredSongs.map((song) => {
                const diffMeta = DIFFICULTY_LABELS[song.difficulty];
                const best = getBestResultForSong(song.id);

                return (
                  <div
                    key={song.id}
                    className="group flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-5 transition hover:border-sky-500/40 hover:bg-slate-900 hover:shadow-xl hover:shadow-sky-950/30"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${diffMeta.badgeClass}`}
                          >
                            {diffMeta.label}
                          </span>
                          {song.hasChords && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-indigo-400/40 bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-300">
                              <Layers className="h-3 w-3" />
                              Chords
                            </span>
                          )}
                        </div>

                        {best && (
                          <div
                            className="flex items-center gap-0.5"
                            title={`Terbaik: ${best.accuracyPct}% (${best.score} pts)`}
                          >
                            {[1, 2, 3].map((st) => (
                              <svg
                                key={st}
                                viewBox="0 0 24 24"
                                className={`h-4 w-4 ${
                                  st <= best.stars
                                    ? 'fill-amber-400 text-amber-400'
                                    : 'fill-slate-800 text-slate-700'
                                }`}
                              >
                                <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                              </svg>
                            ))}
                          </div>
                        )}
                      </div>

                      <h4 className="mt-3 text-base font-bold text-white group-hover:text-sky-300 transition">
                        {song.title}
                      </h4>
                      <p className="text-xs font-medium text-slate-400">
                        {song.artist} · {song.keySignature}
                      </p>

                      <p className="mt-2.5 line-clamp-2 text-xs leading-relaxed text-slate-400">
                        {song.description}
                      </p>
                    </div>

                    <div className="mt-5">
                      <div className="mb-3.5 flex items-center justify-between border-t border-slate-800/80 pt-3 text-[11px] text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <Gauge className="h-3.5 w-3.5 text-sky-400" />
                          {song.bpm} BPM
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-slate-500" />
                          {formatDuration(song.durationSec)}
                        </span>
                        <span>{song.notes.length} langkah</span>
                      </div>

                      <Link
                        to={`/play/${song.id}`}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-800 py-2.5 text-sm font-semibold text-white transition group-hover:bg-sky-500 group-hover:text-slate-950"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        {best ? `Latih Lagi (${best.accuracyPct}%)` : 'Mulai Latihan'}
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Practice Sessions */}
        {recentSessions.length > 0 && (
          <section className="mt-10 rounded-2xl border border-slate-800 bg-slate-900/50 p-5">
            <div className="mb-3 flex items-center gap-2 text-sm font-bold text-white">
              <History className="h-4 w-4 text-sky-400" />
              Riwayat Latihan Terakhir
            </div>
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              {recentSessions.map((sess) => (
                <div
                  key={sess.id}
                  className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3"
                >
                  <div className="truncate text-xs font-bold text-white">
                    {sess.songTitle}
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                    <span>
                      Akurasi:{' '}
                      <strong className="text-emerald-400">
                        {sess.accuracyPct}%
                      </strong>
                    </span>
                    <span className="font-mono text-sky-300">{sess.score} pts</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
};
