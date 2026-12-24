import { MASCOTS, MASCOT_BY_ID, GOPHER } from '../game/mascots';
import { SPRITES, spriteFor, type Emotion, type SpriteOwner } from '../game/sprites';
import { STAT_KEYS, STAT_META, getLevelInfo, getMood, type FxKind, type GameState } from '../game/game';
import { GO_BUBBLES } from '../game/goJokes';

export const SCREEN_W = 768;
export const SCREEN_H = 664;

export interface DrawerAction {
  kind: FxKind;
  /** performance.now() в момент запуска */
  start: number;
}

export interface DrawerInput {
  state: GameState;
  action: DrawerAction | null;
  levelAt: number | null;
  nowPerf: number;
  reducedMotion: boolean;
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.32);
  ctx.bezierCurveTo(x, y, x - size * 0.5, y, x - size * 0.5, y + size * 0.34);
  ctx.bezierCurveTo(x - size * 0.5, y + size * 0.64, x - size * 0.08, y + size * 0.82, x, y + size * 1.05);
  ctx.bezierCurveTo(x + size * 0.08, y + size * 0.82, x + size * 0.5, y + size * 0.64, x + size * 0.5, y + size * 0.34);
  ctx.bezierCurveTo(x + size * 0.5, y, x, y, x, y + size * 0.32);
  ctx.closePath();
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, points = 5, inner = 0.45): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 === 0 ? r : r * inner;
    const angle = (Math.PI / points) * i - Math.PI / 2;
    const px = x + Math.cos(angle) * radius;
    const py = y + Math.sin(angle) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

const ACTION_DURATION: Record<FxKind, number> = {
  feed: 1300,
  play: 1400,
  clean: 1400,
  sleep: 1600,
  wake: 1100,
  pet: 950,
  love: 950,
  visit: 1500,
  buy: 1300,
  level: 1000,
  game: 1500,
};

const BUBBLES: Partial<Record<FxKind, string[]>> = {
  feed: ['НЯМ!', 'БУФЕР ПОЛОН', 'GO, GO, GO!'],
  play: ['GO FUNC()', 'МЯЧ В КАНАЛЕ', 'RACE? НЕ СЛЫШАЛ'],
  clean: ['GOFMT!', '0 ЛИШНИХ БАЙТ', 'GO VET МОЛЧИТ'],
  sleep: ['DEFER SLEEP()', 'GC ОТДЫХАЕТ'],
  wake: ['Я ПРОСНУЛСЯ', 'GO FUNC() {}'],
  pet: ['ЕЩЁ GO!', 'УР-Р-Р…', 'ЛАДНО, Я НЕ ПРОТИВ'],
  love: ['ЕЩЁ GO!', 'УР-Р-Р…', 'ЛАДНО, Я НЕ ПРОТИВ'],
  buy: ['GO GET!', 'ТЕПЕРЬ МОЁ'],
  game: ['КРАСАВА!', 'БАЙТИКИ В КАНАЛЕ'],
  visit: ['ПРИВЕТ!', 'ЗАХОДИ В КАНАЛ'],
};

interface Spark {
  x: number;
  y: number;
  size: number;
  phase: number;
  speed: number;
}

interface Confetti {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  color: string;
  w: number;
  h: number;
  delay: number;
}

export class TamagotchiDrawer {
  private ctx: CanvasRenderingContext2D;
  private overlay: HTMLCanvasElement;
  private images = new Map<string, HTMLImageElement>();
  private stars: Spark[] = [];
  private confetti: Confetti[] = [];

  constructor(canvas: HTMLCanvasElement) {
    canvas.width = SCREEN_W;
    canvas.height = SCREEN_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('2D context is not available');
    this.ctx = ctx;

    const random = mulberry32(20261224);
    for (let i = 0; i < 46; i++) {
      this.stars.push({
        x: 20 + random() * (SCREEN_W - 40),
        y: 88 + random() * 370,
        size: 1.5 + random() * 3.2,
        phase: random() * Math.PI * 2,
        speed: 0.6 + random() * 1.6,
      });
    }

    const palette = ['#ffd36e', '#ff5f6d', '#4fe08c', '#9bdcff', '#fff8e8', '#ff9d5c'];
    for (let i = 0; i < 90; i++) {
      this.confetti.push({
        x: random() * SCREEN_W,
        y: 70 + random() * 260,
        vx: (random() - 0.5) * 320,
        vy: -160 - random() * 260,
        rot: random() * Math.PI,
        vr: (random() - 0.5) * 9,
        color: palette[Math.floor(random() * palette.length)],
        w: 8 + random() * 10,
        h: 5 + random() * 7,
        delay: random() * 0.14,
      });
    }

    this.overlay = this.buildOverlay();

    const spriteSources = Object.values(SPRITES).flatMap((set) => Object.values(set));
    const sources = [GOPHER.sprite, ...MASCOTS.map((m) => m.img), ...spriteSources];
    for (const src of new Set(sources)) {
      const image = new Image();
      image.decoding = 'async';
      image.src = src;
      this.images.set(src, image);
    }
  }

