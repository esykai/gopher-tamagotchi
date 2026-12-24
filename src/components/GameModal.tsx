import { useCallback, useEffect, useRef, useState } from 'react';
import { Bug, Star, Timer, Trophy, X } from 'lucide-react';
import { SPRITES } from '../game/sprites';
import { playSound } from '../game/audio';
import type { TransitionResult } from '../game/game';
import { useModalChrome } from './useModalChrome';

type Phase = 'idle' | 'playing' | 'done';
type TargetKind = 'coin' | 'gold' | 'bug';

interface Target {
  id: number;
  cell: number;
  kind: TargetKind;
  until: number;
}

interface Floater {
  id: number;
  cell: number;
  text: string;
  kind: TargetKind;
  until: number;
}

interface GameResult {
  score: number;
  res: TransitionResult;
  record: boolean;
}

interface GameModalProps {
  highScore: number;
  muted: boolean;
  onClose: () => void;
  onFinish: (score: number) => TransitionResult;
}

const DURATION = 15_000;
const CELL_COUNT = 9;

const TARGET_LABEL: Record<TargetKind, string> = {
  coin: 'Байтик, +2',
  gold: 'Золотой байт, +5',
  bug: 'Баг, минус 3',
};

export function GameModal({ highScore, muted, onClose, onFinish }: GameModalProps) {
  const [phase, setPhase] = useState<Phase>('idle');
  const phaseRef = useRef<Phase>('idle');
  const [score, setScore] = useState(0);
  const scoreRef = useRef(0);
  const [timeLeftMs, setTimeLeftMs] = useState(DURATION);
  const [targets, setTargets] = useState<Target[]>([]);
  const targetsRef = useRef<Target[]>([]);
  const [floaters, setFloaters] = useState<Floater[]>([]);
  const floatersRef = useRef<Floater[]>([]);
  const [result, setResult] = useState<GameResult | null>(null);
  const [best, setBest] = useState(Math.max(0, highScore));
  const prevBestRef = useRef(Math.max(0, highScore));

  const timerRef = useRef<number | null>(null);
  const idRef = useRef(0);
  const finishRef = useRef<() => void>(() => undefined);
  const onFinishRef = useRef(onFinish);
  const mutedRef = useRef(muted);
  const onCloseRef = useRef(onClose);
  onFinishRef.current = onFinish;
  mutedRef.current = muted;
  onCloseRef.current = onClose;

  const gridRef = useRef<HTMLDivElement>(null);
  const resultPrimaryRef = useRef<HTMLButtonElement>(null);
  const handleCloseRef = useRef<() => void>(() => undefined);

  const dialogRef = useModalChrome(() => handleCloseRef.current(), '[data-autofocus]');

  const setPhaseBoth = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const handleClose = useCallback(() => {
    if (phaseRef.current === 'playing') {
      finishRef.current();
    }
    clearTimer();
    onCloseRef.current();
  }, [clearTimer]);

  handleCloseRef.current = handleClose;

  const startGame = useCallback(() => {
    clearTimer();
    prevBestRef.current = Math.max(prevBestRef.current, best);
    scoreRef.current = 0;
    setScore(0);
    setResult(null);
    setTimeLeftMs(DURATION);
    targetsRef.current = [];
    setTargets([]);
    floatersRef.current = [];
    setFloaters([]);
    setPhaseBoth('playing');
    playSound('gameStart', mutedRef.current);

    let lastBugCell = -1;
    const start = performance.now();
    let nextSpawn = start + 170;

    const finish = () => {
      clearTimer();
      targetsRef.current = [];
      setTargets([]);
      floatersRef.current = [];
      setFloaters([]);
      const finalScore = Math.max(0, Math.round(scoreRef.current));
      const record = finalScore > prevBestRef.current;
      if (record) prevBestRef.current = finalScore;
      setBest((current) => Math.max(current, finalScore));
      setResult({ score: finalScore, res: onFinishRef.current(finalScore), record });
      setPhaseBoth('done');
    };
    finishRef.current = finish;

    const spawn = (now: number, remaining: number, maxActive: number) => {
      const current = targetsRef.current;
      if (current.length >= maxActive) return;

      const occupied = new Set(current.map((t) => t.cell));
      const free: number[] = [];
      for (let cell = 0; cell < CELL_COUNT; cell++) if (!occupied.has(cell)) free.push(cell);
      for (let i = free.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [free[i], free[j]] = [free[j], free[i]];
      }

      const wanted = Math.min(free.length, maxActive - current.length, Math.random() < 0.38 ? 2 : 1);
      const fast = remaining < 5000;
      const created: Target[] = [];
      for (let i = 0; i < wanted; i++) {
        const cell = free[i];
        const roll = Math.random();
        let kind: TargetKind = roll < 0.19 ? 'bug' : roll < 0.33 ? 'gold' : 'coin';
        if (kind === 'bug' && cell === lastBugCell) kind = 'coin';
        if (kind === 'bug') lastBugCell = cell;
        const lifetime = kind === 'gold' ? (fast ? 680 : 780) : kind === 'bug' ? (fast ? 880 : 1020) : fast ? 800 : 1000;
        created.push({ id: ++idRef.current, cell, kind, until: now + lifetime });
      }
      if (created.length > 0) {
        targetsRef.current = [...current, ...created];
        setTargets(targetsRef.current);
      }
      nextSpawn = now + (fast ? 350 + Math.random() * 170 : 540 + Math.random() * 230);
    };

    timerRef.current = window.setInterval(() => {
      const now = performance.now();
      const remaining = DURATION - (now - start);
      if (remaining <= 0) {
        finish();
        return;
      }
      setTimeLeftMs(remaining);

      const active = targetsRef.current.filter((target) => target.until > now);
      if (active.length !== targetsRef.current.length) {
        targetsRef.current = active;
        setTargets(active);
      }
      const aliveFloaters = floatersRef.current.filter((floater) => floater.until > now);
      if (aliveFloaters.length !== floatersRef.current.length) {
        floatersRef.current = aliveFloaters;
        setFloaters(aliveFloaters);
      }

      const maxActive = remaining < 5500 ? 3 : 2;
      if (now >= nextSpawn) spawn(now, remaining, maxActive);
    }, 55);
  }, [best, clearTimer, setPhaseBoth]);

  const hitTarget = useCallback((target: Target) => {
    if (phaseRef.current !== 'playing') return;
    const now = performance.now();
    if (now > target.until) return;
    if (!targetsRef.current.some((item) => item.id === target.id)) return;

    const delta = target.kind === 'gold' ? 5 : target.kind === 'bug' ? -3 : 2;
    targetsRef.current = targetsRef.current.filter((item) => item.id !== target.id);
    setTargets(targetsRef.current);
    scoreRef.current = Math.max(0, scoreRef.current + delta);
    setScore(scoreRef.current);

    const floater: Floater = {
      id: ++idRef.current,
      cell: target.cell,
      text: delta > 0 ? `+${delta}` : '−3',
      kind: target.kind,
      until: now + 700,
    };
    floatersRef.current = [...floatersRef.current, floater];
    setFloaters(floatersRef.current);

    playSound(target.kind === 'gold' ? 'gameGold' : target.kind === 'bug' ? 'gameBug' : 'gameCoin', mutedRef.current);
  }, []);

  // Фокус после смены экрана
  useEffect(() => {
    if (phase === 'playing') {
      const focusTimer = window.setTimeout(() => {
        gridRef.current?.querySelector<HTMLButtonElement>('button')?.focus();
      }, 60);
      return () => window.clearTimeout(focusTimer);
    }
    if (phase === 'done') {
      const focusTimer = window.setTimeout(() => resultPrimaryRef.current?.focus(), 60);
      return () => window.clearTimeout(focusTimer);
    }
    return undefined;
  }, [phase]);

  // Чистим таймер при размонтировании
  useEffect(() => {
    return () => {
      clearTimer();
      phaseRef.current = 'done';
    };
  }, [clearTimer]);

  const secondsLeft = Math.max(0, Math.ceil(timeLeftMs / 1000));
  const timePct = Math.max(0, Math.min(100, (timeLeftMs / DURATION) * 100));
  const xpGain = 16 + Math.min(result?.score ?? 0, 20);
  const targetsByCell = new Map(targets.map((target) => [target.cell, target]));
  const floatersByCell = new Map<number, Floater[]>();
  for (const floater of floaters) {
    const list = floatersByCell.get(floater.cell) ?? [];
    list.push(floater);
    floatersByCell.set(floater.cell, list);
  }

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      <div
        className="modal game-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="game-title"
        ref={dialogRef}
        tabIndex={-1}
      >
        <header className="modal-head game-head">
          <div className="modal-title-wrap">
            <span className="micro-label">мини-игра на 15 секунд</span>
            <h2 id="game-title">Хватай байты</h2>
          </div>
          <div className="modal-head-actions">
            {phase === 'playing' && (
              <div className="game-live-score" aria-live="polite">
                <span className="byte-coin byte-coin-sm" aria-hidden="true">Б</span>
                <span>{score}</span>
              </div>
            )}
            <button type="button" className="icon-btn modal-close" onClick={handleClose} aria-label="Закрыть мини-игру">
              <X size={20} strokeWidth={2.4} />
            </button>
          </div>
        </header>

        {phase === 'idle' && (
          <div className="game-idle">
            <div className="game-idle-copy">
              <p className="game-lead">
                Гофер рассыпал байтики по барахолке. Успей схватить, пока они не укатились.
              </p>
              <ul className="game-rules">
                <li>
                  <span className="target-demo target-demo-coin" aria-hidden="true">Б</span>
                  <span>
                    <strong>Байтик</strong>: +2 к счёту
                  </span>
                </li>
                <li>
                  <span className="target-demo target-demo-gold" aria-hidden="true">
                    <Star size={17} fill="currentColor" strokeWidth={2.4} />
                  </span>
                  <span>
                    <strong>Золотой байт</strong>: +5 к счёту, но живёт меньше
                  </span>
                </li>
                <li>
                  <span className="target-demo target-demo-bug" aria-hidden="true">
                    <Bug size={17} strokeWidth={2.4} />
                  </span>
                  <span>
                    <strong>Баг</strong>: −3 к счёту. Не трогай его.
                  </span>
                </li>
              </ul>
              <div className="game-idle-meta">
                <span className="game-best">
                  <Trophy size={16} aria-hidden="true" /> Рекорд: <strong>{best}</strong>
                </span>
                <span className="game-reward-note">За раунд дают байтики, +12 вайба и немного дерзости</span>
              </div>
              <button type="button" className="btn btn-primary btn-lg game-start-btn" onClick={startGame} data-autofocus>
                Старт!
              </button>
            </div>
            <div className="game-idle-art" aria-hidden="true">
              <img src={SPRITES.gopher.joy} alt="" draggable={false} />
              <span className="game-art-bubble">Погнали!</span>
            </div>
          </div>
        )}

        {phase === 'playing' && (
          <div className="game-play">
            <div className="game-timer-row">
              <div className="game-timer-label">
                <Timer size={17} aria-hidden="true" />
                <span>Осталось</span>
                <strong className={secondsLeft <= 5 ? 'is-urgent' : ''}>{secondsLeft} с</strong>
              </div>
              <div
                className="game-timer-track"
                role="progressbar"
                aria-label="Оставшееся время"
                aria-valuemin={0}
                aria-valuemax={15}
                aria-valuenow={secondsLeft}
              >
                <span className={`game-timer-fill ${secondsLeft <= 5 ? 'is-urgent' : ''}`} style={{ width: `${timePct}%` }} />
              </div>
            </div>

            <div className="whack-grid" ref={gridRef}>
              {Array.from({ length: CELL_COUNT }, (_, cell) => {
                const target = targetsByCell.get(cell);
                const cellFloaters = floatersByCell.get(cell) ?? [];
                return (
                  <button
                    key={cell}
                    type="button"
                    className={`whack-cell ${target ? 'has-target' : ''}`}
                    onPointerDown={(event) => {
                      if (event.button !== 0) return;
                      if (target) hitTarget(target);
                    }}
                    onClick={(event) => {
                      // Активация с клавиатуры (Enter/Space): detail === 0
                      if (event.detail === 0 && target) hitTarget(target);
                    }}
                    aria-label={target ? `Лунка ${cell + 1}: ${TARGET_LABEL[target.kind]}` : `Лунка ${cell + 1}: пусто`}
                  >
                    <span className="whack-hole" aria-hidden="true" />
                    {target && (
                      <span key={target.id} className={`whack-target target-${target.kind}`} aria-hidden="true">
                        {target.kind === 'coin' && <span className="target-coin-glyph">Б</span>}
                        {target.kind === 'gold' && <Star size={32} fill="currentColor" strokeWidth={2.4} />}
                        {target.kind === 'bug' && <Bug size={32} strokeWidth={2.4} />}
                        <span className="target-points">
                          {target.kind === 'coin' ? '+2' : target.kind === 'gold' ? '+5' : '−3'}
                        </span>
                      </span>
                    )}
                    {cellFloaters.map((floater) => (
                      <span key={floater.id} className={`whack-floater floater-${floater.kind}`} aria-hidden="true">
                        {floater.text}
                      </span>
                    ))}
                  </button>
                );
              })}
            </div>
            <p className="game-play-hint">Жми по байтикам мышкой или пальцем. С клавиатуры работают Tab и Enter.</p>
          </div>
        )}

        {phase === 'done' && result && (
          <div className="game-result">
            <div className="game-result-art" aria-hidden="true">
              <img src={SPRITES.gopher.joy} alt="" draggable={false} />
            </div>
            <span className="micro-label centered">забег окончен</span>
            <h3>
              {result.score >= 36 ? 'Гофер в восторге!' : result.score >= 18 ? 'Дерзкий улов!' : result.score >= 8 ? 'Неплохо, но можно дерзче' : 'Байтики разбежались'}
            </h3>
            <div className="game-result-score" aria-label={`Собрано байтиков: ${result.score}`}>
              <span className="byte-coin byte-coin-xl" aria-hidden="true">Б</span>
              <strong>{result.score}</strong>
              <small>байтиков</small>
            </div>
            {result.record && (
              <span className="record-badge">
                <Trophy size={15} aria-hidden="true" /> Новый рекорд!
              </span>
            )}
            <div className="reward-row">
              <span className="reward-chip reward-coin">
                <span className="byte-coin byte-coin-xs" aria-hidden="true">Б</span> +{result.score} байтиков
              </span>
              <span className="reward-chip">вайб +12</span>
              <span className="reward-chip">дерзость +{xpGain}</span>
              {result.res.levelUp && (
                <span className="reward-chip reward-level">
                  уровень «{result.res.levelUp.title}», +{result.res.levelUp.reward} б.
                </span>
              )}
            </div>
            <div className="game-result-actions">
              <button type="button" className="btn btn-primary btn-lg" onClick={handleClose} ref={resultPrimaryRef}>
                Забрать награду
              </button>
              <button type="button" className="btn btn-ghost btn-lg" onClick={startGame}>
                Ещё заход
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
