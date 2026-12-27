import type {
  DetectedChord,
  DetectedNote,
  PracticeLiveStats,
  PracticeMode,
  RuntimeSongNote,
  SessionResult,
  Song,
} from '../types/music';
import { midiToNoteName } from '../utils/musicTheory';

export interface PracticeEngineCallbacks {
  onHit?: (note: RuntimeSongNote) => void;
  onWrong?: (expected: RuntimeSongNote, detectedMidi: number) => void;
  onGuideTrigger?: (note: RuntimeSongNote) => void;
  onComplete?: (result: SessionResult) => void;
}

export class PracticeEngine {
  private song: Song;
  private mode: PracticeMode;
  private tempoScale: number;
  private callbacks: PracticeEngineCallbacks;

  public notes: RuntimeSongNote[] = [];
  public currentTimeSec = 0;
  public totalDurationSec = 0;
  public isPlaying = false;
  public isCompleted = false;

  // Stats
  private score = 0;
  private hits = 0;
  private misses = 0;
  private wrongAttempts = 0;
  private streak = 0;
  private maxStreak = 0;

  // Wait-mode & onset tracking
  private activeNoteIndex = 0;
  private isWaiting = false;
  private waitingNote: RuntimeSongNote | null = null;
  private guidePlayedIds = new Set<string>();

  // Prevents a single sustained acoustic note from clearing two consecutive identical notes
  private lastHitMidi: number | null = null;
  private lastHitTimestamp = 0;
  private sawSilenceSinceLastHit = true;

  // Debounce wrong note feedback so holding a wrong key doesn't spam errors
  private lastWrongMidi: number | null = null;
  private lastWrongTimestamp = 0;
  private lastFeedback: PracticeLiveStats['lastFeedback'] = null;

  constructor(
    song: Song,
    mode: PracticeMode = 'wait_mode',
    tempoScale = 1,
    callbacks: PracticeEngineCallbacks = {}
  ) {
    this.song = song;
    this.mode = mode;
    this.tempoScale = tempoScale;
    this.callbacks = callbacks;
    this.reset();
  }

  public reset() {
    const secPerBeat = 60 / (this.song.bpm * this.tempoScale);
    this.notes = this.song.notes.map((n) => ({
      ...n,
      startSec: n.beat * secPerBeat,
      durationSec: n.duration * secPerBeat,
      status: 'upcoming',
    }));

    const lastNote = this.notes[this.notes.length - 1];
    this.totalDurationSec = lastNote
      ? lastNote.startSec + lastNote.durationSec + 1.2
      : 10;

    this.currentTimeSec = 0;
    this.isPlaying = false;
    this.isCompleted = false;
    this.score = 0;
    this.hits = 0;
    this.misses = 0;
    this.wrongAttempts = 0;
    this.streak = 0;
    this.maxStreak = 0;
    this.activeNoteIndex = 0;
    this.isWaiting = false;
    this.waitingNote = null;
    this.guidePlayedIds.clear();
    this.lastHitMidi = null;
    this.lastHitTimestamp = 0;
    this.sawSilenceSinceLastHit = true;
    this.lastWrongMidi = null;
    this.lastWrongTimestamp = 0;
    this.lastFeedback = null;
  }

  public setMode(mode: PracticeMode) {
    this.mode = mode;
    if (mode === 'play_along') {
      this.isWaiting = false;
      this.waitingNote = null;
    }
  }

  public setTempoScale(scale: number) {
    const clamped = Math.max(0.4, Math.min(1.5, scale));
    const ratio = this.tempoScale / clamped;
    this.tempoScale = clamped;
    this.currentTimeSec *= ratio;
    const secPerBeat = 60 / (this.song.bpm * this.tempoScale);
    this.notes.forEach((n) => {
      n.startSec = n.beat * secPerBeat;
      n.durationSec = n.duration * secPerBeat;
    });
    const lastNote = this.notes[this.notes.length - 1];
    this.totalDurationSec = lastNote
      ? lastNote.startSec + lastNote.durationSec + 1.2
      : 10;
  }

  public play() {
    if (this.isCompleted) {
      this.reset();
    }
    this.isPlaying = true;
  }

  public pause() {
    this.isPlaying = false;
  }

