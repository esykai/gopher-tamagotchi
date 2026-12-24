import type { FxKind } from './game';

export type SceneFx = FxKind;

const bus = new EventTarget();

export function emitFx(fx: SceneFx): void {
  bus.dispatchEvent(new CustomEvent<SceneFx>('fx', { detail: fx }));
}

export function onFx(handler: (fx: SceneFx) => void): () => void {
  const listener = (event: Event) => handler((event as CustomEvent<SceneFx>).detail);
  bus.addEventListener('fx', listener);
  return () => bus.removeEventListener('fx', listener);
}
