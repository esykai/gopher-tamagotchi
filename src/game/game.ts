import { MASCOT_BY_ID, type MascotId } from './mascots';

/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */

export type StatKey = 'satiety' | 'vibe' | 'energy' | 'clean';
export type Stats = Record<StatKey, number>;
export type ActionKey = 'feed' | 'play' | 'sleep' | 'clean';
export type FxKind =
  | 'feed'
  | 'play'
  | 'clean'
  | 'sleep'
  | 'wake'
  | 'pet'
  | 'love'
  | 'visit'
  | 'buy'
  | 'level'
  | 'game';
export type LogTone = 'food' | 'vibe' | 'sleep' | 'clean' | 'shop' | 'system' | 'visit' | 'level';
export type ToastTone = 'success' | 'level' | 'warn' | 'info';

export interface LogEntry {
  id: string;
  at: number;
  text: string;
  tone: LogTone;
}

export interface Visitor {
  id: MascotId;
  until: number;
}

export interface GameState {
  version: 1;
  stats: Stats;
  coins: number;
  xp: number;
  log: LogEntry[];
  lastTick: number;
  sleeping: boolean;
  sleepUntil: number;
  cooldowns: Record<string, number>;
  visitor: Visitor | null;
  visited: Partial<Record<MascotId, number>>;
  highScore: number;
  gamesPlayed: number;
  totalActions: number;
  muted: boolean;
  welcomed: boolean;
  lastEventAt: number;
  warnings: Partial<Record<StatKey, number>>;
  bought: Partial<Record<ShopItemId, number>>;
  createdAt: number;
}

export interface ResultToast {
  text: string;
  detail?: string;
  tone: ToastTone;
}

export interface LevelUp {
  level: number;
  title: string;
  reward: number;
}

export interface TransitionResult {
  state: GameState;
  ok: boolean;
  toast?: ResultToast;
  fx?: FxKind;
  levelUp?: LevelUp;
  visitorId?: MascotId;
  effectSummary?: string;
}

export interface TickNotice {
  text: string;
  tone: LogTone;
  toast?: boolean;
  fx?: FxKind;
}

export interface TickResult {
  state: GameState;
  notices: TickNotice[];
}

/* ------------------------------------------------------------------ */
/*  Metadata                                                           */
/* ------------------------------------------------------------------ */

export const STORAGE_KEY = 'gopher-tamagotchi-v1';
export const VISIT_DURATION = 14_000;
export const VISIT_COOLDOWN = 45_000;
export const SLEEP_DURATION = 12_000;
const MAX_OFFLINE_SEC = 6 * 3600;
const OFFLINE_FACTOR = 0.18;

export const STAT_META: Record<StatKey, { label: string; short: string; hint: string; color: string }> = {
  satiety: { label: 'Сытость', short: 'сытость', hint: 'шаурма и донаты', color: '#ff9d5c' },
  vibe: { label: 'Вайб', short: 'вайб', hint: 'настроение и дерзость', color: '#ffd36e' },
  energy: { label: 'Энергия', short: 'энергия', hint: 'сон и энергетики', color: '#9bdcff' },
  clean: { label: 'Чистота кода', short: 'чистота', hint: 'ревью и рефакторинг', color: '#4fe08c' },
};

export const STAT_KEYS: StatKey[] = ['satiety', 'vibe', 'energy', 'clean'];

export interface ActionConfig {
  label: string;
  sleepingLabel?: string;
  hint: string;
  cooldown: number;
  xp: number;
  coins: number;
}

export const ACTION_CONFIG: Record<ActionKey, ActionConfig> = {
  feed: { label: 'Покормить', hint: 'сытость +24', cooldown: 2200, xp: 8, coins: 0 },
  play: { label: 'Поиграть', hint: 'вайб +22', cooldown: 2400, xp: 11, coins: 2 },
  sleep: { label: 'Усыпить', sleepingLabel: 'Разбудить', hint: 'энергия +26', cooldown: 900, xp: 6, coins: 0 },
  clean: { label: 'Прибраться', hint: 'чистота +30', cooldown: 2600, xp: 8, coins: 0 },
};

export const LEVELS = [
  { level: 1, title: 'Стажёр', xp: 0 },
  { level: 2, title: 'Джун', xp: 60 },
  { level: 3, title: 'Мидл', xp: 150 },
  { level: 4, title: 'Сеньор', xp: 300 },
  { level: 5, title: 'Легенда AvitoTech', xp: 480 },
] as const;

export interface LevelInfo {
  level: number;
  title: string;
  into: number;
  span: number;
  remaining: number;
  progress: number;
  isMax: boolean;
}

