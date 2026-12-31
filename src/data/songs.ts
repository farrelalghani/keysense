import type { Song, SongNote } from '../types/music';
import { noteNameToMidi } from '../utils/musicTheory';

interface SimpleStep {
  notes: string | string[];
  dur: number;
  hand?: 'right' | 'left';
  chordLabel?: string;
  restAfter?: number;
}

function buildSequence(songId: string, steps: SimpleStep[], startBeat = 2): {
  notes: SongNote[];
  totalBeats: number;
  minMidi: number;
  maxMidi: number;
} {
  let beat = startBeat;
  const notes: SongNote[] = [];
  let minMidi = 127;
  let maxMidi = 0;

  steps.forEach((step, idx) => {
    const rawList = Array.isArray(step.notes) ? step.notes : [step.notes];
    const midis = rawList.map((n) => noteNameToMidi(n));
    midis.forEach((m) => {
      if (m < minMidi) minMidi = m;
      if (m > maxMidi) maxMidi = m;
    });

    notes.push({
      id: `${songId}-n${idx}`,
      midi: midis,
      beat,
      duration: step.dur,
      hand: step.hand ?? 'right',
      chordLabel: step.chordLabel,
    });

    beat += step.dur + (step.restAfter ?? 0);
  });

  return {
    notes,
    totalBeats: beat + 2,
    minMidi,
    maxMidi,
  };
}

function createSong(
  meta: Omit<Song, 'notes' | 'durationSec' | 'minMidi' | 'maxMidi'>,
  steps: SimpleStep[]
): Song {
  const seq = buildSequence(meta.id, steps);
  const durationSec = Math.ceil((seq.totalBeats / meta.bpm) * 60);

  // Frame keyboard tightly and comfortably around the song's exact note range
  // (at least ~2 octaves so keys stay large & easy to read on laptop/HP)
  let minMidi = Math.max(36, seq.minMidi - 3);
  let maxMidi = Math.min(96, seq.maxMidi + 3);
  if (maxMidi - minMidi < 24) {
    const pad = Math.ceil((24 - (maxMidi - minMidi)) / 2);
    minMidi = Math.max(36, minMidi - pad);
    maxMidi = Math.min(96, maxMidi + pad);
  }

  return {
    ...meta,
    notes: seq.notes,
    durationSec,
    minMidi,
    maxMidi,
  };
}