  /**
   * Advances simulation clock by deltaSec (called on requestAnimationFrame @ 60 FPS).
   */
  public tick(deltaSec: number) {
    if (!this.isPlaying || this.isCompleted) return;

    // Advance pointer past already completed notes
    while (
      this.activeNoteIndex < this.notes.length &&
      (this.notes[this.activeNoteIndex].status === 'hit' ||
        this.notes[this.activeNoteIndex].status === 'missed')
    ) {
      this.activeNoteIndex++;
    }

    const nextNote = this.notes[this.activeNoteIndex] ?? null;

    if (this.mode === 'wait_mode') {
      if (nextNote) {
        const proposedTime = this.currentTimeSec + deltaSec;
        if (proposedTime >= nextNote.startSec) {
          this.currentTimeSec = nextNote.startSec;
          nextNote.status = 'active';
          this.isWaiting = true;
          this.waitingNote = nextNote;
          this.triggerGuideOnce(nextNote);
          return;
        }
      }
      this.isWaiting = false;
      this.waitingNote = null;
      this.currentTimeSec += deltaSec;
    } else {
      // Play-along mode
      this.isWaiting = false;
      this.waitingNote = null;
      this.currentTimeSec += deltaSec;

      for (let i = this.activeNoteIndex; i < this.notes.length; i++) {
        const n = this.notes[i];
        if (n.status === 'hit' || n.status === 'missed') continue;

        if (this.currentTimeSec >= n.startSec - 0.04) {
          this.triggerGuideOnce(n);
        }

        if (Math.abs(this.currentTimeSec - n.startSec) <= 0.32) {
          n.status = 'active';
        } else if (this.currentTimeSec > n.startSec + 0.36) {
          n.status = 'missed';
          this.misses++;
          this.streak = 0;
          this.lastFeedback = {
            type: 'miss',
            expected: this.formatTargetLabel(n),
            timestamp: performance.now(),
          };
        }
      }
    }

    // Check song completion
    const allEvaluated = this.notes.every(
      (n) => n.status === 'hit' || n.status === 'missed'
    );
    if (allEvaluated && this.currentTimeSec >= this.totalDurationSec - 0.6) {
      this.finishSession();
    }
  }

  private triggerGuideOnce(note: RuntimeSongNote) {
    if (this.guidePlayedIds.has(note.id)) return;
    this.guidePlayedIds.add(note.id);
    this.callbacks.onGuideTrigger?.(note);
  }

  /**
   * Call when microphone silence is detected (below noise gate) so repeated identical notes can re-trigger cleanly.
   */
  public notifySilence() {
    this.sawSilenceSinceLastHit = true;
  }

  /**
   * Processes incoming acoustic or virtual piano input.
   */
  public processInput(
    detectedNote: DetectedNote | null,
    detectedChord: DetectedChord | null,
    options: { isManualTap?: boolean; manualChordMidis?: number[] } = {}
  ) {
    if (!this.isPlaying || this.isCompleted) return;

    const now = performance.now();
    if (!detectedNote && !detectedChord && !options.manualChordMidis?.length) {
      this.sawSilenceSinceLastHit = true;
      return;
    }

    // Find the current candidate target note
    const target = this.getCurrentTargetNote();
    if (!target) return;

    const isChordTarget = target.midi.length > 1;
    let matched = false;

    if (isChordTarget) {
      const targetPCs = target.midi.map((m) => ((m % 12) + 12) % 12);

      // 1) Match via Chromagram chord detector
      if (detectedChord) {
        const chordMatch = targetPCs.every((pc) =>
          detectedChord.pitchClasses.includes(pc)
        );
        if (chordMatch) matched = true;
      }

      // 2) Match via manual multi-key tap or tapping root note in virtual piano helper
      if (!matched && options.manualChordMidis && options.manualChordMidis.length > 0) {
        const tappedPCs = options.manualChordMidis.map((m) => ((m % 12) + 12) % 12);
        if (targetPCs.every((pc) => tappedPCs.includes(pc))) {
          matched = true;
        }
      }

      // 3) Fallback: if user taps a single key of a chord on virtual keyboard or plays arpeggiated root
      if (!matched && options.isManualTap && detectedNote) {
        if (target.midi.includes(detectedNote.midi)) {
          matched = true;
        }
      }
    } else {
      const targetMidi = target.midi[0];
      if (detectedNote) {
        const isSameAsLastHit =
          !options.isManualTap &&
          this.lastHitMidi === detectedNote.midi &&
          !this.sawSilenceSinceLastHit &&
          now - this.lastHitTimestamp < 380;

        if (!isSameAsLastHit && detectedNote.midi === targetMidi) {
          matched = true;
        }
      }
    }

    if (matched) {
      target.status = 'hit';
      this.hits++;
      this.streak++;
      if (this.streak > this.maxStreak) this.maxStreak = this.streak;
      const streakBonus = Math.min(50, this.streak * 5);
      this.score += 100 + streakBonus;

      this.isWaiting = false;
      this.waitingNote = null;
      this.lastHitMidi = detectedNote?.midi ?? target.midi[0];
      this.lastHitTimestamp = now;
      this.sawSilenceSinceLastHit = false;
      this.lastWrongMidi = null;

      this.lastFeedback = {
        type: 'hit',
        expected: this.formatTargetLabel(target),
        detected: detectedChord?.shortName ?? detectedNote?.name,
        timestamp: now,
      };

      this.callbacks.onHit?.(target);

      // Advance index if we hit the active index
      while (
        this.activeNoteIndex < this.notes.length &&
        (this.notes[this.activeNoteIndex].status === 'hit' ||
          this.notes[this.activeNoteIndex].status === 'missed')
      ) {
        this.activeNoteIndex++;
      }

      // If that was the final note in wait mode, let it finish smoothly
      if (this.activeNoteIndex >= this.notes.length && this.mode === 'wait_mode') {
        setTimeout(() => {
          if (!this.isCompleted && this.isPlaying) {
            this.finishSession();
          }
        }, 650);
      }
      return;
    }

    // Wrong note evaluation (only when actively waiting or inside hit window)
    if (detectedNote && (this.isWaiting || target.status === 'active')) {
      const isExpectedTone = target.midi.includes(detectedNote.midi);
      const isJustReleasedPrevHit =
        !options.isManualTap &&
        this.lastHitMidi === detectedNote.midi &&
        now - this.lastHitTimestamp < 420;

      if (!isExpectedTone && !isJustReleasedPrevHit) {
        const sameWrongRecently =
          this.lastWrongMidi === detectedNote.midi &&
          now - this.lastWrongTimestamp < 550;

        if (!sameWrongRecently) {
          this.wrongAttempts++;
          this.streak = 0;
          this.lastWrongMidi = detectedNote.midi;
          this.lastWrongTimestamp = now;
          this.lastFeedback = {
            type: 'wrong',
            expected: this.formatTargetLabel(target),
            detected: detectedNote.name,
            timestamp: now,
          };
          this.callbacks.onWrong?.(target, detectedNote.midi);
        }
      }
    }
  }