  private buildOverlay(): HTMLCanvasElement {
    const overlay = document.createElement('canvas');
    overlay.width = SCREEN_W;
    overlay.height = SCREEN_H;
    const ctx = overlay.getContext('2d');
    if (!ctx) return overlay;

    // Глянцевый блик сверху слева
    const glare = ctx.createLinearGradient(0, 0, SCREEN_W * 0.7, SCREEN_H * 0.68);
    glare.addColorStop(0, 'rgba(255,248,232,0.16)');
    glare.addColorStop(0.34, 'rgba(255,248,232,0.04)');
    glare.addColorStop(0.6, 'rgba(255,248,232,0)');
    ctx.fillStyle = glare;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    ctx.save();
    ctx.globalAlpha = 0.1;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(500, 0);
    ctx.lineTo(680, 0);
    ctx.lineTo(270, SCREEN_H);
    ctx.lineTo(190, SCREEN_H);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Виньетка
    const vignette = ctx.createRadialGradient(SCREEN_W / 2, SCREEN_H / 2, SCREEN_H * 0.28, SCREEN_W / 2, SCREEN_H / 2, SCREEN_W * 0.72);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(3,2,18,0.4)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    // Пиксельная сетка / сканлайны
    ctx.fillStyle = 'rgba(4,3,20,0.10)';
    for (let y = 0; y < SCREEN_H; y += 4) ctx.fillRect(0, y, SCREEN_W, 1.2);
    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    for (let x = 0; x < SCREEN_W; x += 6) ctx.fillRect(x, 0, 1, SCREEN_H);

    return overlay;
  }

