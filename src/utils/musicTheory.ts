export const NOTE_NAMES = [
  'C',
  'C#',
  'D',
  'D#',
  'E',
  'F',
  'F#',
  'G',
  'G#',
  'A',
  'A#',
  'B',
] as const;

export const BLACK_PITCH_CLASSES = new Set([1, 3, 6, 8, 10]);

export function isBlackKey(midi: number): boolean {
  return BLACK_PITCH_CLASSES.has(((midi % 12) + 12) % 12);
}

export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function frequencyToMidiFloat(freq: number): number {
  return 69 + 12 * Math.log2(freq / 440);
}

export function frequencyToNoteInfo(freq: number): {
  midi: number;
  name: string;
  pitchClass: number;
  octave: number;
  cents: number;
} {
  const midiFloat = frequencyToMidiFloat(freq);
  const midi = Math.round(midiFloat);
  const cents = Math.round((midiFloat - midi) * 100);
  const pitchClass = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  const name = `${NOTE_NAMES[pitchClass]}${octave}`;
  return { midi, name, pitchClass, octave, cents };
}

export function midiToNoteName(midi: number): string {
  const pitchClass = ((midi % 12) + 12) % 12;
  const octave = Math.floor(midi / 12) - 1;
  return `${NOTE_NAMES[pitchClass]}${octave}`;
}

export function noteNameToMidi(noteName: string): number {
  const match = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(noteName.trim());
  if (!match) {
    throw new Error(`Invalid note name: ${noteName}`);
  }
  const letter = match[1].toUpperCase();
  const accidental = match[2];
  const octave = parseInt(match[3], 10);

  const baseMap: Record<string, number> = {
    C: 0,
    D: 2,
    E: 4,
    F: 5,
    G: 7,
    A: 9,
    B: 11,
  };
  let pc = baseMap[letter];
  if (accidental === '#') pc += 1;
  if (accidental === 'b') pc -= 1;
  return (octave + 1) * 12 + pc;
}

export interface PianoKeyGeometry {
  midi: number;
  name: string;
  isBlack: boolean;
  /** Normalized x position in [0, 1] relative to total keyboard width */
  xNorm: number;
  /** Normalized width in [0, 1] relative to total keyboard width */
  widthNorm: number;
}

/**
 * Generates pixel-aligned normalized geometry for a piano range [startMidi, endMidi].
 * Shared between the VirtualPiano component and the 60 FPS Canvas Falling Notes renderer
 * so falling bars align 100% accurately with both white and black keys.
 */
export function buildPianoLayout(startMidi: number, endMidi: number): {
  keys: PianoKeyGeometry[];
  whiteKeyCount: number;
  byMidi: Map<number, PianoKeyGeometry>;
} {
  // Ensure boundaries start and end on white keys for clean framing
  let s = startMidi;
  let e = endMidi;
  if (isBlackKey(s)) s -= 1;
  if (isBlackKey(e)) e += 1;

  const whiteMidis: number[] = [];
  for (let m = s; m <= e; m++) {
    if (!isBlackKey(m)) whiteMidis.push(m);
  }

  const whiteKeyCount = whiteMidis.length;
  const whiteWidth = 1 / whiteKeyCount;
  const blackWidth = whiteWidth * 0.62;

  const keys: PianoKeyGeometry[] = [];
  const byMidi = new Map<number, PianoKeyGeometry>();

  let whiteIndex = 0;
  for (let m = s; m <= e; m++) {
    const black = isBlackKey(m);
    if (!black) {
      const geo: PianoKeyGeometry = {
        midi: m,
        name: midiToNoteName(m),
        isBlack: false,
        xNorm: whiteIndex * whiteWidth,
        widthNorm: whiteWidth,
      };
      keys.push(geo);
      byMidi.set(m, geo);
      whiteIndex++;
    } else {
      // Positioned over the boundary between previous white key and next white key
      const pc = ((m % 12) + 12) % 12;
      // Subtle realistic piano key offset for C#/D#/F#/G#/A#
      let offsetBias = 0;
      if (pc === 1 || pc === 6) offsetBias = -0.06;
      if (pc === 3 || pc === 10) offsetBias = 0.06;

      const xNorm = whiteIndex * whiteWidth - blackWidth / 2 + offsetBias * whiteWidth;
      const geo: PianoKeyGeometry = {
        midi: m,
        name: midiToNoteName(m),
        isBlack: true,
        xNorm,
        widthNorm: blackWidth,
      };
      keys.push(geo);
      byMidi.set(m, geo);
    }
  }

  return { keys, whiteKeyCount, byMidi };
}

export function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
