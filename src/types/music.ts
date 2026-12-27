export type Difficulty = 'beginner' | 'intermediate' | 'advanced';

export type PracticeMode = 'wait_mode' | 'play_along';

export interface SongNote {
  id: string;
  /** MIDI note number(s). Single element for monophonic note, multiple for chord. */
  midi: number[];
  /** Start time in beats from beat 0 */
  beat: number;
  /** Duration in beats */
  duration: number;
  /** Hand hint for visual coloring */
  hand: 'right' | 'left';
  /** Optional display label (e.g., "C Major", "Am") for chord notes */
  chordLabel?: string;
}

export interface Song {
  id: string;
  title: string;
  artist: string;
  difficulty: Difficulty;
  genre: string;
  keySignature: string;
  bpm: number;
  durationSec: number;
  description: string;
  /** Min and max MIDI note for optimal virtual keyboard framing */
  minMidi: number;
  maxMidi: number;
  /** Whether the song focuses on chords */
  hasChords?: boolean;
  notes: SongNote[];
}

export interface DetectedNote {
  midi: number;
  name: string;
  pitchClass: number;
  octave: number;
  frequency: number;
  cents: number;
  clarity: number;
}

export interface DetectedChord {
  name: string;
  shortName: string;
  root: number;
  quality: 'major' | 'minor';
  pitchClasses: number[];
  confidence: number;
}

export interface AudioDetectionFrame {
  note: DetectedNote | null;
  chord: DetectedChord | null;
  rms: number;
  levelPct: number;
  timestamp: number;
}

export type NoteEvaluationStatus = 'upcoming' | 'active' | 'hit' | 'missed';

export interface RuntimeSongNote extends SongNote {
  /** Start time in seconds at current tempo */
  startSec: number;
  /** Duration in seconds at current tempo */
  durationSec: number;
  status: NoteEvaluationStatus;
}

export interface SessionResult {
  id: string;
  songId: string;
  songTitle: string;
  accuracyPct: number;
  score: number;
  hits: number;
  misses: number;
  wrongAttempts: number;
  maxStreak: number;
  stars: 1 | 2 | 3;
  mode: PracticeMode;
  completedAt: string;
}

export interface PracticeLiveStats {
  score: number;
  hits: number;
  misses: number;
  wrongAttempts: number;
  streak: number;
  maxStreak: number;
  accuracyPct: number;
  progressPct: number;
  isWaiting: boolean;
  waitingLabel: string | null;
  lastFeedback: {
    type: 'hit' | 'wrong' | 'miss';
    expected: string;
    detected?: string;
    timestamp: number;
  } | null;
}