export function getLevelInfo(xp: number): LevelInfo {
  let index = 0;
  for (let i = 0; i < LEVELS.length; i++) {
    if (xp >= LEVELS[i].xp) index = i;
  }
  const current = LEVELS[index];
  const next = LEVELS[index + 1];
  if (!next) {
    return { level: current.level, title: current.title, into: 1, span: 1, remaining: 0, progress: 1, isMax: true };
  }
  const into = xp - current.xp;
  const span = next.xp - current.xp;
  return {
    level: current.level,
    title: current.title,
    into,
    span,
    remaining: Math.max(0, span - into),
    progress: Math.max(0, Math.min(1, into / span)),
    isMax: false,
  };
}

export type ShopItemId = 'shaurma' | 'energy' | 'donut' | 'soap' | 'smoothie' | 'mystery';
export type ShopIcon = 'sandwich' | 'cup' | 'donut' | 'droplets' | 'salad' | 'gift';

export interface ShopItem {
  id: ShopItemId;
  name: string;
  price: number;
  effects: Partial<Stats>;
  xp: number;
  description: string;
  quip: string;
  icon: ShopIcon;
  color: string;
  /** Особый случай: эффект выбирается случайно при покупке */
  mystery?: boolean;
}

export const SHOP_ITEMS: ShopItem[] = [
  {
    id: 'shaurma',
    name: 'Шаурма «go build»',
    price: 12,
    effects: { satiety: 32, vibe: 4 },
    xp: 4,
    description: 'Собирается быстрее, чем hello world. Соус уже в буфере.',
    quip: 'Гофер умял шаурму «go build». Сборка прошла без ошибок.',
    icon: 'sandwich',
    color: '#ffb35c',
  },
  {
    id: 'energy',
    name: 'Энергетик «Дедлайн»',
    price: 10,
    effects: { energy: 30, satiety: -4 },
    xp: 2,
    description: 'Вкус пятничного релиза и лёгкой паники. Сердечко побереги.',
    quip: 'Гофер выпил энергетик и запустил ещё десяток горутин. Спать пока некогда.',
    icon: 'cup',
    color: '#8b6cff',
  },
  {
    id: 'donut',
    name: 'Донат с посыпкой',
    price: 18,
    effects: { satiety: 16, vibe: 24 },
    xp: 4,
    description: 'Сладкий повод сказать «спасибо». Посыпка прилагается.',
    quip: 'Гофер схрумкал донат. Настроение выросло, как слайс без cap.',
    icon: 'donut',
    color: '#ff7fb8',
  },
  {
    id: 'soap',
    name: 'Мыло «gofmt»',
    price: 8,
    effects: { clean: 34, vibe: 2 },
    xp: 2,
    description: 'Отмывает легаси и выравнивает отступы. Пахнет мятой.',
    quip: 'Гофер намылился мылом «gofmt». Код блестит, табы на месте.',
    icon: 'droplets',
    color: '#4ad7ff',
  },
  {
    id: 'smoothie',
    name: 'Смузи «Зелёный бэкенд»',
    price: 11,
    effects: { energy: 14, clean: 16 },
    xp: 2,
    description: 'Авокадо, шпинат и щепотка Go. На вкус как зелёные тесты.',
    quip: 'Гофер выпил смузи. Вайб зелёный, тесты тоже.',
    icon: 'salad',
    color: '#c8ff4d',
  },
  {
    id: 'mystery',
    name: 'Горутина в мешке',
    price: 14,
    effects: { vibe: 4 },
    xp: 6,
    description: 'Внутри что-то запущено. Без waitgroup: может повезти, а может и нет.',
    quip: 'Гофер распаковал «Горутину в мешке». Она что-то принесла.',
    icon: 'gift',
    color: '#ffe36e',
    mystery: true,
  },
];

export const SHOP_BY_ID = Object.fromEntries(SHOP_ITEMS.map((item) => [item.id, item])) as Record<ShopItemId, ShopItem>;

export const SHOP_ITEM_META: Record<ShopItemId, { effects: string; icon: ShopIcon; color: string }> = Object.fromEntries(
  SHOP_ITEMS.map((item) => [item.id, { effects: formatEffects(item.effects), icon: item.icon, color: item.color }]),
) as Record<ShopItemId, { effects: string; icon: ShopIcon; color: string }>;

/* ------------------------------------------------------------------ */
/*  Small helpers                                                      */
/* ------------------------------------------------------------------ */

let logCounter = 0;

function uid(): string {
  logCounter += 1;
  return `${Date.now().toString(36)}-${logCounter}`;
}

function clampStat(value: number): number {
  return Math.max(2, Math.min(100, value));
}