  render(input: DrawerInput): void {
    const ctx = this.ctx;
    const { state, nowPerf, reducedMotion } = input;
    const t = nowPerf / 1000;
    const mood = getMood(state);
    const level = getLevelInfo(state.xp);

    ctx.clearRect(0, 0, SCREEN_W, SCREEN_H);
    ctx.save();
    roundRect(ctx, 0, 0, SCREEN_W, SCREEN_H, 58);
    ctx.clip();

    this.drawBackdrop(ctx, t, reducedMotion);
    this.drawTopBar(ctx, mood, level, t, reducedMotion);

    /* --- Активное действие --- */
    let action: DrawerAction | null = null;
    let actionT = 0;
    let actionProgress = 0;
    if (input.action) {
      const elapsed = (nowPerf - input.action.start) / 1000;
      const duration = ACTION_DURATION[input.action.kind] / 1000;
      if (elapsed >= 0 && elapsed < duration) {
        action = input.action;
        actionT = elapsed;
        actionProgress = elapsed / duration;
      }
    }

    const visitor = state.visitor ? MASCOT_BY_ID[state.visitor.id] : null;
    const sleeping = state.sleeping;
    const bounceMotion = reducedMotion ? 0.25 : 1;

    const idleBob = reducedMotion ? 0 : Math.sin(t * 2.1) * 8;
    const breathe = reducedMotion ? 0 : Math.sin(t * 1.6) * 0.018;

    let petX = SCREEN_W / 2;
    let petY = 356 + idleBob;
    let scale = 1 + breathe;
    let rotation = reducedMotion ? 0 : Math.sin(t * 1.2) * 0.018;
    let filter = 'none';
    let dim = 0;

    if (sleeping && !visitor) {
      petY = 380 + (reducedMotion ? 0 : Math.sin(t * 1.1) * 5);
      rotation = 0.07;
      scale = 0.97;
      filter = 'saturate(0.8) brightness(0.88)';
      dim = 0.16;
    } else if (mood.key === 'sad' || mood.key === 'angry') {
      petY += 10;
    }

    let bubbleText: string | null = null;
    let foodProgress = -1;
    let ballProgress = -1;
    let bubbleAge = 0;
    let bubbleDuration = 1;

    if (action) {
      const kind = action.kind;
      const k = actionProgress;
      bubbleAge = actionT;
      bubbleDuration = ACTION_DURATION[kind] / 1000;

      if (kind === 'feed') {
        const hop = Math.abs(Math.sin(actionT * 9)) * 24 * (1 - k * 0.5) * bounceMotion;
        petY -= hop;
        rotation += Math.sin(actionT * 14) * 0.045 * (1 - k) * bounceMotion;
        scale += Math.sin(k * Math.PI) * 0.06;
        foodProgress = k;
      } else if (kind === 'play') {
        const jump = Math.abs(Math.sin(k * Math.PI * 2.5)) * 64 * (1 - k * 0.35) * bounceMotion;
        petY -= jump;
        rotation += Math.sin(k * Math.PI * 5) * 0.11 * (1 - k) * bounceMotion;
        scale += 0.06 * Math.abs(Math.cos(k * Math.PI * 2.5)) * bounceMotion;
        ballProgress = k;
      } else if (kind === 'clean') {
        rotation += Math.sin(actionT * 26) * 0.035 * (1 - k) * bounceMotion;
        petY += Math.sin(actionT * 18) * 4 * (1 - k) * bounceMotion;
        scale += Math.sin(k * Math.PI) * 0.03;
      } else if (kind === 'sleep') {
        petY = 356 + (380 - 356) * Math.min(1, k * 2.3) + idleBob * 0.2;
        rotation = 0.07 * Math.min(1, k * 2.2);
        scale = 1 - 0.03 * Math.min(1, k * 2.2);
        filter = 'saturate(0.8) brightness(0.88)';
        dim = 0.16 * Math.min(1, k * 2.2);
      } else if (kind === 'wake') {
        const jump = Math.abs(Math.sin(k * Math.PI * 2)) * 40 * (1 - k * 0.4) * bounceMotion;
        petY -= jump;
        rotation += Math.sin(k * Math.PI * 4) * 0.08 * (1 - k) * bounceMotion;
      } else if (kind === 'pet' || kind === 'love') {
        scale += Math.sin(k * Math.PI) * 0.055;
        rotation += Math.sin(actionT * 17) * 0.025 * (1 - k) * bounceMotion;
      } else if (kind === 'visit') {
        rotation += Math.sin(actionT * 12) * 0.035 * (1 - k) * bounceMotion;
        scale += 0.04 * Math.sin(k * Math.PI);
      } else if (kind === 'buy') {
        const jump = Math.abs(Math.sin(k * Math.PI * 2)) * 26 * (1 - k) * bounceMotion;
        petY -= jump;
        rotation += Math.sin(k * Math.PI * 4) * 0.05 * (1 - k) * bounceMotion;
      } else if (kind === 'game') {
        const jump = Math.abs(Math.sin(k * Math.PI * 3)) * 34 * (1 - k * 0.3) * bounceMotion;
        petY -= jump;
        rotation += Math.sin(k * Math.PI * 6) * 0.06 * (1 - k) * bounceMotion;
      }

      const lines = BUBBLES[kind];
      if (lines && lines.length > 0) bubbleText = lines[Math.floor(action.start / 997) % lines.length];
    }

    // В покое Гофер иногда выдаёт короткие Go-приколы
    if (!bubbleText && !sleeping && !visitor) {
      const cycle = 13;
      const phase = t % cycle;
      if (phase > 4 && phase < 8.4) {
        bubbleText = GO_BUBBLES[Math.floor(t / cycle) % GO_BUBBLES.length];
        bubbleAge = phase - 4;
        bubbleDuration = 4.4;
      }
    }

    /* --- Тень на «сцене» --- */
    const shadowY = 566;
    const shadow = ctx.createRadialGradient(petX, shadowY, 10, petX, shadowY, 190);
    shadow.addColorStop(0, 'rgba(0,0,0,0.46)');
    shadow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.translate(petX, shadowY);
    ctx.scale(1, 0.22);
    ctx.translate(-petX, -shadowY);
    ctx.fillStyle = shadow;
    ctx.beginPath();
    ctx.arc(petX, shadowY, 190, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    /* --- Питомец или гость: спрайт настроения --- */
    const fallbackSrc = visitor ? visitor.img : GOPHER.sprite;
    const chosen = this.chooseEmotion(state, action, visitor);
    const imageSrc = spriteFor(chosen.owner, chosen.emotion) ?? fallbackSrc;
    const image = this.images.get(imageSrc) ?? this.images.get(fallbackSrc);
    if (image && image.complete && image.naturalWidth > 0) {
      const maxW = visitor ? 470 : 480;
      const maxH = visitor ? 406 : 420;
      const imgScale = Math.min(maxW / image.naturalWidth, maxH / image.naturalHeight);
      const drawW = image.naturalWidth * imgScale;
      const drawH = image.naturalHeight * imgScale;

      ctx.save();
      ctx.translate(petX, petY);
      ctx.rotate(rotation);
      ctx.scale(scale, scale);
      if (filter !== 'none') ctx.filter = filter;
      ctx.drawImage(image, -drawW / 2, -drawH / 2 + 16, drawW, drawH);
      ctx.restore();
    }

    if (dim > 0) {
      ctx.fillStyle = `rgba(8,6,34,${dim})`;
      ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);
    }

    /* --- Эффекты действия --- */
    if (visitor && !sleeping && (!action || action.kind !== 'feed' && action.kind !== 'play')) {
      this.drawGuestBadge(ctx, visitor.name, visitor.role, visitor.accent);
    }

    if (foodProgress >= 0) this.drawFoodEffect(ctx, foodProgress, petX, petY, reducedMotion);
    if (ballProgress >= 0) this.drawBallEffect(ctx, ballProgress, petX, reducedMotion);
    if (action) this.drawActionParticles(ctx, action, t);

    if (sleeping && !visitor) this.drawZzz(ctx, t, petX + 165, petY - 210, reducedMotion);

    if (bubbleText && !reducedMotion) {
      const appear = Math.min(1, bubbleAge / 0.16);
      const disappear = Math.min(1, Math.max(0, (bubbleDuration - bubbleAge) / 0.2));
      const alpha = Math.min(appear, disappear);
      this.drawBubble(ctx, bubbleText, petX + (visitor ? 0 : 150), 168, alpha, reducedMotion);
    }

    /* --- Level up --- */
    if (input.levelAt !== null) {
      const levelElapsed = (nowPerf - input.levelAt) / 1000;
      if (levelElapsed >= 0 && levelElapsed < 2.1) this.drawLevelOverlay(ctx, levelElapsed, reducedMotion);
    }

    /* --- Нижняя панель статов --- */
    this.drawBottomStats(ctx, state);

    /* --- Стекло, сканлайны, виньетка --- */
    ctx.drawImage(this.overlay, 0, 0);

    ctx.restore();
  }

