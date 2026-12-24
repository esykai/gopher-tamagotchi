import { useCallback, useEffect, useState, type CSSProperties } from 'react';
import {
  Angry,
  ArrowUpRight,
  CheckCircle2,
  Frown,
  Gamepad2,
  Gift,
  Heart,
  Info,
  Laugh,
  Meh,
  Moon,
  PartyPopper,
  Smile,
  Snowflake,
  Target,
  Trophy,
  Utensils,
  Volume2,
  VolumeX,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { Scene } from './components/Scene';
import { MascotsSection } from './components/MascotsSection';
import { ShopModal } from './components/ShopModal';
import { GameModal } from './components/GameModal';
import { SHOP_ICONS } from './components/shopIcons';
import { useGame } from './game/useGame';
import { GO_JOKES } from './game/goJokes';
import { GOPHER, MASCOT_BY_ID, type MascotId } from './game/mascots';
import { spriteFor } from './game/sprites';
import {
  ACTION_CONFIG,
  SHOP_BY_ID,
  STAT_KEYS,
  STAT_META,
  VISIT_DURATION,
  formatEffects,
  getLevelInfo,
  getMood,
  isItemUseful,
  timeAgo,
  type ActionKey,
  type Mood,
  type ShopItemId,
} from './game/game';

const ACTION_ORDER: ActionKey[] = ['feed', 'play', 'sleep', 'clean'];

const ACTION_ICONS: Record<ActionKey, LucideIcon> = {
  feed: Utensils,
  play: Gamepad2,
  sleep: Moon,
  clean: Snowflake,
};

const STAT_ICONS: Record<(typeof STAT_KEYS)[number], LucideIcon> = {
  satiety: Utensils,
  vibe: Heart,
  energy: Zap,
  clean: Snowflake,
};

const MOOD_ICONS: Record<Mood['key'], LucideIcon> = {
  sleep: Moon,
  derzko: Laugh,
  good: Smile,
  meh: Meh,
  sad: Frown,
  angry: Angry,
};

const PREVIEW_SHOP_IDS: ShopItemId[] = ['shaurma', 'energy'];

const TOAST_ICONS: Record<string, LucideIcon> = {
  success: CheckCircle2,
  level: PartyPopper,
  warn: Info,
  info: Info,
};

export default function App() {
  const game = useGame();
  const { state, now, toast } = game;
  const [shopOpen, setShopOpen] = useState(false);
  const [gameOpen, setGameOpen] = useState(false);
  const [hoverAction, setHoverAction] = useState<ActionKey | 'pet' | null>(null);
  const [jokeIndex, setJokeIndex] = useState(() => Math.floor(Math.random() * GO_JOKES.length));

  const level = getLevelInfo(state.xp);
  const mood = getMood(state);
  const MoodIcon = MOOD_ICONS[mood.key];
  const ToastIcon = toast ? TOAST_ICONS[toast.tone] ?? Info : Info;
  const visitorSeconds = state.visitor ? Math.max(1, Math.ceil((state.visitor.until - now) / 1000)) : 0;
  const visitorMascot = state.visitor ? MASCOT_BY_ID[state.visitor.id] : null;
  const visitorSprite = visitorMascot ? spriteFor(visitorMascot.id, 'joy') ?? visitorMascot.img : null;
  const visitorProgress = state.visitor
    ? Math.max(0, Math.min(1, (state.visitor.until - now) / VISIT_DURATION))
    : 0;

  const rememberWelcome = useCallback(() => {
    if (!state.welcomed) game.dismissWelcome();
  }, [game, state.welcomed]);

  const handleAction = useCallback(
    (action: ActionKey) => {
      rememberWelcome();
      game.act(action);
    },
    [game, rememberWelcome],
  );

  const handlePet = useCallback(() => {
    rememberWelcome();
    game.pet();
  }, [game, rememberWelcome]);

  const handleBuy = useCallback(
    (id: ShopItemId) => {
      rememberWelcome();
      return game.buy(id);
    },
    [game, rememberWelcome],
  );

  const handleVisit = useCallback(
    (id: MascotId) => {
      rememberWelcome();
      game.visit(id);
    },
    [game, rememberWelcome],
  );

  const openGame = useCallback(() => {
    game.dismissToast();
    setGameOpen(true);
  }, [game]);

  const openShop = useCallback(() => {
    game.dismissToast();
    setShopOpen(true);
  }, [game]);

  const hoverLabel = hoverAction
    ? hoverAction === 'feed'
      ? `Покормить: ${ACTION_CONFIG.feed.hint}`
      : hoverAction === 'play'
        ? 'Поиграть: вайб +22, байтики +2'
        : hoverAction === 'sleep'
          ? state.sleeping
            ? 'Разбудить Гофера'
            : `Усыпить: ${ACTION_CONFIG.sleep.hint}`
          : hoverAction === 'pet'
            ? state.sleeping
              ? 'Погладить спящего Гофера'
              : 'Погладить Гофера: вайб +3'
            : ''
    : '';

  const renderActionButton = (action: ActionKey) => {
    const config = ACTION_CONFIG[action];
    const cooldown = Math.max(0, Math.ceil(((state.cooldowns[action] ?? 0) - now) / 1000));
    const cooling = cooldown > 0;
    const label = action === 'sleep' && state.sleeping ? (config.sleepingLabel ?? config.label) : config.label;
    const hint =
      cooling
        ? `через ${cooldown} с`
        : action === 'sleep' && state.sleeping
          ? 'проснуться и продолжить'
          : config.hint;
    const Icon = ACTION_ICONS[action];
    return (
      <button
        key={action}
        type="button"
        className={`action-btn action-${action}`}
        disabled={cooling}
        onClick={() => handleAction(action)}
        aria-label={`${label}: ${action === 'play' && !cooling ? 'вайб +22, байтики +2' : hint}`}
        title={action === 'play' && !cooling ? 'Вайб +22, байтики +2' : undefined}
      >
        <span className="action-icon" aria-hidden="true">
          <Icon size={20} strokeWidth={2.4} />
        </span>
        <span className="action-text">
          <strong>{label}</strong>
          <small>{hint}</small>
        </span>
      </button>
    );
  };

  const renderPreviewShopRow = (id: ShopItemId) => {
    const item = SHOP_BY_ID[id];
    const Icon = SHOP_ICONS[item.icon];
    const affordable = state.coins >= item.price;
    const useful = isItemUseful(item, state);
    const enabled = affordable && useful;
    const hint = !affordable ? `Не хватает ${item.price - state.coins} байтиков` : !useful ? 'Гоферу это сейчас не нужно' : `Купить: ${formatEffects(item.effects)}`;
    return (
      <div key={id} className="preview-shop-row" style={{ '--item-color': item.color } as CSSProperties}>
        <span className="preview-shop-icon" aria-hidden="true">
          <Icon size={20} strokeWidth={2.2} />
        </span>
        <span className="preview-shop-info">
          <strong>{item.name}</strong>
          <small>{formatEffects(item.effects)}</small>
        </span>
        <button
          type="button"
          className="preview-buy-btn"
          disabled={!enabled}
          onClick={() => handleBuy(id)}
          title={hint}
          aria-label={`${item.name}, ${item.price} байтиков. ${hint}`}
        >
          <span className="byte-coin byte-coin-xs" aria-hidden="true">
            Б
          </span>
          {item.price}
        </button>
      </div>
    );
  };

  useEffect(() => {
    const timer = window.setInterval(() => {
      setJokeIndex((index) => (index + 1) % GO_JOKES.length);
    }, 14000);
    return () => window.clearInterval(timer);
  }, []);

  const nextJoke = useCallback(() => {
    setJokeIndex((index) => (index + 1) % GO_JOKES.length);
  }, []);

  return (
    <div className="app" id="top">
      <div className="snow-overlay" aria-hidden="true" />
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Гофер, тамагочи 3000, наверх">
          <span className="brand-avatar">
            <img src={GOPHER.face} alt="" width={44} height={40} />
          </span>
          <span className="brand-text">
            <span className="brand-name">ГОФЕР</span>
            <small>тамагочи 3000</small>
          </span>
        </a>

        <nav className="site-nav" aria-label="Основная навигация">
          <a href="#tamagotchi">Тамагочи</a>
          <a href="#mascots">Соседи</a>
          <a href="#how">Как играть</a>
        </nav>

        <div className="header-actions">
          <button
            type="button"
            className="icon-btn sound-btn"
            onClick={game.toggleMute}
            aria-label={state.muted ? 'Включить звук' : 'Выключить звук'}
            aria-pressed={state.muted}
            title={state.muted ? 'Звук выключен' : 'Звук включён'}
          >
            {state.muted ? <VolumeX size={19} strokeWidth={2.2} /> : <Volume2 size={19} strokeWidth={2.2} />}
          </button>
        </div>
      </header>

      <main>
        <section className="arena" id="tamagotchi" aria-label="Тамагочи Гофер">
          <div className="arena-bg" aria-hidden="true">
            <span className="arena-orb arena-orb-a" />
            <span className="arena-orb arena-orb-b" />
            <span className="arena-orb arena-orb-c" />
            <span className="arena-word">ГОФЕР</span>
            <span className="arena-dots" />
          </div>

          <div className="arena-heading sr-only">
            <h1>Гофер, тамагочи 3000</h1>
          </div>
          <div className="arena-grid">
            {/* ЛЕВАЯ КОЛОНКА */}
            <aside className="panel-col left-col" aria-label="Пульт заботы">
              <section className="panel care-panel">
                <div className="panel-head">
                  <span className="micro-label">пульт заботы</span>
                </div>

                {!state.welcomed && (
                  <div className="welcome-inline" role="note">
                    <div className="welcome-inline-icon" aria-hidden="true">
                      <Gift size={18} strokeWidth={2.4} />
                    </div>
                    <div className="welcome-inline-copy">
                      <strong>С Новым годом! Я Гофер.</strong>
                      <p>Голоден, как горутина без WaitGroup. Начни с «Покормить».</p>
                    </div>
                    <button
                      type="button"
                      className="welcome-close"
                      onClick={game.dismissWelcome}
                      aria-label="Скрыть приветствие"
                    >
                      <X size={15} strokeWidth={2.6} />
                    </button>
                  </div>
                )}

                <div className="stats-list">
                  {STAT_KEYS.map((key) => {
                    const meta = STAT_META[key];
                    const value = Math.round(state.stats[key]);
                    const low = value < 20;
                    const Icon = STAT_ICONS[key];
                    return (
                      <div
                        key={key}
                        className={`stat-row ${low ? 'is-low' : ''}`}
                        style={{ '--stat-color': meta.color } as CSSProperties}
                        role="meter"
                        aria-label={`${meta.label}: ${value} из 100`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={value}
                      >
                        <div className="stat-row-top">
                          <span className="stat-name">
                            <Icon size={16} strokeWidth={2.4} aria-hidden="true" />
                            {meta.label}
                            {low && <em className="stat-low-flag">мало</em>}
                          </span>
                          <span className="stat-value">
                            {value}
                            <small>/100</small>
                          </span>
                        </div>
                        <div className="stat-bar">
                          <span style={{ width: `${value}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="panel-divider" />

                <div className="actions-head">
                  <h2>Что делаем?</h2>
                  <span>действия дают дерзость</span>
                </div>
                <div className="actions-grid">{ACTION_ORDER.map(renderActionButton)}</div>

                <button
                  type="button"
                  className="mini-game-cta"
                  onClick={openGame}
                  aria-label={`Открыть мини-игру «Хватай байты». Личный рекорд: ${state.highScore}`}
                >
                  <span className="mini-game-icon" aria-hidden="true">
                    <Target size={21} strokeWidth={2.4} />
                  </span>
                  <span className="mini-game-copy">
                    <strong>Хватай байты</strong>
                    <small>мини-игра на 15 секунд</small>
                  </span>
                  <span className="mini-game-best">
                    <Trophy size={14} strokeWidth={2.4} aria-hidden="true" />
                    рекорд {state.highScore}
                  </span>
                </button>
              </section>
            </aside>

            {/* ЦЕНТР: 3D-СЦЕНА */}
            <div className="stage-col">
              <div className="stage-frame">
                <Scene state={state} onAction={handleAction} onPet={handlePet} onHoverAction={setHoverAction} />

                {hoverLabel && (
                  <div className="stage-hover-tip" role="status">
                    <span className="hover-tip-dot" /> {hoverLabel}
                  </div>
                )}
                {!hoverLabel && (
                  <div className="stage-caption" aria-hidden="true">
                    <span>потяни, чтобы покрутить</span>
                    <span>жми на кнопки</span>
                  </div>
                )}
              </div>
            </div>

            {/* ПРАВАЯ КОЛОНКА */}
            <aside className="panel-col right-col" aria-label="Досье, барахолка и дневник">
              <section className="panel profile-panel" aria-labelledby="profile-name">
                <div className="profile-top">
                  <div className="profile-avatar">
                    <img src={GOPHER.face} alt="" width={76} height={67} draggable={false} />
                  </div>
                  <div className="profile-title">
                    <span className="micro-label">досье</span>
                    <h2 id="profile-name">Гофер</h2>
                    <p>Синий маскот AvitoTech. Любит Go и шаурму.</p>
                  </div>
                  <span className="level-badge" aria-label={`Уровень ${level.level}`}>
                    ур. {level.level}
                  </span>
                </div>

                <div className="xp-block">
                  <div className="xp-row">
                    <span>Дерзость</span>
                    <strong>
                      {Math.round(level.into)}
                      <small> / {Math.round(level.span)}</small>
                    </strong>
                  </div>
                  <div
                    className="xp-track"
                    role="progressbar"
                    aria-label="Прогресс до следующего уровня"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(level.progress * 100)}
                  >
                    <span style={{ width: `${Math.round(level.progress * 100)}%` }} />
                  </div>
                  <div className="xp-foot">
                    <span className="role-title">{level.title}</span>
                    <span>{level.isMax ? 'выше некуда' : `до следующего уровня: ${Math.ceil(level.remaining)}`}</span>
                  </div>
                </div>

                <div className="profile-chips">
                  <span className={`mood-chip mood-${mood.key}`}>
                    <MoodIcon size={15} strokeWidth={2.4} aria-hidden="true" />
                    {mood.label}
                  </span>
                  <span className="coin-chip" aria-label={`Байтиков: ${state.coins}`}>
                    <span className="byte-coin byte-coin-xs" aria-hidden="true">
                      Б
                    </span>
                    {state.coins} байтиков
                  </span>
                  {state.visitor && visitorMascot && (
                    <span className="guest-chip" aria-label={`В гостях: ${visitorMascot.name}, осталось ${visitorSeconds} секунд`}>
                      {visitorMascot.name}, {visitorSeconds} с
                    </span>
                  )}
                </div>
                <div className="go-joke">
                  <div className="go-joke-head">
                    <span className="go-joke-label">гофер говорит</span>
                    <button type="button" className="go-joke-next" onClick={nextJoke} aria-label="Следующая шутка Гофера">
                      ещё
                    </button>
                  </div>
                  <p key={jokeIndex}>{GO_JOKES[jokeIndex]}</p>
                </div>
              </section>

              <section className="panel shop-panel" aria-labelledby="shop-preview-title">
                <div className="panel-head">
                  <span className="micro-label" id="shop-preview-title">
                    барахолка
                  </span>
                  <button type="button" className="text-link" onClick={openShop}>
                    вся барахолка <ArrowUpRight size={14} strokeWidth={2.5} aria-hidden="true" />
                  </button>
                </div>
                <div className="preview-shop-list">{PREVIEW_SHOP_IDS.map(renderPreviewShopRow)}</div>
              </section>

              <section className="panel diary-panel" aria-labelledby="diary-title">
                <div className="panel-head">
                  <span className="micro-label" id="diary-title">
                    дневник дерзости
                  </span>
                  <span className="panel-meta">свежие</span>
                </div>
                <ul className="diary-list">
                  {state.log.slice(0, 3).map((entry) => (
                    <li key={entry.id}>
                      <span className={`diary-dot tone-${entry.tone}`} aria-hidden="true" />
                      <div>
                        <p>{entry.text}</p>
                        <time dateTime={new Date(entry.at).toISOString()}>{timeAgo(entry.at, now)}</time>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            </aside>
          </div>
        </section>

        <MascotsSection state={state} now={now} onVisit={handleVisit} />
      </main>

      <footer className="site-footer">
        <div className="footer-main">
          <div className="footer-brand">
            <span className="brand-avatar brand-avatar-lg">
              <img src={GOPHER.face} alt="" width={52} height={46} />
            </span>
            <div>
              <strong>ГОФЕР, ТАМАГОЧИ 3000</strong>
              <p>Новогодний карманный питомец.</p>
            </div>
          </div>
          <p className="footer-greeting">
            С Новым 2027 годом! Пусть Гофер будет сыт, а горутины не текут.
          </p>
          <div className="footer-links">
            <a href="#tamagotchi">К Гоферу ↑</a>
          </div>
        </div>
        <div className="footer-bottom">
          <span>© 2026, сделано с любовью к Avito</span>
        </div>
      </footer>

      {state.visitor && visitorMascot && visitorSprite && (
        <aside
          className="guest-dock"
          aria-label={`Сосед в гостях: ${visitorMascot.name}, ${visitorMascot.role}. Недоступен ещё ${visitorSeconds} секунд.`}
        >
          <span className="guest-dock-avatar" aria-hidden="true">
            <img src={visitorSprite} alt="" width={46} height={46} draggable={false} />
          </span>
          <span className="guest-dock-copy">
            <span className="guest-dock-kicker">сосед в гостях</span>
            <strong className="guest-dock-name">{visitorMascot.name}</strong>
            <span className="guest-dock-role">{visitorMascot.role}</span>
          </span>
          <span className="guest-dock-side">
            <span className="guest-dock-state">недоступен</span>
            <span className="guest-dock-timer">
              {visitorSeconds} <small>с</small>
            </span>
          </span>
          <span className="guest-dock-progress" aria-hidden="true">
            <span style={{ width: `${Math.round(visitorProgress * 100)}%` }} />
          </span>
        </aside>
      )}

      {toast && (
        <div key={toast.id} className={`toast toast-${toast.tone}`} role="status" aria-live="polite">
          <span className="toast-icon" aria-hidden="true">
            <ToastIcon size={18} strokeWidth={2.4} />
          </span>
          <div className="toast-copy">
            <strong>{toast.text}</strong>
            {toast.detail && <span>{toast.detail}</span>}
          </div>
          <button type="button" className="toast-close" onClick={game.dismissToast} aria-label="Скрыть уведомление">
            <X size={14} strokeWidth={2.6} />
          </button>
        </div>
      )}

      {shopOpen && (
        <ShopModal
          state={state}
          onClose={() => {
            game.dismissToast();
            setShopOpen(false);
          }}
          onBuy={handleBuy}
        />
      )}
      {gameOpen && (
        <GameModal
          highScore={state.highScore}
          muted={state.muted}
          onClose={() => setGameOpen(false)}
          onFinish={game.finishGame}
        />
      )}
    </div>
  );
}