  public getCurrentTargetNote(): RuntimeSongNote | null {
    if (this.waitingNote && this.waitingNote.status === 'active') {
      return this.waitingNote;
    }

    // Look for an active or close-to-strike upcoming note
    for (let i = this.activeNoteIndex; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.status === 'hit' || n.status === 'missed') continue;
      const diff = n.startSec - this.currentTimeSec;
      if (diff <= 0.28 && diff >= -0.35) {
        return n;
      }
      break;
    }
    return null;
  }

  public getTargetMidis(): number[] {
    const next = this.notes[this.activeNoteIndex];
    if (!next) return [];
    // Highlight upcoming target when within 0.8s or actively waiting
    if (this.isWaiting || next.startSec - this.currentTimeSec <= 0.85) {
      return next.midi;
    }
    return [];
  }

  public getLiveStats(): PracticeLiveStats {
    const totalAttempts = this.hits + this.misses + this.wrongAttempts;
    const accuracyPct =
      totalAttempts === 0 ? 100 : Math.round((this.hits / totalAttempts) * 100);
    const progressPct =
      this.notes.length === 0
        ? 0
        : Math.min(100, Math.round((this.activeNoteIndex / this.notes.length) * 100));

    return {
      score: this.score,
      hits: this.hits,
      misses: this.misses,
      wrongAttempts: this.wrongAttempts,
      streak: this.streak,
      maxStreak: this.maxStreak,
      accuracyPct,
      progressPct,
      isWaiting: this.isWaiting,
      waitingLabel: this.waitingNote ? this.formatTargetLabel(this.waitingNote) : null,
      lastFeedback: this.lastFeedback,
    };
  }

  private formatTargetLabel(note: RuntimeSongNote): string {
    if (note.chordLabel) return note.chordLabel;
    return note.midi.map((m) => midiToNoteName(m)).join(' + ');
  }

  private finishSession() {
    this.isCompleted = true;
    this.isPlaying = false;
    const stats = this.getLiveStats();

    let stars: 1 | 2 | 3 = 1;
    if (stats.accuracyPct >= 90 && this.misses === 0) stars = 3;
    else if (stats.accuracyPct >= 75) stars = 2;

    const result: SessionResult = {
      id: `sess-${Date.now()}`,
      songId: this.song.id,
      songTitle: this.song.title,
      accuracyPct: stats.accuracyPct,
      score: this.score,
      hits: this.hits,
      misses: this.misses,
      wrongAttempts: this.wrongAttempts,
      maxStreak: this.maxStreak,
      stars,
      mode: this.mode,
      completedAt: new Date().toISOString(),
    };

    this.callbacks.onComplete?.(result);
  }
}