function pick<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function applyEffects(stats: Stats, effects: Partial<Stats>): Stats {
  const next = { ...stats };
  for (const key of STAT_KEYS) {
    const delta = effects[key];
    if (typeof delta === 'number') next[key] = clampStat(next[key] + delta);
  }
  return next;
}

export function formatEffectValue(value: number): string {
  const rounded = Math.round(value);
  return `${rounded > 0 ? '+' : rounded < 0 ? '−' : ''}${Math.abs(rounded)}`;
}

export function formatEffects(effects: Partial<Stats>): string {
  return STAT_KEYS.filter((key) => typeof effects[key] === 'number' && effects[key] !== 0)
    .map((key) => `${STAT_META[key].short} ${formatEffectValue(effects[key] as number)}`)
    .join(', ');
}

function appendLog(log: LogEntry[], text: string, tone: LogTone, at: number): LogEntry[] {
  return [{ id: uid(), text, tone, at }, ...log].slice(0, 36);
}

export function timeAgo(at: number, now: number): string {
  const seconds = Math.max(0, Math.floor((now - at) / 1000));
  if (seconds < 8) return 'только что';
  if (seconds < 60) return `${seconds} с назад`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} мин назад`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ч назад`;
  return `${Math.floor(hours / 24)} дн назад`;
}

export function getVisitorRemaining(state: GameState, now: number): number {
  if (!state.visitor) return 0;
  return Math.max(0, Math.ceil((state.visitor.until - now) / 1000));
}

export function getVisitCooldown(state: GameState, id: MascotId, now: number): number {
  const until = state.cooldowns[`visit:${id}`] ?? 0;
  return Math.max(0, Math.ceil((until - now) / 1000));
}

export interface Mood {
  key: 'sleep' | 'derzko' | 'good' | 'meh' | 'sad' | 'angry';
  label: string;
  line: string;
  hearts: number;
  average: number;
}

export function getMood(state: GameState): Mood {
  const average = (state.stats.satiety + state.stats.vibe + state.stats.energy + state.stats.clean) / 4;
  if (state.sleeping) {
    return { key: 'sleep', label: 'Спит', line: 'Спит. Ему снится канал на миллион буферов.', hearts: 4, average };
  }
  if (average >= 76 && Math.min(...STAT_KEYS.map((k) => state.stats[k])) >= 55) {
    return { key: 'derzko', label: 'В ударе', line: 'Горутины сыты, каналы открыты, go vet молчит.', hearts: 5, average };
  }
  if (average >= 58) {
    return { key: 'good', label: 'Бодрый', line: 'Всё компилируется с первого раза. Бывает же.', hearts: 4, average };
  }
  if (average >= 38) {
    return { key: 'meh', label: 'Так себе', line: 'Сидит, смотрит в слайс. Ни паники, ни вайба.', hearts: 3, average };
  }
  if (average >= 22) {
    return { key: 'sad', label: 'Кислый', line: 'Загрустил. Кажется, где-то опять nil.', hearts: 2, average };
  }
  return { key: 'angry', label: 'Бунтует', line: 'Паникует: слишком много легаси на один модуль.', hearts: 1, average };
}

/* ------------------------------------------------------------------ */
/*  Initial state & persistence                                        */
/* ------------------------------------------------------------------ */

