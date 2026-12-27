import type { DetectedChord } from '../types/music';
import { NOTE_NAMES } from '../utils/musicTheory';

interface ChordTemplate {
  name: string;
  shortName: string;
  root: number;
  quality: 'major' | 'minor';
  pitchClasses: number[];
  vector: Float32Array;
}

/**
 * Build 24 triad templates (12 Major + 12 Minor) for Chromagram / PCP matching.
 */
function createTriadTemplates(): ChordTemplate[] {
  const templates: ChordTemplate[] = [];

  for (let root = 0; root < 12; root++) {
    // Major triad: root, +4, +7
    const majPCs = [root, (root + 4) % 12, (root + 7) % 12];
    const majVec = new Float32Array(12);
    majVec[majPCs[0]] = 1.0;
    majVec[majPCs[1]] = 0.9;
    majVec[majPCs[2]] = 0.95;

    templates.push({
      name: `${NOTE_NAMES[root]} Major`,
      shortName: NOTE_NAMES[root],
      root,
      quality: 'major',
      pitchClasses: majPCs,
      vector: normalizeVector(majVec),
    });

    // Minor triad: root, +3, +7
    const minPCs = [root, (root + 3) % 12, (root + 7) % 12];
    const minVec = new Float32Array(12);
    minVec[minPCs[0]] = 1.0;
    minVec[minPCs[1]] = 0.9;
    minVec[minPCs[2]] = 0.95;

    templates.push({
      name: `${NOTE_NAMES[root]} Minor`,
      shortName: `${NOTE_NAMES[root]}m`,
      root,
      quality: 'minor',
      pitchClasses: minPCs,
      vector: normalizeVector(minVec),
    });
  }

  return templates;
}

function normalizeVector(v: Float32Array): Float32Array {
  let norm = 0;
  for (let i = 0; i < v.length; i++) norm += v[i] * v[i];
  norm = Math.sqrt(norm);
  if (norm < 1e-8) return v;
  const out = new Float32Array(v.length);
  for (let i = 0; i < v.length; i++) out[i] = v[i] / norm;
  return out;
}

const TRIAD_TEMPLATES = createTriadTemplates();

/**
 * Computes a 12-bin Pitch Class Profile (Chromagram) from FFT magnitude spectrum (dB)
 * and matches against Major/Minor triad templates.
 */
export function detectChordFromSpectrum(
  freqDataDb: Float32Array,
  sampleRate: number,
  fftSize: number
): DetectedChord | null {
  const chroma = new Float32Array(12);
  const binHz = sampleRate / fftSize;

  // Focus on piano chord region: C2 (65.4 Hz) to C6 (1046.5 Hz)
  const minBin = Math.max(1, Math.floor(65.4 / binHz));
  const maxBin = Math.min(freqDataDb.length - 1, Math.ceil(1046.5 / binHz));

  let maxMag = 0;
  for (let bin = minBin; bin <= maxBin; bin++) {
    const db = freqDataDb[bin];
    if (db < -72) continue;
    // Convert dB to linear amplitude above noise floor
    const mag = Math.pow(10, db / 20);
    if (mag > maxMag) maxMag = mag;

    const freq = bin * binHz;
    const midiFloat = 69 + 12 * Math.log2(freq / 440);
    const nearestMidi = Math.round(midiFloat);
    const dist = Math.abs(midiFloat - nearestMidi);

    // Narrow spectral weighting around true semitone centers
    if (dist < 0.35) {
      const weight = Math.cos((dist / 0.35) * (Math.PI / 2));
      const pc = ((nearestMidi % 12) + 12) % 12;
      chroma[pc] += mag * weight;
    }
  }

  if (maxMag < 0.0025) return null;

  // Normalize chromagram and count active pitch classes
  let maxChroma = 0;
  for (let i = 0; i < 12; i++) {
    if (chroma[i] > maxChroma) maxChroma = chroma[i];
  }
  if (maxChroma < 1e-6) return null;

  // Require at least 2 strong pitch classes (to distinguish chords from single notes)
  let strongNotes = 0;
  for (let i = 0; i < 12; i++) {
    if (chroma[i] >= maxChroma * 0.28) strongNotes++;
  }
  if (strongNotes < 2) return null;

  const normChroma = normalizeVector(chroma);

  let bestTemplate: ChordTemplate | null = null;
  let bestScore = 0;

  for (const tpl of TRIAD_TEMPLATES) {
    let dot = 0;
    for (let i = 0; i < 12; i++) {
      dot += normChroma[i] * tpl.vector[i];
    }

    // Verify all 3 chord tones have meaningful presence (at least 2 strong + 1 present)
    const tonesPresent = tpl.pitchClasses.filter(
      (pc) => chroma[pc] >= maxChroma * 0.2
    ).length;

    if (tonesPresent >= 3 && dot > bestScore) {
      bestScore = dot;
      bestTemplate = tpl;
    }
  }

  if (!bestTemplate || bestScore < 0.78) return null;

  return {
    name: bestTemplate.name,
    shortName: bestTemplate.shortName,
    root: bestTemplate.root,
    quality: bestTemplate.quality,
    pitchClasses: bestTemplate.pitchClasses,
    confidence: Math.min(1, bestScore),
  };
}
