import type { MascotId } from './mascots';

export type Emotion = 'joy' | 'sad' | 'angry' | 'sleepy';
export type SpriteOwner = 'gopher' | MascotId;

export const EMOTION_KEYS: Emotion[] = ['joy', 'sad', 'angry', 'sleepy'];

export const EMOTION_LABELS: Record<Emotion, string> = {
  joy: 'Радость',
  sad: 'Грусть',
  angry: 'Злость',
  sleepy: 'Сон',
};

const files = import.meta.glob('../assets/sprites/*/*.webp', {
  eager: true,
  import: 'default',
}) as Record<string, string>;

function lookup(owner: SpriteOwner, emotion: Emotion): string | undefined {
  return files[`../assets/sprites/${owner}/${emotion}.webp`];
}

function buildSet(owner: SpriteOwner): Record<Emotion, string> {
  const joy = lookup(owner, 'joy') ?? '';
  return {
    joy,
    sad: lookup(owner, 'sad') ?? joy,
    angry: lookup(owner, 'angry') ?? joy,
    sleepy: lookup(owner, 'sleepy') ?? joy,
  };
}

/** Спрайты настроений, сгенерированные через close_router (Nano Banana 2) по референсам маскотов. */
export const SPRITES: Record<SpriteOwner, Record<Emotion, string>> = {
  gopher: buildSet('gopher'),
  owl: buildSet('owl'),
  cat: buildSet('cat'),
  android: buildSet('android'),
  cube: buildSet('cube'),
  bird: buildSet('bird'),
  dba: buildSet('dba'),
  snake: buildSet('snake'),
  ds: buildSet('ds'),
};

export function spriteFor(owner: SpriteOwner, emotion: Emotion): string | undefined {
  const set = SPRITES[owner];
  if (!set) return undefined;
  return set[emotion] || set.joy || undefined;
}
