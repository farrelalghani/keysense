import type { SessionResult } from '../types/music';

const SESSIONS_KEY = 'keysense_practice_sessions_v1';
const CALIBRATION_KEY = 'keysense_mic_calibrated_v1';

export function getSavedSessions(): SessionResult[] {
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSessionResult(result: SessionResult): void {
  const existing = getSavedSessions();
  const updated = [result, ...existing].slice(0, 100);
  try {
    localStorage.setItem(SESSIONS_KEY, JSON.stringify(updated));
  } catch {
    // Ignore quota errors
  }
}

export function getBestResultForSong(songId: string): SessionResult | null {
  const sessions = getSavedSessions().filter((s) => s.songId === songId);
  if (sessions.length === 0) return null;
  return sessions.reduce((best, cur) =>
    cur.accuracyPct > best.accuracyPct ||
    (cur.accuracyPct === best.accuracyPct && cur.score > best.score)
      ? cur
      : best
  );
}

export function isMicCalibrated(): boolean {
  try {
    return localStorage.getItem(CALIBRATION_KEY) === 'true';
  } catch {
    return false;
  }
}

export function setMicCalibrated(calibrated: boolean): void {
  try {
    localStorage.setItem(CALIBRATION_KEY, calibrated ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}