export function createInitialState(now: number): GameState {
  return {
    version: 1,
    stats: { satiety: 58, vibe: 72, energy: 64, clean: 54 },
    coins: 28,
    xp: 18,
    log: [
      {
        id: uid(),
        at: now,
        text: 'Гофер переехал в тамагочи. Осмотрелся, уже ворчит.',
        tone: 'system',
      },
      {
        id: uid(),
        at: now,
        text: 'Голоден, но виду не подаёт. Покорми его.',
        tone: 'food',
      },
    ],
    lastTick: now,
    sleeping: false,
    sleepUntil: 0,
    cooldowns: {},
    visitor: null,
    visited: {},
    highScore: 0,
    gamesPlayed: 0,
    totalActions: 0,
    muted: false,
    welcomed: false,
    lastEventAt: now,
    warnings: {},
    bought: {},
    createdAt: now,
  };
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function loadState(now: number): GameState {
  const base = createInitialState(now);
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem('nakhval-tamagotchi-v1');
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<GameState> | null;
    if (!parsed || parsed.version !== 1) return base;

    const stats = { ...base.stats };
    if (parsed.stats && typeof parsed.stats === 'object') {
      for (const key of STAT_KEYS) {
        const value = (parsed.stats as Partial<Stats>)[key];
        if (isFiniteNumber(value)) stats[key] = clampStat(value);
      }
    }

    const visitor = parsed.visitor && typeof parsed.visitor.id === 'string' && MASCOT_BY_ID[parsed.visitor.id as MascotId]
      ? { id: parsed.visitor.id as MascotId, until: isFiniteNumber(parsed.visitor.until) ? parsed.visitor.until : 0 }
      : null;

    return {
      ...base,
      stats,
      coins: isFiniteNumber(parsed.coins) ? Math.max(0, Math.round(parsed.coins)) : base.coins,
      xp: isFiniteNumber(parsed.xp) ? Math.max(0, parsed.xp) : base.xp,
      log: Array.isArray(parsed.log)
        ? parsed.log.filter((entry): entry is LogEntry => Boolean(entry && typeof entry.text === 'string')).slice(0, 36)
        : base.log,
      lastTick: isFiniteNumber(parsed.lastTick) ? parsed.lastTick : now,
      sleeping: Boolean(parsed.sleeping),
      sleepUntil: isFiniteNumber(parsed.sleepUntil) ? parsed.sleepUntil : 0,
      cooldowns: parsed.cooldowns && typeof parsed.cooldowns === 'object' ? parsed.cooldowns : {},
      visitor,
      visited: parsed.visited && typeof parsed.visited === 'object' ? parsed.visited : {},
      highScore: isFiniteNumber(parsed.highScore) ? Math.max(0, Math.round(parsed.highScore)) : 0,
      gamesPlayed: isFiniteNumber(parsed.gamesPlayed) ? Math.max(0, Math.round(parsed.gamesPlayed)) : 0,
      totalActions: isFiniteNumber(parsed.totalActions) ? Math.max(0, Math.round(parsed.totalActions)) : 0,
      muted: Boolean(parsed.muted),
      welcomed: Boolean(parsed.welcomed),
      lastEventAt: isFiniteNumber(parsed.lastEventAt) ? parsed.lastEventAt : now,
      warnings: parsed.warnings && typeof parsed.warnings === 'object' ? parsed.warnings : {},
      bought: parsed.bought && typeof parsed.bought === 'object' ? parsed.bought : {},
      createdAt: isFiniteNumber(parsed.createdAt) ? parsed.createdAt : now,
    };
  } catch {
    return base;
  }
}

export function saveState(state: GameState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* Приватный режим или переполненное хранилище — просто живём без сохранения. */
  }
}

/* ------------------------------------------------------------------ */
/*  Decay & ticking                                                    */
/* ------------------------------------------------------------------ */

function applyRates(stats: Stats, seconds: number, sleeping: boolean, factor: number): Stats {
  if (seconds <= 0) return stats;
  const next = { ...stats };
  if (sleeping) {
    next.energy = clampStat(next.energy + 0.5 * seconds * (factor < 1 ? 0.45 : 1));
    next.satiety = clampStat(next.satiety - 0.004 * seconds * factor);
    next.vibe = clampStat(next.vibe - 0.002 * seconds * factor);
    next.clean = clampStat(next.clean - 0.003 * seconds * factor);
  } else {
    next.satiety = clampStat(next.satiety - 0.02 * seconds * factor);
    next.vibe = clampStat(next.vibe - 0.014 * seconds * factor);
    next.energy = clampStat(next.energy - 0.01 * seconds * factor);
    next.clean = clampStat(next.clean - 0.015 * seconds * factor);
  }
  return next;
}

const LOW_MESSAGES: Record<StatKey, { text: string; tone: LogTone }> = {
  satiety: { text: 'Гофер голоден. Уже посматривает на твой обед.', tone: 'food' },
  vibe: { text: 'Гоферу скучно. Он начал спорить с компилятором.', tone: 'vibe' },
  energy: { text: 'Гофер зевает. Пора спать, пока он не уснул в твоей чашке.', tone: 'sleep' },
  clean: { text: 'Гофер развёл бардак из байтиков. Пора прибраться.', tone: 'clean' },
};

const RANDOM_EVENTS: Array<{ text: string; effects?: Partial<Stats>; coins?: number }> = [
  { text: 'Гофер продал на Avito старый зарядник. В кармане +5 байтиков.', coins: 5 },
  { text: 'Гофер переписал микросервис на Go. Вайб +6.', effects: { vibe: 6 } },
  { text: 'Гофер запустил go test ./... Всё зелёное, чистота +6.', effects: { clean: 6 } },
  { text: 'Гофер нашёл в кармане энергетик. Энергия +6.', effects: { energy: 6 } },
  { text: 'Гофер сделал go mod tidy и нашёл 4 лишних байтика.', coins: 4 },
  { text: 'Гофер поймал nil-указатель и заработал 5 байтиков.', coins: 5 },
  { text: 'Гофер посмотрел доклад с AvitoTech. Вайб +5.', effects: { vibe: 5 } },
  { text: 'Гофер протёр экран тамагочи. Чистота +6.', effects: { clean: 6 } },
];

