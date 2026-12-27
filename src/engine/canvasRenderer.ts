import type { RuntimeSongNote } from '../types/music';
import { midiToNoteName, type PianoKeyGeometry } from '../utils/musicTheory';

export interface HitParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface CanvasRenderState {
  notes: RuntimeSongNote[];
  currentTimeSec: number;
  lookaheadSec: number;
  keyMap: Map<number, PianoKeyGeometry>;
  keys: PianoKeyGeometry[];
  isWaiting: boolean;
  particles: HitParticle[];
}

export function spawnHitParticles(
  particles: HitParticle[],
  midis: number[],
  keyMap: Map<number, PianoKeyGeometry>,
  canvasWidth: number,
  canvasHeight: number,
  color = '#34d399'
) {
  midis.forEach((midi) => {
    const geo = keyMap.get(midi);
    if (!geo) return;
    const cx = (geo.xNorm + geo.widthNorm / 2) * canvasWidth;
    const cy = canvasHeight - 8;

    for (let i = 0; i < 12; i++) {
      const angle = -Math.PI * (0.15 + Math.random() * 0.7);
      const speed = 70 + Math.random() * 170;
      particles.push({
        x: cx + (Math.random() - 0.5) * 16,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.35,
        color,
        size: 2.5 + Math.random() * 3.5,
      });
    }
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/**
 * 60 FPS Synthesia-style Falling Notes Renderer aligned pixel-perfectly to the Virtual Piano.
 */
export function renderFallingNotesCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  state: CanvasRenderState,
  deltaSec: number
) {
  const { notes, currentTimeSec, lookaheadSec, keyMap, keys, isWaiting, particles } = state;
  const strikeY = height - 6;
  const pxPerSec = strikeY / lookaheadSec;

  // 1. Background gradient
  const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
  bgGrad.addColorStop(0, '#070b16');
  bgGrad.addColorStop(0.75, '#0c1326');
  bgGrad.addColorStop(1, '#111b35');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Vertical lane guides aligned with piano keys
  for (const key of keys) {
    const x = key.xNorm * width;
    const w = key.widthNorm * width;
    if (key.isBlack) {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
      ctx.fillRect(x, 0, w, strikeY);
    } else {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, strikeY);
      ctx.stroke();

      // Highlight C octave boundary subtly
      if (key.midi % 12 === 0) {
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, strikeY);
        ctx.stroke();
      }
    }
  }

  // 3. Subtle horizontal beat grid lines scrolling down
  const beatStepSec = 0.5;
  const firstGrid = Math.floor(currentTimeSec / beatStepSec) * beatStepSec;
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.07)';
  ctx.lineWidth = 1;
  for (let t = firstGrid; t <= currentTimeSec + lookaheadSec + beatStepSec; t += beatStepSec) {
    const y = strikeY - (t - currentTimeSec) * pxPerSec;
    if (y >= 0 && y <= strikeY) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  }

  // 4. Falling note blocks
  const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 160);

  for (const note of notes) {
    const timeToStart = note.startSec - currentTimeSec;
    const timeToEnd = note.startSec + note.durationSec - currentTimeSec;

    // Cull off-screen notes
    if (timeToStart > lookaheadSec + 0.2) continue;
    if (timeToEnd < -0.6) continue;

    const yBottom = strikeY - timeToStart * pxPerSec;
    const rawHeight = Math.max(24, note.durationSec * pxPerSec - 4);
    const yTop = yBottom - rawHeight;

    note.midi.forEach((midi, idx) => {
      const geo = keyMap.get(midi);
      if (!geo) return;

      const pad = geo.isBlack ? 1.5 : 3;
      const x = geo.xNorm * width + pad;
      const w = Math.max(10, geo.widthNorm * width - pad * 2);

      // Color scheme based on evaluation status & hand
      let topColor = note.hand === 'left' ? '#818cf8' : '#38bdf8';
      let bottomColor = note.hand === 'left' ? '#4f46e5' : '#0284c7';
      let glowColor = 'rgba(56, 189, 248, 0.35)';
      let alpha = 1;

      if (note.status === 'hit') {
        topColor = '#34d399';
        bottomColor = '#059669';
        glowColor = 'rgba(52, 211, 153, 0.55)';
        alpha = 0.85;
      } else if (note.status === 'missed') {
        topColor = '#fb7185';
        bottomColor = '#be123c';
        glowColor = 'rgba(244, 63, 94, 0.45)';
        alpha = 0.65;
      } else if (note.status === 'active') {
        topColor = '#67e8f9';
        bottomColor = '#0ea5e9';
        glowColor = `rgba(56, 189, 248, ${0.45 + pulse * 0.45})`;
      }

      ctx.save();
      ctx.globalAlpha = alpha;

      if (note.status === 'active' || note.status === 'hit') {
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = note.status === 'active' ? 14 + pulse * 10 : 12;
      }

      const grad = ctx.createLinearGradient(x, yTop, x, yBottom);
      grad.addColorStop(0, topColor);
      grad.addColorStop(1, bottomColor);
      ctx.fillStyle = grad;

      drawRoundedRect(ctx, x, yTop, w, rawHeight, 7);
      ctx.fill();

      // Glossy top highlight edge
      ctx.shadowBlur = 0;
      ctx.strokeStyle =
        note.status === 'active'
          ? 'rgba(255, 255, 255, 0.85)'
          : 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = note.status === 'active' ? 2 : 1;
      ctx.stroke();

      // Note name label inside bar
      const label = midiToNoteName(midi);
      if (rawHeight >= 22 && w >= 18) {
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 ${Math.min(12, Math.max(9, Math.floor(w * 0.44)))}px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(label, x + w / 2, yBottom - 5);
      }

      // Chord badge above the middle note of a chord
      if (note.chordLabel && idx === Math.floor(note.midi.length / 2) && yTop > 18) {
        const badgeText = note.chordLabel;
        ctx.font = '700 11px Inter, sans-serif';
        const tw = ctx.measureText(badgeText).width + 14;
        const bx = Math.max(8, Math.min(width - tw - 8, x + w / 2 - tw / 2));
        const by = yTop - 24;
        ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
        drawRoundedRect(ctx, bx, by, tw, 20, 6);
        ctx.fill();
        ctx.strokeStyle = 'rgba(129, 140, 248, 0.65)';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#e0e7ff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(badgeText, bx + tw / 2, by + 10);
      }

      ctx.restore();
    });
  }

  // 5. Strike line right above the Virtual Piano keys
  const strikeGrad = ctx.createLinearGradient(0, strikeY - 2, 0, strikeY + 4);
  if (isWaiting) {
    strikeGrad.addColorStop(0, `rgba(56, 189, 248, ${0.65 + pulse * 0.35})`);
    strikeGrad.addColorStop(1, 'rgba(14, 165, 233, 0.15)');
  } else {
    strikeGrad.addColorStop(0, 'rgba(56, 189, 248, 0.6)');
    strikeGrad.addColorStop(1, 'rgba(15, 23, 42, 0.1)');
  }
  ctx.fillStyle = strikeGrad;
  ctx.fillRect(0, strikeY - 2, width, 5);

  // 6. Update and draw celebration particles
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life += deltaSec;
    if (p.life >= p.maxLife) {
      particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * deltaSec;
    p.y += p.vy * deltaSec;
    p.vy += 280 * deltaSec; // gentle gravity

    const t = 1 - p.life / p.maxLife;
    ctx.save();
    ctx.globalAlpha = t;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * t, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