  private chooseEmotion(state: GameState, action: DrawerAction | null, visitor: (typeof MASCOT_BY_ID)[keyof typeof MASCOT_BY_ID] | null): { owner: SpriteOwner; emotion: Emotion } {
    const mood = getMood(state);
    const owner: SpriteOwner = visitor ? visitor.id : 'gopher';
    if (state.sleeping && !visitor) return { owner, emotion: 'sleepy' };
    if (action) return { owner, emotion: 'joy' };
    if (mood.key === 'angry') return { owner, emotion: 'angry' };
    if (mood.key === 'sad' || mood.key === 'meh') return { owner, emotion: 'sad' };
    if (mood.key === 'sleep') return { owner, emotion: 'sleepy' };
    return { owner, emotion: 'joy' };
  }

  private drawMiniTree(ctx: CanvasRenderingContext2D, x: number, baseY: number, height: number, color: string): void {
    ctx.save();
    ctx.fillStyle = color;
    ctx.fillRect(x - height * 0.035, baseY - height * 0.16, height * 0.07, height * 0.18);
    const tiers: Array<[number, number, number]> = [
      [height * 0.3, baseY - height * 0.08, height * 0.42],
      [height * 0.24, baseY - height * 0.36, height * 0.36],
      [height * 0.17, baseY - height * 0.64, height * 0.3],
    ];
    for (const [halfWidth, y, h] of tiers) {
      ctx.beginPath();
      ctx.moveTo(x, y - h);
      ctx.lineTo(x + halfWidth, y);
      ctx.lineTo(x - halfWidth, y);
      ctx.closePath();
      ctx.fill();
    }
    const lights: Array<[number, number, string]> = [
      [-0.1, 0.3, '#ffd36e'],
      [0.12, 0.42, '#ff5f6d'],
      [-0.02, 0.55, '#9bdcff'],
      [0.16, 0.22, '#fff8e8'],
      [-0.2, 0.2, '#ff5f6d'],
      [0.06, 0.72, '#ffd36e'],
    ];
    for (const [dx, fy, c] of lights) {
      ctx.fillStyle = c;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(x + dx * height, baseY - fy * height, Math.max(2.2, height * 0.028), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawBackdrop(ctx: CanvasRenderingContext2D, t: number, reducedMotion: boolean): void {
    const bg = ctx.createLinearGradient(0, 0, 0, SCREEN_H);
    bg.addColorStop(0, '#061a14');
    bg.addColorStop(0.45, '#103528');
    bg.addColorStop(0.78, '#0b271e');
    bg.addColorStop(1, '#05120d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    // Тёплое сияние за спиной питомца
    const sunX = 384;
    const sunY = 316;
    const sun = ctx.createRadialGradient(sunX, sunY, 20, sunX, sunY, 310);
    sun.addColorStop(0, 'rgba(255,211,110,0.32)');
    sun.addColorStop(0.45, 'rgba(255,95,109,0.15)');
    sun.addColorStop(1, 'rgba(255,95,109,0)');
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    ctx.save();
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = 'rgba(255,211,110,0.36)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(sunX, sunY + 10, 208, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,248,232,0.1)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sunX, sunY + 10, 246, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Снег и звёздочки
    const span = 460;
    for (let i = 0; i < this.stars.length; i++) {
      const star = this.stars[i];
      const fall = reducedMotion ? 0 : t * (13 + star.speed * 14);
      const y = 102 + (((star.y - 102 + fall) % span) + span) % span;
      const x = star.x + (reducedMotion ? 0 : Math.sin(t * 0.7 + star.phase) * 9);
      const edgeFade = Math.max(0, Math.min(1, Math.min((y - 102) / 40, (102 + span - y) / 40)));
      const twinkle = reducedMotion ? 0.75 : 0.58 + 0.32 * Math.sin(t * star.speed + star.phase);
      ctx.globalAlpha = Math.max(0, twinkle * edgeFade);
      if (star.size > 3.6) {
        ctx.fillStyle = '#ffd36e';
        drawStar(ctx, x, y, star.size + 3.2, 4, 0.32);
        ctx.fill();
      } else {
        ctx.fillStyle = '#fff8e8';
        ctx.beginPath();
        ctx.arc(x, y, star.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Ёлочки на горизонте
    this.drawMiniTree(ctx, 86, 512, 108, '#0b3024');
    this.drawMiniTree(ctx, 164, 505, 70, '#0d3528');
    this.drawMiniTree(ctx, 668, 508, 118, '#0b3024');
    this.drawMiniTree(ctx, 592, 502, 74, '#0d3528');

    // Заснеженный «пол» с золотой сеткой
    const horizon = 486;
    const floor = ctx.createLinearGradient(0, horizon, 0, SCREEN_H);
    floor.addColorStop(0, 'rgba(6,24,18,0)');
    floor.addColorStop(0.35, 'rgba(6,24,18,0.72)');
    floor.addColorStop(1, 'rgba(4,16,12,0.97)');
    ctx.fillStyle = floor;
    ctx.fillRect(0, horizon, SCREEN_W, SCREEN_H - horizon);

    ctx.save();
    ctx.strokeStyle = 'rgba(255,211,110,0.18)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 7; i++) {
      const y = horizon + Math.pow((i + 1) / 7, 2) * 165;
      ctx.globalAlpha = 0.55 + i * 0.06;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(SCREEN_W, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,240,214,0.12)';
    for (let i = -6; i <= 6; i++) {
      ctx.globalAlpha = 0.5;
      ctx.beginPath();
      ctx.moveTo(SCREEN_W / 2 + i * 42, horizon);
      ctx.lineTo(SCREEN_W / 2 + i * 150, SCREEN_H);
      ctx.stroke();
    }
    ctx.restore();

    // Мягкое свечение горизонта
    const horizonGlow = ctx.createLinearGradient(0, horizon - 34, 0, horizon + 34);
    horizonGlow.addColorStop(0, 'rgba(255,211,110,0)');
    horizonGlow.addColorStop(0.5, 'rgba(255,211,110,0.2)');
    horizonGlow.addColorStop(1, 'rgba(255,211,110,0)');
    ctx.fillStyle = horizonGlow;
    ctx.fillRect(0, horizon - 34, SCREEN_W, 68);
  }

  private drawTopBar(
    ctx: CanvasRenderingContext2D,
    mood: ReturnType<typeof getMood>,
    level: ReturnType<typeof getLevelInfo>,
    t: number,
    reducedMotion: boolean,
  ): void {
    const pulse = reducedMotion ? 1 : 0.65 + 0.35 * Math.sin(t * 3.2);

    ctx.save();
    ctx.fillStyle = `rgba(255,211,110,${0.55 + 0.45 * pulse})`;
    ctx.beginPath();
    ctx.arc(48, 48, 7, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '800 28px Unbounded Variable, Unbounded, Manrope, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText('ГОФЕР', 66, 47);

    ctx.font = '700 14px Manrope Variable, Manrope, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.fillText(`УР. ${level.level}, ${level.title.toUpperCase()}`, 67, 77);

    // Сердечки настроения
    for (let i = 0; i < 5; i++) {
      const filled = i < mood.hearts;
      ctx.fillStyle = filled ? '#ff5f6d' : 'rgba(255,255,255,0.16)';
      drawHeart(ctx, 720 - i * 27, 36, 17);
      ctx.fill();
    }

    // Маленький бейдж справа сверху
    ctx.font = '700 12px Manrope Variable, Manrope, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillText(mood.label.toUpperCase(), 720, 77);

    ctx.restore();

    // Тонкая линия под шапкой
    ctx.save();
    const line = ctx.createLinearGradient(34, 0, SCREEN_W - 34, 0);
    line.addColorStop(0, 'rgba(255,255,255,0.02)');
    line.addColorStop(0.5, 'rgba(255,255,255,0.18)');
    line.addColorStop(1, 'rgba(255,255,255,0.02)');
    ctx.fillStyle = line;
    ctx.fillRect(34, 98, SCREEN_W - 68, 1.5);
    ctx.restore();
  }

  private drawGuestBadge(ctx: CanvasRenderingContext2D, name: string, role: string, accent: string): void {
    const label = `${name.toUpperCase()}, ${role.toUpperCase()}`;
    ctx.save();
    ctx.font = '800 16px Unbounded Variable, Unbounded, Manrope, sans-serif';
    const width = ctx.measureText(label).width + 42;
    const x = SCREEN_W / 2 - width / 2;
    roundRect(ctx, x, 112, width, 36, 18);
    ctx.fillStyle = '#fff8e8';
    ctx.fill();
    ctx.strokeStyle = '#10231c';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, SCREEN_W / 2, 131);
    ctx.restore();
  }

  private drawBubble(
    ctx: CanvasRenderingContext2D,
    text: string,
    x: number,
    y: number,
    alpha: number,
    reducedMotion: boolean,
  ): void {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    if (!reducedMotion) ctx.rotate(-0.045);

    ctx.font = '800 24px Unbounded Variable, Unbounded, Manrope, sans-serif';
    const textWidth = ctx.measureText(text).width;
    const w = textWidth + 46;
    const h = 58;
    const x0 = -w / 2;
    const y0 = -h / 2;

    roundRect(ctx, x0 + 5, y0 + 7, w, h, 22);
    ctx.fillStyle = 'rgba(8,6,28,0.5)';
    ctx.fill();

    roundRect(ctx, x0, y0, w, h, 22);
    ctx.fillStyle = '#fff8e8';
    ctx.fill();
    ctx.strokeStyle = '#10231c';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Хвостик
    ctx.beginPath();
    ctx.moveTo(-16, y0 + h - 3);
    ctx.lineTo(-30, y0 + h + 20);
    ctx.lineTo(10, y0 + h - 3);
    ctx.closePath();
    ctx.fillStyle = '#fff8e8';
    ctx.fill();
    ctx.strokeStyle = '#10231c';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-13, y0 + h - 2);
    ctx.lineTo(7, y0 + h - 2);
    ctx.strokeStyle = '#fff8e8';
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.fillStyle = '#10231c';
    ctx.font = '800 24px Unbounded Variable, Unbounded, Manrope, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, 2);
    ctx.restore();
  }

  private drawFoodEffect(ctx: CanvasRenderingContext2D, k: number, petX: number, petY: number, reducedMotion: boolean): void {
    ctx.save();
    const startX = petX + 230;
    const startY = petY + 10;
    const endX = petX + 26;
    const endY = petY - 18;
    if (k < 0.55) {
      const p = Math.min(1, k / 0.42);
      const ease = 1 - Math.pow(1 - p, 3);
      const x = startX + (endX - startX) * ease;
      const y = startY + (endY - startY) * ease - Math.sin(p * Math.PI) * 46;
      const rot = reducedMotion ? 0 : Math.sin(p * Math.PI * 2) * 0.3;
      this.drawShawarma(ctx, x, y, 1 - p * 0.25, rot);
    } else {
      // Крошки
      const p = (k - 0.55) / 0.45;
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2 + 0.4;
        const dist = 28 + p * 70 * (0.5 + (i % 3) * 0.25);
        ctx.globalAlpha = Math.max(0, 1 - p * 1.2);
        ctx.fillStyle = i % 2 === 0 ? '#ffe0b0' : '#7fd89f';
        ctx.beginPath();
        ctx.arc(endX + Math.cos(angle) * dist, endY + Math.sin(angle) * dist + p * 26, 5 + (i % 2) * 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawShawarma(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, rotation: number): void {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.scale(scale, scale);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#10231c';
    ctx.lineWidth = 5;

    // Лаваш
    ctx.beginPath();
    ctx.moveTo(-34, -22);
    ctx.quadraticCurveTo(8, -54, 42, -16);
    ctx.quadraticCurveTo(48, 14, 14, 44);
    ctx.quadraticCurveTo(-6, 24, -34, -22);
    ctx.closePath();
    ctx.fillStyle = '#ffd9a3';
    ctx.fill();
    ctx.stroke();

    // Начинка
    ctx.beginPath();
    ctx.moveTo(-24, -18);
    ctx.quadraticCurveTo(10, -36, 32, -10);
    ctx.quadraticCurveTo(16, -2, 24, 14);
    ctx.quadraticCurveTo(2, 2, -12, 12);
    ctx.quadraticCurveTo(-6, -2, -24, -18);
    ctx.closePath();
    ctx.fillStyle = '#7fd89f';
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ff7a59';
    ctx.beginPath();
    ctx.ellipse(8, 0, 9, 6, 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawBallEffect(ctx: CanvasRenderingContext2D, k: number, petX: number, reducedMotion: boolean): void {
    ctx.save();
    const x = petX - 250 + k * 500;
    const bounce = Math.abs(Math.sin(k * Math.PI * 4)) * 150 * (1 - k * 0.35);
    const y = 520 - bounce;
    const squash = 1 - Math.min(0.25, (1 - Math.abs(Math.sin(k * Math.PI * 4))) * 0.18);

    ctx.globalAlpha = Math.min(1, (1 - k) * 6);
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.fillStyle = '#ffd36e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.ellipse(x, 548, 26 * squash, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(x, y, 28 / squash, 28 * squash, reducedMotion ? 0 : k * 8, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd36e';
    ctx.fill();
    ctx.strokeStyle = '#10231c';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(x - 9, y - 8, 6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fill();

    // Искорки на траектории
    for (let i = 0; i < 4; i++) {
      const trailX = petX - 250 + Math.max(0, k - i * 0.045) * 500;
      const trailBounce = Math.abs(Math.sin(Math.max(0, k - i * 0.045) * Math.PI * 4)) * 150 * (1 - k * 0.35);
      ctx.globalAlpha = Math.max(0, (1 - k) * 0.7 - i * 0.13);
      ctx.fillStyle = i % 2 === 0 ? '#ff5f6d' : '#9bdcff';
      drawStar(ctx, trailX, 510 - trailBounce, 8 - i, 4, 0.35);
      ctx.fill();
    }
    ctx.restore();
  }

  private drawActionParticles(ctx: CanvasRenderingContext2D, action: DrawerAction, t: number): void {
    const kind = action.kind;
    const elapsed = (t * 1000 - action.start) / 1000;
    const duration = ACTION_DURATION[kind] / 1000;
    const k = Math.min(1, elapsed / duration);

    ctx.save();
    if (kind === 'clean' || kind === 'wake' || kind === 'buy' || kind === 'game' || kind === 'play' || kind === 'visit') {
      const count = kind === 'wake' ? 9 : 13;
      for (let i = 0; i < count; i++) {
        const seed = i * 1.73 + action.start * 0.001;
        if (kind === 'clean') {
          const px = 170 + ((i * 97 + Math.sin(seed) * 60) % 430);
          const py = 500 - ((elapsed * (95 + (i % 4) * 24) + i * 47) % 340);
          const radius = 8 + (i % 4) * 5 + Math.sin(elapsed * 5 + i) * 2;
          ctx.globalAlpha = Math.max(0, 0.85 - k * 0.55);
          ctx.strokeStyle = i % 3 === 0 ? '#4fe08c' : '#9bdcff';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(px, py, radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(155,220,255,0.16)';
          ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.7)';
          ctx.beginPath();
          ctx.arc(px - radius * 0.3, py - radius * 0.3, radius * 0.2, 0, Math.PI * 2);
          ctx.fill();
        } else if (kind === 'visit' || kind === 'game' || kind === 'buy') {
          const angle = seed * 2.1 + elapsed * (kind === 'visit' ? 1.5 : 2.8);
          const radius = 150 + k * 110 + (i % 3) * 18;
          const px = 384 + Math.cos(angle) * radius;
          const py = 360 + Math.sin(angle) * radius * 0.62;
          ctx.globalAlpha = Math.max(0, 1 - k * 1.15);
          ctx.fillStyle = kind === 'game' || kind === 'buy' ? ['#ffd36e', '#4fe08c', '#9bdcff', '#fff8e8'][i % 4] : ['#ffd36e', '#ff5f6d', '#4fe08c', '#fff8e8'][i % 4];
          if (i % 2 === 0) {
            drawStar(ctx, px, py, 9 + (i % 3) * 3, 4, 0.38);
            ctx.fill();
          } else {
            ctx.beginPath();
            ctx.arc(px, py, 5 + (i % 3) * 2, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          // play / wake: искры вокруг
          const angle = (i / count) * Math.PI * 2 + 0.3;
          const radius = 90 + k * (130 + (i % 3) * 36);
          ctx.globalAlpha = Math.max(0, 1 - k * 1.2);
          ctx.fillStyle = i % 3 === 0 ? '#ffd36e' : i % 3 === 1 ? '#ffffff' : '#ff5f6d';
          drawStar(ctx, 384 + Math.cos(angle) * radius, 330 + Math.sin(angle) * radius * 0.72, 10 + (i % 3) * 3, 4, 0.36);
          ctx.fill();
        }
      }
    } else if (kind === 'pet' || kind === 'love') {
      for (let i = 0; i < 9; i++) {
        const px = 384 + Math.sin(i * 2.4 + action.start * 0.002) * (90 + i * 14);
        const py = 440 - k * (150 + (i % 4) * 45) - i * 12;
        const size = 18 + (i % 3) * 9;
        ctx.globalAlpha = Math.max(0, 1 - k * 1.1) * (0.65 + (i % 3) * 0.15);
        ctx.fillStyle = i % 3 === 0 ? '#ff5f6d' : i % 3 === 1 ? '#ff8fa3' : '#ffd36e';
        drawHeart(ctx, px, py, size);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private drawZzz(ctx: CanvasRenderingContext2D, t: number, x: number, y: number, reducedMotion: boolean): void {
    ctx.save();
    ctx.font = '800 34px Unbounded Variable, Unbounded, Manrope, sans-serif';
    ctx.fillStyle = '#ffd36e';
    ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const phase = reducedMotion ? i * 0.3 : (t * 0.32 + i * 0.3) % 1;
      const px = x + phase * 54 + i * 4;
      const py = y - phase * 88 - i * 6;
      ctx.globalAlpha = Math.max(0, 0.95 - phase * 0.85);
      ctx.font = `800 ${22 + i * 9}px Unbounded Variable, Unbounded, Manrope, sans-serif`;
      ctx.fillText('Z', px, py);
    }
    ctx.restore();
  }

  private drawLevelOverlay(ctx: CanvasRenderingContext2D, elapsed: number, reducedMotion: boolean): void {
    const p = Math.min(1, elapsed / 2.1);
    ctx.save();

    // Затемнение
    ctx.fillStyle = `rgba(8,6,30,${Math.max(0, 0.36 * (1 - p * 0.7))})`;
    ctx.fillRect(0, 0, SCREEN_W, SCREEN_H);

    // Конфетти
    if (!reducedMotion) {
      for (const piece of this.confetti) {
        const local = elapsed - piece.delay;
        if (local <= 0) continue;
        const x = piece.x + piece.vx * local;
        const y = piece.y + piece.vy * local + 300 * local * local;
        if (y > SCREEN_H + 20) continue;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(piece.rot + piece.vr * local);
        ctx.globalAlpha = Math.max(0, Math.min(1, 2.05 - elapsed) * 1.4);
        ctx.fillStyle = piece.color;
        ctx.fillRect(-piece.w / 2, -piece.h / 2, piece.w, piece.h);
        ctx.restore();
      }
    }

    // Плашка LEVEL UP
    const pop = reducedMotion ? 1 : Math.min(1, Math.max(0, elapsed / 0.28));
    const easeOut = 1 - Math.pow(1 - pop, 3);
    const fade = Math.max(0, Math.min(1, (2.1 - elapsed) / 0.3));
    ctx.globalAlpha = fade;
    ctx.translate(SCREEN_W / 2, 286);
    ctx.scale(0.75 + 0.25 * easeOut, 0.75 + 0.25 * easeOut);
    ctx.rotate(-0.045);

    ctx.font = '900 58px Unbounded Variable, Unbounded, Manrope, sans-serif';
    const text = 'LEVEL UP!';
    const textWidth = ctx.measureText(text).width;
    roundRect(ctx, -textWidth / 2 - 34, -52, textWidth + 68, 92, 26);
    ctx.fillStyle = 'rgba(4,16,12,0.55)';
    ctx.fillRect(-textWidth / 2 - 28, -44, textWidth + 64, 92);
    roundRect(ctx, -textWidth / 2 - 34, -52, textWidth + 68, 92, 26);
    ctx.fillStyle = '#ffd36e';
    ctx.fill();
    ctx.strokeStyle = '#10231c';
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.fillStyle = '#10231c';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, 0);
    ctx.restore();
  }

  private drawBottomStats(ctx: CanvasRenderingContext2D, state: GameState): void {
    const x = 24;
    const y = 588;
    const w = SCREEN_W - 48;
    const h = 58;

    ctx.save();
    roundRect(ctx, x, y, w, h, 20);
    ctx.fillStyle = 'rgba(5,20,15,0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,236,200,0.14)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const colW = (w - 28) / 4;
    for (let i = 0; i < STAT_KEYS.length; i++) {
      const key = STAT_KEYS[i];
      const meta = STAT_META[key];
      const value = Math.round(state.stats[key]);
      const colX = x + 18 + i * colW;

      ctx.font = '700 11px Manrope Variable, Manrope, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,246,230,0.72)';
      ctx.fillText(meta.short.toUpperCase(), colX, y + 18);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#fff8e8';
      ctx.font = '800 12px Manrope Variable, Manrope, sans-serif';
      ctx.fillText(String(value), colX + colW - 22, y + 18);

      roundRect(ctx, colX, y + 31, colW - 22, 9, 4.5);
      ctx.fillStyle = 'rgba(255,255,255,0.13)';
      ctx.fill();

      const fillW = Math.max(6, ((colW - 22) * Math.max(0, Math.min(100, value))) / 100);
      roundRect(ctx, colX, y + 31, fillW, 9, 4.5);
      ctx.fillStyle = meta.color;
      ctx.fill();
    }
    ctx.restore();
  }
}