export function tick(state: GameState, now: number): TickResult {
  const rawSeconds = (now - state.lastTick) / 1000;
  if (rawSeconds <= 0.25 && !(state.visitor && now >= state.visitor.until) && !(state.sleeping && now >= state.sleepUntil)) {
    return { state, notices: [] };
  }

  let stats = { ...state.stats };
  let sleeping = state.sleeping;
  let sleepUntil = state.sleepUntil;
  let visitor = state.visitor;
  let lastEventAt = state.lastEventAt;
  const warnings = { ...state.warnings };
  let log = state.log;
  let coins = state.coins;
  const notices: TickNotice[] = [];

  const seconds = Math.min(Math.max(rawSeconds, 0), MAX_OFFLINE_SEC);
  const offline = rawSeconds > 10;
  const factor = offline ? OFFLINE_FACTOR : 1;

  if (sleeping) {
    const sleepLeft = Math.max(0, (sleepUntil - state.lastTick) / 1000);
    const sleepSpan = Math.min(seconds, sleepLeft);
    if (sleepSpan > 0) stats = applyRates(stats, sleepSpan, true, factor);
    const rest = seconds - sleepSpan;
    if (rest > 0) stats = applyRates(stats, rest, false, factor);
  } else {
    stats = applyRates(stats, seconds, false, factor);
  }

  if (sleeping && now >= sleepUntil) {
    sleeping = false;
    sleepUntil = 0;
    const text = 'Гофер выспался. Глаза горят, энергия на месте.';
    log = appendLog(log, text, 'sleep', now);
    notices.push({ text, tone: 'sleep', toast: true, fx: 'wake' });
  }

  if (visitor && now >= visitor.until) {
    visitor = null;
  }

  if (!sleeping) {
    for (const key of STAT_KEYS) {
      const wasWarned = warnings[key] ?? 0;
      if (stats[key] < 18 && now - wasWarned > 90_000) {
        warnings[key] = now;
        const message = LOW_MESSAGES[key];
        log = appendLog(log, message.text, message.tone, now);
        notices.push({ text: message.text, tone: message.tone, toast: true });
      }
    }
  }

  if (!sleeping && now - lastEventAt > 70_000 && Math.random() < 0.14) {
    const event = pick(RANDOM_EVENTS);
    lastEventAt = now;
    if (event.effects) stats = applyEffects(stats, event.effects);
    if (event.coins) coins += event.coins;
    log = appendLog(log, event.text, 'vibe', now);
    notices.push({ text: event.text, tone: 'vibe', toast: true });
  }

  const nextState: GameState = {
    ...state,
    stats: {
      satiety: round1(stats.satiety),
      vibe: round1(stats.vibe),
      energy: round1(stats.energy),
      clean: round1(stats.clean),
    },
    sleeping,
    sleepUntil,
    visitor,
    lastEventAt,
    warnings,
    log,
    coins,
    lastTick: now,
  };

  return { state: nextState, notices };
}

/* ------------------------------------------------------------------ */
/*  XP & levels                                                        */
/* ------------------------------------------------------------------ */

function withXp(state: GameState, amount: number, now: number): { state: GameState; levelUp?: LevelUp } {
  const previous = getLevelInfo(state.xp);
  const xp = Math.max(0, state.xp + amount);
  const next = getLevelInfo(xp);
  if (next.level > previous.level) {
    const reward = 25 * next.level;
    const levelUp: LevelUp = { level: next.level, title: next.title, reward };
    const text = `Новый уровень: «${next.title}»! Гофер получил ${reward} байтиков и стал ещё дерзче.`;
    return {
      state: {
        ...state,
        xp,
        coins: state.coins + reward,
        log: appendLog(state.log, text, 'level', now),
      },
      levelUp,
    };
  }
  return { state: { ...state, xp } };
}

function buildSummary(effects: Partial<Stats>, coins = 0, xp = 0): string {
  const parts: string[] = [];
  const formatted = formatEffects(effects);
  if (formatted) parts.push(formatted);
  if (coins > 0) parts.push(`байтики +${coins}`);
  if (xp > 0) parts.push(`дерзость +${xp}`);
  return parts.join(', ');
}

/* ------------------------------------------------------------------ */
/*  Actions                                                            */
/* ------------------------------------------------------------------ */