export const SONGS: Song[] = [
  createSong(
    {
      id: 'bohemian-rhapsody-queen',
      title: 'Bohemian Rhapsody (Ballad)',
      artist: 'Queen',
      difficulty: 'intermediate',
      genre: 'Classic Rock',
      keySignature: 'Bb Major',
      bpm: 72,
      description:
        'Bagian balada ikonik Freddie Mercury di kunci asli Bb Mayor (rentang 1 oktaf A#3–A#4) — dari "Mama, just killed a man" hingga "Carry on, carry on".',
    },
    [
      // "Ma-ma, just killed a man" (Bb -> Gm)
      { notes: 'D4', dur: 1.5 },
      { notes: 'D4', dur: 1.5, restAfter: 0.5 },
      { notes: 'A#3', dur: 0.5 },
      { notes: 'C4', dur: 0.5 },
      { notes: 'D4', dur: 0.5 },
      { notes: 'D4', dur: 2, restAfter: 0.5 },

      // "Put a gun a-gainst his head" (Gm -> Cm)
      { notes: 'D4', dur: 0.5 },
      { notes: 'D4', dur: 0.5 },
      { notes: 'D#4', dur: 0.5 },
      { notes: 'F4', dur: 1 },
      { notes: 'D#4', dur: 0.5 },
      { notes: 'D4', dur: 0.5 },
      { notes: 'C4', dur: 2, restAfter: 0.5 },

      // "Pulled my trig-ger, now he's dead" (Cm -> F7)
      { notes: 'C4', dur: 0.5 },
      { notes: 'D4', dur: 0.5 },
      { notes: 'D#4', dur: 0.5 },
      { notes: 'F4', dur: 1 },
      { notes: 'D#4', dur: 0.5 },
      { notes: 'D4', dur: 0.5 },
      { notes: 'C4', dur: 2, restAfter: 0.5 },

      // "Ma-ma, life had just be-gun" (Bb -> Gm)
      { notes: 'D4', dur: 1.5 },
      { notes: 'D4', dur: 1.5, restAfter: 0.5 },
      { notes: 'D4', dur: 0.5 },
      { notes: 'F4', dur: 0.5 },
      { notes: 'A4', dur: 1 },
      { notes: 'G4', dur: 0.5 },
      { notes: 'G4', dur: 2, restAfter: 0.5 },

      // "But now I've gone and thrown it all a-way" (Cm -> F7)
      { notes: 'G4', dur: 0.5 },
      { notes: 'A#4', dur: 0.5 },
      { notes: 'A#4', dur: 0.5 },
      { notes: 'A#4', dur: 0.5 },
      { notes: 'A#4', dur: 0.5 },
      { notes: 'A#4', dur: 0.5 },
      { notes: 'G4', dur: 0.5 },
      { notes: 'D#4', dur: 0.5 },
      { notes: 'D4', dur: 0.5 },
      { notes: 'C4', dur: 2, restAfter: 0.5 },

      // "Ma-ma, ooo-oo-oo-ooh..." (Eb -> Bb/D -> Cm -> Fm)
      { notes: 'G4', dur: 1.5 },
      { notes: 'G4', dur: 1 },
      { notes: 'G#4', dur: 1 },
      { notes: 'G4', dur: 0.75 },
      { notes: 'F4', dur: 0.75 },
      { notes: 'D#4', dur: 2, restAfter: 0.5 },

      // "Did-n't mean to make you cry"
      { notes: 'A#3', dur: 0.5 },
      { notes: 'A#3', dur: 0.5 },
      { notes: 'F4', dur: 0.75 },
      { notes: 'F4', dur: 0.5 },
      { notes: 'G4', dur: 0.75 },
      { notes: 'G4', dur: 0.5 },
      { notes: 'G4', dur: 1.5, restAfter: 0.5 },

      // "If I'm not back a-gain this time to-mor-row"
      { notes: 'G#4', dur: 0.5 },
      { notes: 'G#4', dur: 0.5 },
      { notes: 'A#4', dur: 0.5 },
      { notes: 'G#4', dur: 0.5 },
      { notes: 'G4', dur: 0.75 },
      { notes: 'G4', dur: 0.75 },
      { notes: 'F4', dur: 0.5 },
      { notes: 'G4', dur: 0.5 },
      { notes: 'A#4', dur: 0.5 },
      { notes: 'F4', dur: 0.5 },
      { notes: 'G4', dur: 0.5 },
      { notes: 'D#4', dur: 1.5, restAfter: 0.5 },

      // "Car-ry on, car-ry on, as if no-thing real-ly mat-ters"
      { notes: 'G4', dur: 0.5 },
      { notes: 'G4', dur: 0.5 },
      { notes: 'G#4', dur: 1.5 },
      { notes: 'G4', dur: 0.5 },
      { notes: 'G4', dur: 0.5 },
      { notes: 'G#4', dur: 1.5 },
      { notes: 'F4', dur: 0.5 },
      { notes: 'F4', dur: 0.5 },
      { notes: 'D#4', dur: 0.5 },
      { notes: 'D4', dur: 0.5 },
      { notes: 'C4', dur: 0.5 },
      { notes: 'C4', dur: 0.5 },
      { notes: 'A#3', dur: 0.75 },
      { notes: 'A#3', dur: 2.5 },
    ]
  ),

  createSong(
    {
      id: 'hati-hati-di-jalan-tulus',
      title: 'Hati-Hati di Jalan',
      artist: 'Tulus',
      difficulty: 'beginner',
      genre: 'Indonesian Pop',
      keySignature: 'C Major',
      bpm: 80,
      description:
        'Reff ikonik Tulus ("Kukira kita akan bersama...") di kunci C Mayor (hanya 1 oktaf C4–C5, seluruhnya tuts putih).',
    },
    [
      // "Ku-ki-ra ki-ta a-kan ber-sa-ma"
      { notes: 'E4', dur: 0.75 },
      { notes: 'G4', dur: 0.75 },
      { notes: 'G4', dur: 1 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'B4', dur: 0.5 },
      { notes: 'C5', dur: 1 },
      { notes: 'B4', dur: 0.5 },
      { notes: 'G4', dur: 0.5 },
      { notes: 'E4', dur: 1 },
      { notes: 'E4', dur: 1.5 },

      // "Be-gi-tu ba-nyak yang sa-ma"
      { notes: 'D4', dur: 0.75 },
      { notes: 'B4', dur: 0.75 },
      { notes: 'C5', dur: 1 },
      { notes: 'B4', dur: 0.5 },
      { notes: 'G4', dur: 0.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'D4', dur: 0.5 },
      { notes: 'C4', dur: 1 },
      { notes: 'C4', dur: 1.5 },

      // "La-tar-mu dan la-tar-ku"
      { notes: 'C4', dur: 0.75 },
      { notes: 'D4', dur: 0.75 },
      { notes: 'E4', dur: 1 },
      { notes: 'G4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'D4', dur: 2 },

      // "Ku-ki-ra tak-kan a-da ken-da-la"
      { notes: 'E4', dur: 0.75 },
      { notes: 'G4', dur: 0.75 },
      { notes: 'G4', dur: 1 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'B4', dur: 0.5 },
      { notes: 'C5', dur: 1 },
      { notes: 'B4', dur: 0.5 },
      { notes: 'G4', dur: 0.5 },
      { notes: 'E4', dur: 1 },
      { notes: 'E4', dur: 1.5 },

      // "Ku-ki-ra i-ni 'kan mu-dah"
      { notes: 'D4', dur: 0.75 },
      { notes: 'B4', dur: 0.75 },
      { notes: 'C5', dur: 1 },
      { notes: 'B4', dur: 0.5 },
      { notes: 'G4', dur: 0.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'D4', dur: 0.5 },
      { notes: 'C4', dur: 1 },
      { notes: 'C4', dur: 1.5 },

      // "Kau a-ku ja-di ki-ta"
      { notes: 'C4', dur: 0.5 },
      { notes: 'C4', dur: 0.5 },
      { notes: 'D4', dur: 0.5 },
      { notes: 'E4', dur: 1 },
      { notes: 'G4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'C4', dur: 3 },
    ]
  ),

  createSong(
    {
      id: 'komang-raim-laode',
      title: 'Komang',
      artist: 'Raim Laode',
      difficulty: 'beginner',
      genre: 'Indonesian Pop',
      keySignature: 'C Major',
      bpm: 84,
      description:
        'Bagian Reff & Bridge paling populer ("Sebab kau terlalu indah dari sekedar kata...") — halus tanpa tuts hitam di rentang G4–E5.',
    },
    [
      // "Se-bab kau ter-la-lu in-dah"
      { notes: 'B4', dur: 0.75 },
      { notes: 'A4', dur: 0.75 },
      { notes: 'G4', dur: 0.75 },
      { notes: 'G4', dur: 0.75 },
      { notes: 'A4', dur: 0.75 },
      { notes: 'B4', dur: 1 },
      { notes: 'D5', dur: 1 },
      { notes: 'C5', dur: 1.25 },

      // "da-ri se-ke-dar ka-ta"
      { notes: 'D5', dur: 0.75 },
      { notes: 'D5', dur: 0.75 },
      { notes: 'G4', dur: 0.75 },
      { notes: 'E5', dur: 1 },
      { notes: 'D5', dur: 0.75 },
      { notes: 'D5', dur: 1 },
      { notes: 'G4', dur: 1.5 },

      // "Du-ni-a ber-hen-ti se-je-nak"
      { notes: 'B4', dur: 0.75 },
      { notes: 'A4', dur: 0.75 },
      { notes: 'G4', dur: 0.75 },
      { notes: 'G4', dur: 0.75 },
      { notes: 'A4', dur: 0.75 },
      { notes: 'B4', dur: 0.75 },
      { notes: 'C5', dur: 1 },
      { notes: 'B4', dur: 0.75 },
      { notes: 'A4', dur: 1.25 },

      // "me-nik-ma-ti in-dah-mu"
      { notes: 'A4', dur: 0.75 },
      { notes: 'G4', dur: 0.75 },
      { notes: 'A4', dur: 0.75 },
      { notes: 'B4', dur: 1 },
      { notes: 'A4', dur: 0.75 },
      { notes: 'G4', dur: 1 },
      { notes: 'A4', dur: 2 },

      // "Se-der-ha-na ter-ta-wa-mu su-dah cu-kup"
      { notes: 'B4', dur: 0.5 },
      { notes: 'B4', dur: 0.5 },
      { notes: 'C5', dur: 0.75 },
      { notes: 'D5', dur: 1 },
      { notes: 'B4', dur: 0.5 },
      { notes: 'B4', dur: 0.5 },
      { notes: 'C5', dur: 0.75 },
      { notes: 'D5', dur: 1 },
      { notes: 'E5', dur: 1 },
      { notes: 'D5', dur: 1 },
      { notes: 'B4', dur: 1.5 },

      // "Leng-ka-pi sem-pur-na-nya hi-dup ber-sa-ma-mu"
      { notes: 'B4', dur: 0.5 },
      { notes: 'C5', dur: 0.5 },
      { notes: 'D5', dur: 0.75 },
      { notes: 'E5', dur: 0.75 },
      { notes: 'D5', dur: 0.75 },
      { notes: 'E5', dur: 0.75 },
      { notes: 'B4', dur: 1 },
      { notes: 'A4', dur: 0.75 },
      { notes: 'G4', dur: 0.75 },
      { notes: 'D5', dur: 1 },
      { notes: 'C5', dur: 2.5 },
    ]
  ),

  createSong(
    {
      id: 'river-flows-in-you',
      title: 'River Flows in You',
      artist: 'Yiruma',
      difficulty: 'intermediate',
      genre: 'Modern Classical',
      keySignature: 'A Major',
      bpm: 76,
      description:
        'Tema utama piano modern paling populer karya Yiruma di kunci A Mayor (memperkenalkan tuts hitam C#, F#, dan G#).',
    },
    [
      // Part 1: A - G# - A - G# - A - E - A - D
      { notes: 'A4', dur: 0.5 },
      { notes: 'G#4', dur: 0.5 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'G#4', dur: 0.5 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'D4', dur: 2 },

      // Part 2: A3 - C#4 - A4 - G#4 - A4 - E4 - A4 - C#4
      { notes: 'A3', dur: 0.5 },
      { notes: 'C#4', dur: 0.5 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'G#4', dur: 0.5 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'C#4', dur: 2 },

      // Part 3: A - G# - A - G# - A - E - A - D
      { notes: 'A4', dur: 0.5 },
      { notes: 'G#4', dur: 0.5 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'G#4', dur: 0.5 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'D4', dur: 1.5 },

      // Part 4: C#5 - B4 - A4 - B4 - C#5 - B4
      { notes: 'C#5', dur: 0.5 },
      { notes: 'B4', dur: 0.5 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'B4', dur: 0.5 },
      { notes: 'C#5', dur: 1 },
      { notes: 'B4', dur: 1.5 },

      // Flowing phrase: A - G# - A - E - A - G# - A - D -> C#5 - B4 - A4 - G#4 - A4
      { notes: 'A4', dur: 0.5 },
      { notes: 'G#4', dur: 0.5 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'G#4', dur: 0.5 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'D4', dur: 1.5 },
      { notes: 'C#5', dur: 0.5 },
      { notes: 'B4', dur: 0.5 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'B4', dur: 0.5 },
      { notes: 'C#5', dur: 0.75 },
      { notes: 'E5', dur: 0.75 },
      { notes: 'D5', dur: 0.75 },
      { notes: 'C#5', dur: 0.75 },
      { notes: 'B4', dur: 1 },
      { notes: 'A4', dur: 3 },
    ]
  ),

  createSong(
    {
      id: 'perfect-ed-sheeran',
      title: 'Perfect',
      artist: 'Ed Sheeran',
      difficulty: 'beginner',
      genre: 'Classic & Pop',
      keySignature: 'G Major',
      bpm: 95,
      description:
        'Balada romantis Ed Sheeran di kunci G Mayor (D4–D5) — dari "I found a love for me" hingga "Baby, I\'m dancing in the dark".',
    },
    [
      // "I found a love for me"
      { notes: 'D4', dur: 0.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'G4', dur: 1.5 },
      { notes: 'G4', dur: 2 },

      // "Oh darling, just dive right in and follow my lead"
      { notes: 'G4', dur: 0.5 },
      { notes: 'B4', dur: 1 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'G4', dur: 1 },
      { notes: 'G4', dur: 0.5 },
      { notes: 'G4', dur: 0.5 },
      { notes: 'G4', dur: 0.5 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'B4', dur: 1 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'G4', dur: 2 },

      // "Well, I found a girl, beautiful and sweet"
      { notes: 'D4', dur: 0.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'G4', dur: 1 },
      { notes: 'G4', dur: 1 },
      { notes: 'B4', dur: 1 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'G4', dur: 0.5 },
      { notes: 'B4', dur: 1 },
      { notes: 'D5', dur: 1 },
      { notes: 'B4', dur: 0.5 },
      { notes: 'G4', dur: 2 },

      // Chorus: "Baby, I'm dancing in the dark, with you between my arms"
      { notes: 'B4', dur: 0.5 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'G4', dur: 1 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'G4', dur: 0.5 },
      { notes: 'A4', dur: 1 },
      { notes: 'B4', dur: 1 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'G4', dur: 1.5 },

      { notes: 'G4', dur: 0.5 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'B4', dur: 1 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'G4', dur: 1 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'D4', dur: 2 },

      // "Barefoot on the grass, you look perfect tonight"
      { notes: 'G4', dur: 0.5 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'B4', dur: 1 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'G4', dur: 1.5 },
      { notes: 'G4', dur: 0.5 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'B4', dur: 1 },
      { notes: 'A4', dur: 1 },
      { notes: 'G4', dur: 3 },
    ]
  ),

  createSong(
    {
      id: 'all-of-me-john-legend',
      title: 'All of Me',
      artist: 'John Legend',
      difficulty: 'intermediate',
      genre: 'Pop & Chords',
      keySignature: 'C Major',
      bpm: 68,
      hasChords: true,
      description:
        'Akor piano balada legendaris (Am – F – C – G & Reff C – Am – Dm – G) dengan voicing rapat yang sangat nyaman di keyboard.',
    },
    [
      // Verse: Am - F - C - G (x2)
      { notes: ['A3', 'C4', 'E4'], dur: 2, hand: 'left', chordLabel: 'A Minor' },
      { notes: ['A3', 'C4', 'F4'], dur: 2, hand: 'left', chordLabel: 'F Major' },
      { notes: ['G3', 'C4', 'E4'], dur: 2, hand: 'left', chordLabel: 'C Major' },
      { notes: ['G3', 'B3', 'D4'], dur: 2, hand: 'left', chordLabel: 'G Major' },
      { notes: ['A3', 'C4', 'E4'], dur: 2, hand: 'left', chordLabel: 'A Minor' },
      { notes: ['A3', 'C4', 'F4'], dur: 2, hand: 'left', chordLabel: 'F Major' },
      { notes: ['G3', 'C4', 'E4'], dur: 2, hand: 'left', chordLabel: 'C Major' },
      { notes: ['G3', 'B3', 'D4'], dur: 2, hand: 'left', chordLabel: 'G Major' },

      // Pre-Chorus: Dm - C - G - Dm - F - G
      { notes: ['A3', 'D4', 'F4'], dur: 2, hand: 'left', chordLabel: 'D Minor' },
      { notes: ['G3', 'C4', 'E4'], dur: 2, hand: 'left', chordLabel: 'C Major' },
      { notes: ['G3', 'B3', 'D4'], dur: 2, hand: 'left', chordLabel: 'G Major' },
      { notes: ['A3', 'D4', 'F4'], dur: 2, hand: 'left', chordLabel: 'D Minor' },
      { notes: ['A3', 'C4', 'F4'], dur: 2, hand: 'left', chordLabel: 'F Major' },
      { notes: ['G3', 'B3', 'D4'], dur: 2, hand: 'left', chordLabel: 'G Major' },

      // Chorus: "'Cause all of me, loves all of you" (C - Am - Dm - G x2 -> C)
      { notes: ['G3', 'C4', 'E4'], dur: 2, hand: 'left', chordLabel: 'C Major' },
      { notes: ['A3', 'C4', 'E4'], dur: 2, hand: 'left', chordLabel: 'A Minor' },
      { notes: ['A3', 'D4', 'F4'], dur: 2, hand: 'left', chordLabel: 'D Minor' },
      { notes: ['G3', 'B3', 'D4'], dur: 2, hand: 'left', chordLabel: 'G Major' },
      { notes: ['G3', 'C4', 'E4'], dur: 2, hand: 'left', chordLabel: 'C Major' },
      { notes: ['A3', 'C4', 'E4'], dur: 2, hand: 'left', chordLabel: 'A Minor' },
      { notes: ['A3', 'D4', 'F4'], dur: 2, hand: 'left', chordLabel: 'D Minor' },
      { notes: ['G3', 'B3', 'D4'], dur: 2, hand: 'left', chordLabel: 'G Major' },
      { notes: ['G3', 'C4', 'E4'], dur: 4, hand: 'left', chordLabel: 'C Major' },
    ]
  ),

  createSong(
    {
      id: 'cant-help-falling-in-love',
      title: "Can't Help Falling in Love",
      artist: 'Elvis Presley',
      difficulty: 'beginner',
      genre: 'Classic & Pop',
      keySignature: 'C Major',
      bpm: 92,
      description:
        'Melodi balada Elvis Presley dalam kunci C Mayor (G3–A4, tanpa lompatan oktaf ekstrem) — dari "Wise men say", bridge "Like a river flows", hingga "Take my hand".',
    },
    [
      // Verse 1: "Wise men say, only fools rush in"
      { notes: 'C4', dur: 2 },
      { notes: 'G4', dur: 2 },
      { notes: 'C4', dur: 1.5 },
      { notes: 'D4', dur: 0.5 },
      { notes: 'E4', dur: 1 },
      { notes: 'F4', dur: 1.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'D4', dur: 2.5 },

      // "But I can't help falling in love with you"
      { notes: 'G3', dur: 0.5 },
      { notes: 'A3', dur: 1 },
      { notes: 'B3', dur: 1 },
      { notes: 'C4', dur: 1.5 },
      { notes: 'D4', dur: 0.5 },
      { notes: 'E4', dur: 1 },
      { notes: 'F4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'C4', dur: 3 },

      // Verse 2: "Shall I stay? Would it be a sin"
      { notes: 'C4', dur: 2 },
      { notes: 'G4', dur: 2 },
      { notes: 'C4', dur: 1.5 },
      { notes: 'D4', dur: 0.5 },
      { notes: 'E4', dur: 1 },
      { notes: 'F4', dur: 1.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'D4', dur: 2.5 },

      // "If I can't help falling in love with you"
      { notes: 'G3', dur: 0.5 },
      { notes: 'A3', dur: 1 },
      { notes: 'B3', dur: 1 },
      { notes: 'C4', dur: 1.5 },
      { notes: 'D4', dur: 0.5 },
      { notes: 'E4', dur: 1 },
      { notes: 'F4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'C4', dur: 3 },

      // Bridge: "Like a river flows, surely to the sea" (smooth B3-E4-G4-F#4)
      { notes: 'B3', dur: 0.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'G4', dur: 1 },
      { notes: 'G4', dur: 0.5 },
      { notes: 'F#4', dur: 1.5 },
      { notes: 'B3', dur: 0.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'G4', dur: 1 },
      { notes: 'G4', dur: 0.5 },
      { notes: 'F#4', dur: 1.5 },

      // "Darling so it goes, some things are meant to be"
      { notes: 'B3', dur: 0.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'G4', dur: 1 },
      { notes: 'G4', dur: 0.5 },
      { notes: 'F#4', dur: 1.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'G4', dur: 0.5 },
      { notes: 'A4', dur: 1 },
      { notes: 'G4', dur: 0.5 },
      { notes: 'F#4', dur: 0.5 },
      { notes: 'G4', dur: 2.5 },

      // Final Verse: "Take my hand, take my whole life too"
      { notes: 'C4', dur: 2 },
      { notes: 'G4', dur: 2 },
      { notes: 'C4', dur: 1.5 },
      { notes: 'D4', dur: 0.5 },
      { notes: 'E4', dur: 1 },
      { notes: 'F4', dur: 1.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'D4', dur: 2.5 },

      // "For I can't help falling in love with you"
      { notes: 'G3', dur: 0.5 },
      { notes: 'A3', dur: 1 },
      { notes: 'B3', dur: 1 },
      { notes: 'C4', dur: 1.5 },
      { notes: 'D4', dur: 0.5 },
      { notes: 'E4', dur: 1 },
      { notes: 'F4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'C4', dur: 4 },
    ]
  ),

  createSong(
    {
      id: 'sampai-jadi-debu-banda-neira',
      title: 'Sampai Jadi Debu',
      artist: 'Banda Neira',
      difficulty: 'beginner',
      genre: 'Indie Folk',
      keySignature: 'D Major',
      bpm: 86,
      description:
        'Melodi vokal asli di kunci D Mayor (A3–B4, halus tanpa lompatan oktaf) — langsung dimulai dari "Badai tuan telah berlalu..." hingga "Ku di sebelahmu".',
    },
    [
      // "Ba-dai Tu-an te-lah ber-la-lu"
      { notes: 'F#4', dur: 1 },
      { notes: 'F#4', dur: 0.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'A4', dur: 1 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'F#4', dur: 0.5 },
      { notes: 'E4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'A3', dur: 2 },

      // "Sa-lah-kah 'ku me-nun-tut mes-ra?"
      { notes: 'F#4', dur: 1 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'F#4', dur: 0.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'F#4', dur: 0.5 },
      { notes: 'A4', dur: 1 },
      { notes: 'F#4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'F#4', dur: 2 },

      // "Ti-ap pa-gi men-je-lang, kau di sam-ping-ku"
      { notes: 'F#4', dur: 0.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'F#4', dur: 0.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'F#4', dur: 0.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'A3', dur: 1 },
      { notes: 'D4', dur: 1.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'F#4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'D4', dur: 1.5 },

      // "'Ku a-man a-da ber-sa-ma-mu"
      { notes: 'A4', dur: 0.5 },
      { notes: 'B4', dur: 1 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'B4', dur: 0.5 },
      { notes: 'A4', dur: 1 },
      { notes: 'F#4', dur: 1 },
      { notes: 'A4', dur: 2 },

      // Reff: "Se-la-ma-nya..."
      { notes: 'A3', dur: 0.5 },
      { notes: 'F#4', dur: 1 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'F#4', dur: 1 },
      { notes: 'A4', dur: 2 },

      // "Sam-pai ki-ta tu-a..."
      { notes: 'E4', dur: 1 },
      { notes: 'D4', dur: 0.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'F#4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'D4', dur: 2 },

      // "Sam-pai ja-di de-bu..."
      { notes: 'A4', dur: 1 },
      { notes: 'F#4', dur: 0.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'F#4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'A3', dur: 1.5 },

      // "'Ku di li-ang yang sa-tu"
      { notes: 'F#4', dur: 1 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'F#4', dur: 0.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'F#4', dur: 0.5 },
      { notes: 'A4', dur: 1 },
      { notes: 'F#4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'F#4', dur: 1.5 },

      // "'Ku di se-be-lah-mu"
      { notes: 'D4', dur: 0.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'F#4', dur: 1 },
      { notes: 'A4', dur: 1 },
      { notes: 'B4', dur: 1 },
      { notes: 'A4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'F#4', dur: 1 },
      { notes: 'D4', dur: 3 },
    ]
  ),

  createSong(
    {
      id: 'ini-abadi-perunggu',
      title: 'Ini Abadi',
      artist: 'Perunggu',
      difficulty: 'intermediate',
      genre: 'Indie Rock',
      keySignature: 'G Major',
      bpm: 94,
      hasChords: true,
      description:
        'Akor piano voice-leading halus di rentang tengah (D#3–F4, tanpa lompatan jauh) dari Intro/Verse G – F – Em – D#, Pre-Chorus D – Em – C, hingga Reff G – Dm – Am – Cm.',
    },
    [
      // Intro / Verse 1: G - F - Em - D# (smooth chromatic walk-down)
      { notes: ['G3', 'B3', 'D4'], dur: 2, hand: 'left', chordLabel: 'G Major' },
      { notes: ['G3', 'B3', 'D4'], dur: 2, hand: 'left', chordLabel: 'G Major' },
      { notes: ['F3', 'A3', 'C4'], dur: 2, hand: 'left', chordLabel: 'F Major' },
      { notes: ['F3', 'A3', 'C4'], dur: 2, hand: 'left', chordLabel: 'F Major' },
      { notes: ['E3', 'G3', 'B3'], dur: 2, hand: 'left', chordLabel: 'E Minor' },
      { notes: ['E3', 'G3', 'B3'], dur: 2, hand: 'left', chordLabel: 'E Minor' },
      { notes: ['D#3', 'G3', 'A#3'], dur: 2, hand: 'left', chordLabel: 'D# Major' },
      { notes: ['D#3', 'G3', 'A#3'], dur: 2, hand: 'left', chordLabel: 'D# Major' },

      // Pre-Chorus: D - Em - C (close inversions, minimal hand jump)
      { notes: ['F#3', 'A3', 'D4'], dur: 2, hand: 'left', chordLabel: 'D Major' },
      { notes: ['E3', 'G3', 'B3'], dur: 2, hand: 'left', chordLabel: 'E Minor' },
      { notes: ['E3', 'G3', 'C4'], dur: 4, hand: 'left', chordLabel: 'C Major' },
      { notes: ['F#3', 'A3', 'D4'], dur: 2, hand: 'left', chordLabel: 'D Major' },
      { notes: ['E3', 'G3', 'B3'], dur: 2, hand: 'left', chordLabel: 'E Minor' },
      { notes: ['E3', 'G3', 'C4'], dur: 2, hand: 'left', chordLabel: 'C Major' },
      { notes: ['F#3', 'A3', 'D4'], dur: 2, hand: 'left', chordLabel: 'D Major' },

      // Chorus (Reff): G - Dm - Am - Cm (smooth close-position voicings)
      { notes: ['G3', 'B3', 'D4'], dur: 4, hand: 'left', chordLabel: 'G Major' },
      { notes: ['F3', 'A3', 'D4'], dur: 4, hand: 'left', chordLabel: 'D Minor' },
      { notes: ['E3', 'A3', 'C4'], dur: 4, hand: 'left', chordLabel: 'A Minor' },
      { notes: ['G3', 'C4', 'D#4'], dur: 4, hand: 'left', chordLabel: 'C Minor' },

      { notes: ['G3', 'B3', 'D4'], dur: 4, hand: 'left', chordLabel: 'G Major' },
      { notes: ['F3', 'A3', 'D4'], dur: 4, hand: 'left', chordLabel: 'D Minor' },
      { notes: ['E3', 'A3', 'C4'], dur: 4, hand: 'left', chordLabel: 'A Minor' },

      // Bridge / Outro lift: Cm - Dm - D# - F -> G ("Tenangkanlah... ini abadi...")
      { notes: ['G3', 'C4', 'D#4'], dur: 2, hand: 'left', chordLabel: 'C Minor' },
      { notes: ['F3', 'A3', 'D4'], dur: 2, hand: 'left', chordLabel: 'D Minor' },
      { notes: ['G3', 'A#3', 'D#4'], dur: 2, hand: 'left', chordLabel: 'D# Major' },
      { notes: ['A3', 'C4', 'F4'], dur: 2, hand: 'left', chordLabel: 'F Major' },
      { notes: ['G3', 'B3', 'D4'], dur: 4, hand: 'left', chordLabel: 'G Major' },
    ]
  ),

  createSong(
    {
      id: 'twinkle-twinkle',
      title: 'Twinkle Twinkle Little Star',
      artist: 'Traditional',
      difficulty: 'beginner',
      genre: 'Classic & Folk',
      keySignature: 'C Major',
      bpm: 96,
      description:
        'Lagu pemula ideal untuk melatih perpindahan 5 jari tangan kanan di tangga nada C Mayor.',
    },
    [
      { notes: 'C4', dur: 1 },
      { notes: 'C4', dur: 1 },
      { notes: 'G4', dur: 1 },
      { notes: 'G4', dur: 1 },
      { notes: 'A4', dur: 1 },
      { notes: 'A4', dur: 1 },
      { notes: 'G4', dur: 2 },
      { notes: 'F4', dur: 1 },
      { notes: 'F4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'C4', dur: 2 },
      { notes: 'G4', dur: 1 },
      { notes: 'G4', dur: 1 },
      { notes: 'F4', dur: 1 },
      { notes: 'F4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'D4', dur: 2 },
      { notes: 'G4', dur: 1 },
      { notes: 'G4', dur: 1 },
      { notes: 'F4', dur: 1 },
      { notes: 'F4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'D4', dur: 2 },
      { notes: 'C4', dur: 1 },
      { notes: 'C4', dur: 1 },
      { notes: 'G4', dur: 1 },
      { notes: 'G4', dur: 1 },
      { notes: 'A4', dur: 1 },
      { notes: 'A4', dur: 1 },
      { notes: 'G4', dur: 2 },
      { notes: 'F4', dur: 1 },
      { notes: 'F4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'C4', dur: 2 },
    ]
  ),

  createSong(
    {
      id: 'ode-to-joy',
      title: 'Ode to Joy',
      artist: 'Ludwig van Beethoven',
      difficulty: 'beginner',
      genre: 'Classical',
      keySignature: 'C Major',
      bpm: 108,
      description:
        'Tema ikonik Simfoni No. 9 Beethoven. Sangat bagus untuk melatih kelancaran ritme dan legato.',
    },
    [
      { notes: 'E4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'F4', dur: 1 },
      { notes: 'G4', dur: 1 },
      { notes: 'G4', dur: 1 },
      { notes: 'F4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'C4', dur: 1 },
      { notes: 'C4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'E4', dur: 1.5 },
      { notes: 'D4', dur: 0.5 },
      { notes: 'D4', dur: 2 },
      { notes: 'E4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'F4', dur: 1 },
      { notes: 'G4', dur: 1 },
      { notes: 'G4', dur: 1 },
      { notes: 'F4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'C4', dur: 1 },
      { notes: 'C4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'D4', dur: 1.5 },
      { notes: 'C4', dur: 0.5 },
      { notes: 'C4', dur: 2 },
    ]
  ),

  createSong(
    {
      id: 'happy-birthday',
      title: 'Happy Birthday',
      artist: 'Traditional',
      difficulty: 'beginner',
      genre: 'Classic & Folk',
      keySignature: 'C Major',
      bpm: 100,
      description:
        'Melodi klasik dalam birama 3/4 di rentang tengah (G3–G4) yang nyaman untuk semua ukuran keyboard.',
    },
    [
      { notes: 'G3', dur: 0.75 },
      { notes: 'G3', dur: 0.25 },
      { notes: 'A3', dur: 1 },
      { notes: 'G3', dur: 1 },
      { notes: 'C4', dur: 1 },
      { notes: 'B3', dur: 2 },
      { notes: 'G3', dur: 0.75 },
      { notes: 'G3', dur: 0.25 },
      { notes: 'A3', dur: 1 },
      { notes: 'G3', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'C4', dur: 2 },
      { notes: 'G3', dur: 0.75 },
      { notes: 'G3', dur: 0.25 },
      { notes: 'G4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'C4', dur: 1 },
      { notes: 'B3', dur: 1 },
      { notes: 'A3', dur: 2 },
      { notes: 'F4', dur: 0.75 },
      { notes: 'F4', dur: 0.25 },
      { notes: 'E4', dur: 1 },
      { notes: 'C4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'C4', dur: 2 },
    ]
  ),

  createSong(
    {
      id: 'mary-lamb',
      title: 'Mary Had a Little Lamb',
      artist: 'Traditional',
      difficulty: 'beginner',
      genre: 'Classic & Folk',
      keySignature: 'C Major',
      bpm: 104,
      description:
        'Hanya menggunakan 4 nada utama (C4, D4, E4, G4). Cocok untuk sesi latihan pertama Anda.',
    },
    [
      { notes: 'E4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'C4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'E4', dur: 2 },
      { notes: 'D4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'D4', dur: 2 },
      { notes: 'E4', dur: 1 },
      { notes: 'G4', dur: 1 },
      { notes: 'G4', dur: 2 },
      { notes: 'E4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'C4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'E4', dur: 1 },
      { notes: 'D4', dur: 1 },
      { notes: 'C4', dur: 3 },
    ]
  ),

  createSong(
    {
      id: 'basic-chords-pop',
      title: 'Basic Pop Chords (C - G - Am - F)',
      artist: 'KeySense Chord Lab',
      difficulty: 'intermediate',
      genre: 'Pop & Chords',
      keySignature: 'C Major',
      bpm: 82,
      hasChords: true,
      description:
        'Latihan akor triad dasar (C, G, Am, F, Dm) dengan voicing berdekatan agar perpindahan jari halus.',
    },
    [
      { notes: ['C4', 'E4', 'G4'], dur: 2, hand: 'left', chordLabel: 'C Major' },
      { notes: ['C4', 'E4', 'G4'], dur: 2, hand: 'left', chordLabel: 'C Major' },
      { notes: ['B3', 'D4', 'G4'], dur: 2, hand: 'left', chordLabel: 'G Major' },
      { notes: ['B3', 'D4', 'G4'], dur: 2, hand: 'left', chordLabel: 'G Major' },
      { notes: ['A3', 'C4', 'E4'], dur: 2, hand: 'left', chordLabel: 'A Minor' },
      { notes: ['A3', 'C4', 'E4'], dur: 2, hand: 'left', chordLabel: 'A Minor' },
      { notes: ['A3', 'C4', 'F4'], dur: 2, hand: 'left', chordLabel: 'F Major' },
      { notes: ['A3', 'C4', 'F4'], dur: 2, hand: 'left', chordLabel: 'F Major' },
      { notes: ['A3', 'D4', 'F4'], dur: 2, hand: 'left', chordLabel: 'D Minor' },
      { notes: ['B3', 'D4', 'G4'], dur: 2, hand: 'left', chordLabel: 'G Major' },
      { notes: ['C4', 'E4', 'G4'], dur: 4, hand: 'left', chordLabel: 'C Major' },
    ]
  ),

  createSong(
    {
      id: 'fur-elise',
      title: 'Für Elise (Main Theme)',
      artist: 'Ludwig van Beethoven',
      difficulty: 'intermediate',
      genre: 'Classical',
      keySignature: 'A Minor',
      bpm: 110,
      description:
        'Intro terkenal dalam kunci A Minor yang memperkenalkan tuts hitam (D#5 dan G#4).',
    },
    [
      { notes: 'E5', dur: 0.5 },
      { notes: 'D#5', dur: 0.5 },
      { notes: 'E5', dur: 0.5 },
      { notes: 'D#5', dur: 0.5 },
      { notes: 'E5', dur: 0.5 },
      { notes: 'B4', dur: 0.5 },
      { notes: 'D5', dur: 0.5 },
      { notes: 'C5', dur: 0.5 },
      { notes: 'A4', dur: 1.5 },
      { notes: 'C4', dur: 0.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'B4', dur: 1.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'G#4', dur: 0.5 },
      { notes: 'B4', dur: 0.5 },
      { notes: 'C5', dur: 1.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'E5', dur: 0.5 },
      { notes: 'D#5', dur: 0.5 },
      { notes: 'E5', dur: 0.5 },
      { notes: 'D#5', dur: 0.5 },
      { notes: 'E5', dur: 0.5 },
      { notes: 'B4', dur: 0.5 },
      { notes: 'D5', dur: 0.5 },
      { notes: 'C5', dur: 0.5 },
      { notes: 'A4', dur: 1.5 },
      { notes: 'C4', dur: 0.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'A4', dur: 0.5 },
      { notes: 'B4', dur: 1.5 },
      { notes: 'E4', dur: 0.5 },
      { notes: 'C5', dur: 0.5 },
      { notes: 'B4', dur: 0.5 },
      { notes: 'A4', dur: 2 },
    ]
  ),

  createSong(
    {
      id: 'canon-in-d',
      title: 'Canon in D (Melody)',
      artist: 'Johann Pachelbel',
      difficulty: 'advanced',
      genre: 'Classical',
      keySignature: 'D Major',
      bpm: 92,
      description:
        'Komposisi barok elegan dengan nada tinggi F#5 dan C#5 serta transisi melodi cepat.',
    },
    [
      { notes: 'F#5', dur: 2 },
      { notes: 'E5', dur: 2 },
      { notes: 'D5', dur: 2 },
      { notes: 'C#5', dur: 2 },
      { notes: 'B4', dur: 2 },
      { notes: 'A4', dur: 2 },
      { notes: 'B4', dur: 2 },
      { notes: 'C#5', dur: 2 },
      { notes: 'D5', dur: 1 },
      { notes: 'F#5', dur: 1 },
      { notes: 'A5', dur: 1 },
      { notes: 'G5', dur: 1 },
      { notes: 'F#5', dur: 1 },
      { notes: 'D5', dur: 1 },
      { notes: 'F#5', dur: 1 },
      { notes: 'E5', dur: 1 },
      { notes: 'D5', dur: 1 },
      { notes: 'B4', dur: 1 },
      { notes: 'D5', dur: 1 },
      { notes: 'A4', dur: 1 },
      { notes: 'G4', dur: 1 },
      { notes: 'B4', dur: 1 },
      { notes: 'A4', dur: 1 },
      { notes: 'G4', dur: 1 },
      { notes: 'F#4', dur: 1 },
      { notes: 'A4', dur: 1 },
      { notes: 'D5', dur: 2 },
    ]
  ),
];

export function getSongById(id: string): Song | undefined {
  return SONGS.find((s) => s.id === id);
}
