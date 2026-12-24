import { useCallback, useEffect, useRef, useState } from 'react';
import { emitFx } from './bus';
import { playSound, type SoundName } from './audio';
import {
  ACTION_CONFIG,
  awardGame,
  buyItem,
  dismissWelcome as dismissWelcomeState,
  loadState,
  performAction,
  petGopher,
  saveState,
  tick,
  toggleMuteState,
  visitMascot,
  type ActionKey,
  type FxKind,
  type ResultToast,
  type ShopItemId,
  type TransitionResult,
} from './game';
import type { MascotId } from './mascots';

export interface Toast extends ResultToast {
  id: number;
}

const FX_SOUND: Record<FxKind, SoundName> = {
  feed: 'feed',
  play: 'play',
  clean: 'clean',
  sleep: 'sleep',
  wake: 'wake',
  pet: 'love',
  love: 'love',
  visit: 'visit',
  buy: 'buy',
  level: 'level',
  game: 'gameEnd',
};

function applyInitialState() {
  const now = Date.now();
  const loaded = loadState(now);
  return tick(loaded, now).state;
}

export function useGame() {
  const [state, setState] = useState(applyInitialState);
  const stateRef = useRef(state);
  stateRef.current = state;

  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<number | null>(null);
  const saveTimer = useRef<number | null>(null);
  const toastCounter = useRef(0);

  const showToast = useCallback((next: ResultToast, duration = 2900) => {
    toastCounter.current += 1;
    setToast({ ...next, id: toastCounter.current });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), duration);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast(null);
  }, []);

  const applyResult = useCallback(
    (result: TransitionResult, options: { showToast?: boolean; sound?: boolean } = {}) => {
      const previous = stateRef.current;
      if (result.state !== previous) {
        stateRef.current = result.state;
        setState(result.state);
        saveState(result.state);
      }

      const sound = options.sound !== false;
      const muted = result.state.muted;

      if (result.ok) {
        if (result.fx) {
          emitFx(result.fx);
          if (sound) playSound(FX_SOUND[result.fx], muted);
        }
        if (result.levelUp) {
          emitFx('level');
          if (sound) playSound('level', muted);
        }
      } else if (sound) {
        playSound('error', muted);
      }

      if (result.toast && options.showToast !== false) {
        const duration = result.toast.tone === 'level' ? 4600 : !result.ok ? 2600 : 3000;
        showToast(result.toast, duration);
      }
      return result;
    },
    [showToast],
  );

  /* Часы игры: раз в секунду обновляем статы, сон, гостей и случайные события. */
  useEffect(() => {
    const handleTick = () => {
      const now = Date.now();
      const result = tick(stateRef.current, now);
      if (result.state === stateRef.current) return;
      stateRef.current = result.state;
      setState(result.state);
      for (const notice of result.notices) {
        if (notice.fx) {
          emitFx(notice.fx);
          playSound(notice.fx === 'wake' ? 'wake' : 'click', result.state.muted);
        }
        if (notice.toast) {
          showToast({ text: notice.text, tone: notice.tone === 'sleep' ? 'success' : 'info' }, 3200);
        }
      }
    };

    const interval = window.setInterval(handleTick, 1000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') handleTick();
      else saveState(stateRef.current);
    };
    const onPageHide = () => saveState(stateRef.current);

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, [showToast]);

  /* Автосохранение с троттлингом: фоновые тики не пишут в localStorage каждую секунду. */
  useEffect(() => {
    if (saveTimer.current !== null) return;
    saveTimer.current = window.setTimeout(() => {
      saveTimer.current = null;
      saveState(stateRef.current);
    }, 2500);
  }, [state]);

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
      if (saveTimer.current !== null) {
        window.clearTimeout(saveTimer.current);
        saveState(stateRef.current);
      }
    };
  }, []);

  const act = useCallback(
    (action: ActionKey) => applyResult(performAction(stateRef.current, action, Date.now())),
    [applyResult],
  );

  const pet = useCallback(() => applyResult(petGopher(stateRef.current, Date.now())), [applyResult]);

  const buy = useCallback(
    (itemId: ShopItemId) => {
      const result = buyItem(stateRef.current, itemId, Date.now());
      return applyResult(result, { sound: result.ok });
    },
    [applyResult],
  );

  const visit = useCallback(
    (id: MascotId) => applyResult(visitMascot(stateRef.current, id, Date.now())),
    [applyResult],
  );

  const finishGame = useCallback(
    (score: number) => {
      const result = awardGame(stateRef.current, score, Date.now());
      applyResult(result, { showToast: false });
      return result;
    },
    [applyResult],
  );

  const dismissWelcome = useCallback(() => {
    const next = dismissWelcomeState(stateRef.current);
    stateRef.current = next;
    setState(next);
  }, []);

  const toggleMute = useCallback(() => {
    const next = toggleMuteState(stateRef.current);
    stateRef.current = next;
    setState(next);
    if (!next.muted) playSound('click', false);
  }, []);

  const previewActionCooldown = useCallback((action: ActionKey) => {
    const until = stateRef.current.cooldowns[action] ?? 0;
    return Math.max(0, Math.ceil((until - Date.now()) / 1000));
  }, []);

  return {
    state,
    now: state.lastTick,
    toast,
    dismissToast,
    showToast,
    act,
    pet,
    buy,
    visit,
    finishGame,
    dismissWelcome,
    toggleMute,
    actionConfig: ACTION_CONFIG,
    previewActionCooldown,
  };
}

export type GameApi = ReturnType<typeof useGame>;