const ACTION_LINES: Record<Exclude<ActionKey, 'sleep'>, string[]> = {
  feed: [
    'Гофер умял шаурму. Горутин стало на одну больше.',
    'Хрум-хрум. go vet теперь молчит даже на полный рот.',
    'Шаурма ушла в канал. Гофер доволен, буфер полон.',
    'Гофер поел и пообещал не паниковать. До следующего дедлайна.',
  ],
  play: [
    'Гофер погонял мяч. Сборка прошла без ошибок.',
    'Перекинулись в мяч. Гофер жульничал, как горутина без мьютекса.',
    'Гофер размял лапы и запустил go test -race. Чисто.',
    'Мяч пойман, вайб собран, слайс вырос.',
  ],
  clean: [
    'Гофер прошёлся gofmt. Код блестит, лишних пробелов нет.',
    'Гофер прибрался. Мусор ушёл, но garbage collector всё равно ворчит.',
    'Гофер вынес легаси на помойку. Линтер выдохнул.',
    'Гофер протёр экран и спрятал пыль под ковёр. Как обычно.',
  ],
};

const ACTION_STATS: Record<Exclude<ActionKey, 'sleep'>, Partial<Stats>> = {
  feed: { satiety: 24, vibe: 3, energy: -2 },
  play: { vibe: 22, energy: -9, satiety: -6, clean: -5 },
  clean: { clean: 30, vibe: 4, energy: -2 },
};

function fail(state: GameState, text: string, detail?: string): TransitionResult {
  return { state, ok: false, toast: { text, detail, tone: 'warn' } };
}

export function performAction(state: GameState, action: ActionKey, now: number): TransitionResult {
  const config = ACTION_CONFIG[action];
  const cooldownUntil = state.cooldowns[action] ?? 0;
  if (cooldownUntil > now) {
    const wait = Math.ceil((cooldownUntil - now) / 1000);
    return fail(state, 'Гофер ещё не отошёл', `Подожди ${wait} с, и можно снова.`);
  }

  /* --- сон / пробуждение --- */
  if (action === 'sleep') {
    if (state.sleeping) {
      const text = 'Гофер проснулся. Ворчит, но уже готов к подвигам.';
      return {
        state: {
          ...state,
          sleeping: false,
          sleepUntil: 0,
          cooldowns: { ...state.cooldowns, sleep: now + config.cooldown },
          log: appendLog(state.log, text, 'sleep', now),
          totalActions: state.totalActions + 1,
        },
        ok: true,
        fx: 'wake',
        toast: { text, detail: 'Бодрость вернулась в чат.', tone: 'success' },
      };
    }
    if (state.stats.energy >= 99) {
      return fail(state, 'Гофер и так бодр', 'Как будто выпил три энергетика. Дай ему поиграть.');
    }
    if (state.visitor && now < state.visitor.until) {
      return fail(state, 'В тамагочи гость', 'Усыпить Гофера можно, когда гость уйдёт. Осталось совсем недолго.');
    }
    const stats = applyEffects(state.stats, { energy: 26, satiety: -3, vibe: 2 });
    const text = 'Гофер уснул. Через пару секунд проснётся бодрее.';
    let next: GameState = {
      ...state,
      stats,
      sleeping: true,
      sleepUntil: now + SLEEP_DURATION,
      cooldowns: { ...state.cooldowns, sleep: now + config.cooldown },
      log: appendLog(state.log, text, 'sleep', now),
      totalActions: state.totalActions + 1,
    };
    const boosted = withXp(next, config.xp, now);
    next = boosted.state;
    return {
      state: next,
      ok: true,
      fx: 'sleep',
      levelUp: boosted.levelUp,
      toast: boosted.levelUp
        ? { text: `Новый уровень: «${boosted.levelUp.title}»!`, detail: `Гофер уснул с чувством выполненного долга, байтики +${boosted.levelUp.reward}`, tone: 'level' }
        : { text: 'Гофер уснул', detail: buildSummary({ energy: 26 }, 0, config.xp), tone: 'success' },
    };
  }

  /* --- проверки «уже максимум / нет сил» --- */
  if (action === 'feed' && state.stats.satiety >= 99) {
    return fail(state, 'Гофер наелся до отказа', 'Даже донатик не лезет. Попозже.');
  }
  if (action === 'clean' && state.stats.clean >= 99) {
    return fail(state, 'В коде Гофера и так ни пылинки', 'Он даже гордится. Дай ему лучше поиграть.');
  }
  if (action === 'play' && state.stats.energy <= 8) {
    return fail(state, 'Гофер выдохся', 'Сначала уложи его спать, потом поиграете.');
  }

  const wasSleeping = state.sleeping;
  const delta = ACTION_STATS[action];
  const effects = { ...delta };
  let stats = applyEffects(state.stats, effects);

  const coins = config.coins;
  const line = pick(ACTION_LINES[action]);
  let log = state.log;
  if (wasSleeping) {
    log = appendLog(log, 'Гофер проснулся ради такого дела.', 'sleep', now);
  }
  log = appendLog(log, line, action === 'feed' ? 'food' : action === 'play' ? 'vibe' : 'clean', now);

  let next: GameState = {
    ...state,
    stats,
    coins: state.coins + coins,
    sleeping: false,
    sleepUntil: wasSleeping ? 0 : state.sleepUntil,
    cooldowns: { ...state.cooldowns, [action]: now + config.cooldown },
    log,
    totalActions: state.totalActions + 1,
  };

  const boosted = withXp(next, config.xp, now);
  next = boosted.state;

  const summary = buildSummary(effects, coins, config.xp);
  return {
    state: next,
    ok: true,
    fx: action,
    levelUp: boosted.levelUp,
    toast: boosted.levelUp
      ? {
          text: `Новый уровень: «${boosted.levelUp.title}»!`,
          detail: `${line} ${summary}, байтики +${boosted.levelUp.reward}`,
          tone: 'level',
        }
      : { text: line, detail: summary, tone: 'success' },
  };
}

