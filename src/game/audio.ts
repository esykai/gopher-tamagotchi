/**
 * Крошечный синтезатор на Web Audio: никаких внешних файлов,
 * только короткие «бипы» в стиле карманной игрушки.
 */

let context: AudioContext | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!context) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    }
    if (context.state === 'suspended') void context.resume();
    return context;
  } catch {
    return null;
  }
}

interface Note {
  frequency: number;
  /** Смещение от начала звука, секунды */
  at?: number;
  /** Длительность, секунды */
  duration?: number;
  type?: OscillatorType;
  volume?: number;
  /** Плавное скольжение к другой частоте */
  slideTo?: number;
}

function playNotes(notes: Note[]): void {
  const ctx = getContext();
  if (!ctx) return;
  const now = ctx.currentTime + 0.01;
  for (const note of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const start = now + (note.at ?? 0);
    const duration = note.duration ?? 0.12;
    const volume = note.volume ?? 0.05;

    osc.type = note.type ?? 'sine';
    osc.frequency.setValueAtTime(note.frequency, start);
    if (note.slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, note.slideTo), start + duration);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  }
}

export type SoundName =
  | 'feed'
  | 'play'
  | 'clean'
  | 'sleep'
  | 'wake'
  | 'love'
  | 'visit'
  | 'buy'
  | 'level'
  | 'gameStart'
  | 'gameCoin'
  | 'gameGold'
  | 'gameBug'
  | 'gameEnd'
  | 'click'
  | 'error';

export function playSound(name: SoundName, muted: boolean): void {
  if (muted) return;
  switch (name) {
    case 'feed':
      playNotes([
        { frequency: 185, at: 0, duration: 0.09, type: 'triangle', volume: 0.07, slideTo: 130 },
        { frequency: 165, at: 0.11, duration: 0.1, type: 'triangle', volume: 0.06, slideTo: 115 },
        { frequency: 392, at: 0.24, duration: 0.12, type: 'sine', volume: 0.04 },
      ]);
      break;
    case 'play':
      playNotes([
        { frequency: 392, at: 0, duration: 0.09, type: 'triangle', volume: 0.05 },
        { frequency: 523, at: 0.08, duration: 0.09, type: 'triangle', volume: 0.05 },
        { frequency: 659, at: 0.16, duration: 0.14, type: 'triangle', volume: 0.05 },
      ]);
      break;
    case 'clean':
      playNotes([
        { frequency: 880, at: 0, duration: 0.07, type: 'sine', volume: 0.035 },
        { frequency: 1175, at: 0.06, duration: 0.07, type: 'sine', volume: 0.035 },
        { frequency: 1568, at: 0.12, duration: 0.16, type: 'sine', volume: 0.035 },
      ]);
      break;
    case 'sleep':
      playNotes([
        { frequency: 392, at: 0, duration: 0.25, type: 'sine', volume: 0.045, slideTo: 262 },
        { frequency: 262, at: 0.26, duration: 0.34, type: 'sine', volume: 0.035, slideTo: 196 },
      ]);
      break;
    case 'wake':
      playNotes([
        { frequency: 330, at: 0, duration: 0.1, type: 'sine', volume: 0.045, slideTo: 660 },
        { frequency: 784, at: 0.13, duration: 0.12, type: 'triangle', volume: 0.045 },
      ]);
      break;
    case 'love':
      playNotes([
        { frequency: 659, at: 0, duration: 0.08, type: 'sine', volume: 0.045 },
        { frequency: 880, at: 0.09, duration: 0.15, type: 'sine', volume: 0.045 },
      ]);
      break;
    case 'visit':
      playNotes([
        { frequency: 262, at: 0, duration: 0.09, type: 'triangle', volume: 0.05 },
        { frequency: 330, at: 0.09, duration: 0.09, type: 'triangle', volume: 0.05 },
        { frequency: 392, at: 0.18, duration: 0.09, type: 'triangle', volume: 0.05 },
        { frequency: 523, at: 0.27, duration: 0.16, type: 'triangle', volume: 0.055 },
      ]);
      break;
    case 'buy':
      playNotes([
        { frequency: 1047, at: 0, duration: 0.07, type: 'square', volume: 0.025 },
        { frequency: 1319, at: 0.08, duration: 0.18, type: 'triangle', volume: 0.045 },
      ]);
      break;
    case 'level':
      playNotes([
        { frequency: 523, at: 0, duration: 0.11, type: 'triangle', volume: 0.055 },
        { frequency: 659, at: 0.11, duration: 0.11, type: 'triangle', volume: 0.055 },
        { frequency: 784, at: 0.22, duration: 0.11, type: 'triangle', volume: 0.06 },
        { frequency: 1047, at: 0.33, duration: 0.34, type: 'triangle', volume: 0.06 },
        { frequency: 1319, at: 0.33, duration: 0.34, type: 'sine', volume: 0.03 },
      ]);
      break;
    case 'gameStart':
      playNotes([
        { frequency: 392, at: 0, duration: 0.07, type: 'square', volume: 0.025 },
        { frequency: 392, at: 0.12, duration: 0.07, type: 'square', volume: 0.025 },
        { frequency: 523, at: 0.24, duration: 0.16, type: 'triangle', volume: 0.05 },
      ]);
      break;
    case 'gameCoin':
      playNotes([{ frequency: 784, at: 0, duration: 0.07, type: 'triangle', volume: 0.045, slideTo: 1047 }]);
      break;
    case 'gameGold':
      playNotes([
        { frequency: 880, at: 0, duration: 0.07, type: 'triangle', volume: 0.05 },
        { frequency: 1175, at: 0.06, duration: 0.08, type: 'triangle', volume: 0.05 },
        { frequency: 1568, at: 0.13, duration: 0.14, type: 'sine', volume: 0.04 },
      ]);
      break;
    case 'gameBug':
      playNotes([{ frequency: 180, at: 0, duration: 0.2, type: 'sawtooth', volume: 0.04, slideTo: 80 }]);
      break;
    case 'gameEnd':
      playNotes([
        { frequency: 523, at: 0, duration: 0.1, type: 'triangle', volume: 0.05 },
        { frequency: 659, at: 0.1, duration: 0.1, type: 'triangle', volume: 0.05 },
        { frequency: 784, at: 0.2, duration: 0.1, type: 'triangle', volume: 0.05 },
        { frequency: 1047, at: 0.3, duration: 0.26, type: 'triangle', volume: 0.055 },
      ]);
      break;
    case 'click':
      playNotes([{ frequency: 620, at: 0, duration: 0.045, type: 'triangle', volume: 0.03 }]);
      break;
    case 'error':
      playNotes([
        { frequency: 196, at: 0, duration: 0.11, type: 'square', volume: 0.025 },
        { frequency: 175, at: 0.1, duration: 0.14, type: 'square', volume: 0.025 },
      ]);
      break;
  }
}