export function petGopher(state: GameState, now: number): TransitionResult {
  const cooldownUntil = state.cooldowns.pet ?? 0;
  if (cooldownUntil > now) {
    return { state, ok: false };
  }
  const gain = state.sleeping ? 1 : 3;
  const xpGain = state.sleeping ? 1 : 2;
  const stats = applyEffects(state.stats, { vibe: gain });
  const line = state.sleeping
    ? pick(['Гофер улыбается во сне. Наверное, ему снится чистый код.', 'Гофер что-то пробормотал во сне. Кажется, «ещё один байтик».'])
    : pick([
        'Гофер урчит от удовольствия. Гладить себя разрешает.',
        'Гофер жмурится и делает вид, что ему всё равно.',
        'Ты потрепал Гофера. Горутины довольно зашевелились.',
      ]);
  let next: GameState = {
    ...state,
    stats,
    cooldowns: { ...state.cooldowns, pet: now + (state.sleeping ? 800 : 1100) },
    log: appendLog(state.log, line, 'vibe', now),
  };
  const boosted = withXp(next, xpGain, now);
  next = boosted.state;
  return {
    state: next,
    ok: true,
    fx: 'love',
    levelUp: boosted.levelUp,
    toast: boosted.levelUp
      ? {
          text: `Новый уровень: «${boosted.levelUp.title}»!`,
          detail: `${line} байтики +${boosted.levelUp.reward}`,
          tone: 'level',
        }
      : state.sleeping
        ? undefined
        : { text: 'Гофер доволен', detail: buildSummary({ vibe: gain }, 0, xpGain), tone: 'success' },
  };
}

/* ------------------------------------------------------------------ */
/*  Shop                                                               */
/* ------------------------------------------------------------------ */

export function isItemUseful(item: ShopItem, state: GameState): boolean {
  if (item.mystery) return STAT_KEYS.some((key) => state.stats[key] < 98);
  return STAT_KEYS.some((key) => (item.effects[key] ?? 0) > 0 && state.stats[key] < 99.5);
}

export function buyItem(state: GameState, itemId: ShopItemId, now: number): TransitionResult {
  const item = SHOP_BY_ID[itemId];
  if (!item) return fail(state, 'Такого товара нет на барахолке');
  if (state.coins < item.price) {
    return fail(state, 'Не хватает байтиков', `Нужно ${item.price}, а у тебя ${state.coins}. Загляни в «Хватай байты».`);
  }
  if (!isItemUseful(item, state)) {
    return fail(state, 'Гоферу это сейчас не нужно', `«${item.name}» не даст эффекта: всё уже на максимуме.`);
  }

  let effects: Partial<Stats> = { ...item.effects };
  if (item.mystery) {
    const available = STAT_KEYS.filter((key) => state.stats[key] < 98);
    const key = pick(available);
    const bonus = 14 + Math.floor(Math.random() * 19);
    effects = { [key]: bonus, vibe: 4 };
  }

  const stats = applyEffects(state.stats, effects);
  const summary = buildSummary(effects, 0, item.xp);
  let next: GameState = {
    ...state,
    stats,
    coins: state.coins - item.price,
    bought: { ...state.bought, [itemId]: (state.bought[itemId] ?? 0) + 1 },
    log: appendLog(state.log, `${item.quip} ${formatEffects(effects)}.`, 'shop', now),
  };
  const boosted = withXp(next, item.xp, now);
  next = boosted.state;

  return {
    state: next,
    ok: true,
    fx: item.mystery || itemId === 'energy' || itemId === 'smoothie' ? 'buy' : itemId === 'soap' ? 'clean' : 'feed',
    levelUp: boosted.levelUp,
    effectSummary: summary,
    toast: boosted.levelUp
      ? {
          text: `Новый уровень: «${boosted.levelUp.title}»!`,
          detail: `${item.name}: ${summary}, байтики +${boosted.levelUp.reward}`,
          tone: 'level',
        }
      : { text: item.name, detail: summary, tone: 'success' },
  };
}

/* ------------------------------------------------------------------ */
/*  Guests                                                             */
/* ------------------------------------------------------------------ */

export function visitMascot(state: GameState, id: MascotId, now: number): TransitionResult {
  const mascot = MASCOT_BY_ID[id];
  if (!mascot) return fail(state, 'Такого гостя нет');
  if (state.sleeping) {
    return fail(state, 'Гофер спит', 'Разбуди его, чтобы позвать гостей.');
  }
  if (state.visitor && now < state.visitor.until) {
    const current = MASCOT_BY_ID[state.visitor.id];
    return fail(state, `Гофер уже принимает гостя: ${current.name}`, 'Подожди, пока тот уйдёт.');
  }
  const cooldownUntil = state.cooldowns[`visit:${id}`] ?? 0;
  if (cooldownUntil > now) {
    const wait = Math.ceil((cooldownUntil - now) / 1000);
    return fail(state, 'Этот гость уже заходил недавно', `Дадим Гоферу передохнуть. Приходи через ${wait} с.`);
  }

  const effects: Partial<Stats> = { vibe: 6 };
  const stats = applyEffects(state.stats, effects);
  let next: GameState = {
    ...state,
    stats,
    visitor: { id, until: now + VISIT_DURATION },
    visited: { ...state.visited, [id]: now },
    cooldowns: { ...state.cooldowns, [`visit:${id}`]: now + VISIT_COOLDOWN },
    log: appendLog(state.log, `${mascot.greeting} Вайб +6.`, 'visit', now),
    totalActions: state.totalActions + 1,
  };
  const boosted = withXp(next, 7, now);
  next = boosted.state;
  return {
    state: next,
    ok: true,
    fx: 'visit',
    visitorId: id,
    levelUp: boosted.levelUp,
    toast: boosted.levelUp
      ? {
          text: `Новый уровень: «${boosted.levelUp.title}»!`,
          detail: `${mascot.greeting} Вайб +6, байтики +${boosted.levelUp.reward}`,
          tone: 'level',
        }
      : { text: `${mascot.name} в гостях!`, detail: `${mascot.role}, вайб +6, дерзость +7`, tone: 'success' },
  };
}

/* ------------------------------------------------------------------ */
/*  Mini-game reward                                                   */
/* ------------------------------------------------------------------ */

export function awardGame(state: GameState, rawScore: number, now: number): TransitionResult {
  const score = Math.max(0, Math.round(rawScore));
  const effects: Partial<Stats> = { vibe: 12 };
  const stats = applyEffects(state.stats, effects);
  const xpGain = 16 + Math.min(score, 20);
  let next: GameState = {
    ...state,
    stats,
    coins: state.coins + score,
    highScore: Math.max(state.highScore, score),
    gamesPlayed: state.gamesPlayed + 1,
    sleeping: false,
    sleepUntil: 0,
    log: appendLog(state.log, `Мини-игра «Хватай байты»: +${score} байтиков. Гофер впечатлён.`, 'vibe', now),
    totalActions: state.totalActions + 1,
  };
  const boosted = withXp(next, xpGain, now);
  next = boosted.state;
  return {
    state: next,
    ok: true,
    fx: 'game',
    levelUp: boosted.levelUp,
    toast: boosted.levelUp
      ? {
          text: `Новый уровень: «${boosted.levelUp.title}»!`,
          detail: `Хватай байты: +${score} байтиков, байтики +${boosted.levelUp.reward}`,
          tone: 'level',
        }
      : { text: `Хватай байты: +${score} байтиков`, detail: `вайб +12, дерзость +${xpGain}`, tone: 'success' },
  };
}

/* ------------------------------------------------------------------ */
/*  Misc UI helpers                                                    */
/* ------------------------------------------------------------------ */

export function dismissWelcome(state: GameState): GameState {
  return { ...state, welcomed: true };
}

export function toggleMuteState(state: GameState): GameState {
  return { ...state, muted: !state.muted };
}
