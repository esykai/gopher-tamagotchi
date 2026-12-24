import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Check, Info, X } from 'lucide-react';
import {
  SHOP_ITEMS,
  STAT_KEYS,
  STAT_META,
  formatEffectValue,
  isItemUseful,
  type GameState,
  type ShopItem,
  type ShopItemId,
  type TransitionResult,
} from '../game/game';
import { SHOP_ICONS } from './shopIcons';
import { useModalChrome } from './useModalChrome';

interface ShopModalProps {
  state: GameState;
  onClose: () => void;
  onBuy: (id: ShopItemId) => TransitionResult;
}

interface ShopFeedback {
  id: number;
  text: string;
  detail?: string;
  ok: boolean;
}

function EffectsList({ item }: { item: ShopItem }) {
  if (item.mystery) {
    return (
      <div className="shop-effects" aria-label="Эффекты: случайная характеристика от 14 до 32, вайб плюс 4">
        <span className="effect-chip effect-random">случайная характеристика +14…+32</span>
        <span className="effect-chip" style={{ '--chip-color': STAT_META.vibe.color } as CSSProperties}>
          вайб +4
        </span>
      </div>
    );
  }
  return (
    <div className="shop-effects">
      {STAT_KEYS.filter((key) => typeof item.effects[key] === 'number' && item.effects[key] !== 0).map((key) => {
        const value = item.effects[key] as number;
        return (
          <span
            key={key}
            className={`effect-chip ${value < 0 ? 'effect-negative' : ''}`}
            style={{ '--chip-color': STAT_META[key].color } as CSSProperties}
          >
            {STAT_META[key].short} {formatEffectValue(value)}
          </span>
        );
      })}
    </div>
  );
}

export function ShopModal({ state, onClose, onBuy }: ShopModalProps) {
  const dialogRef = useModalChrome(onClose);
  const [feedback, setFeedback] = useState<ShopFeedback | null>(null);
  const feedbackTimer = useRef<number | null>(null);
  const feedbackCounter = useRef(0);

  useEffect(() => {
    return () => {
      if (feedbackTimer.current) window.clearTimeout(feedbackTimer.current);
    };
  }, []);

  const handleBuy = (id: ShopItemId) => {
    const result = onBuy(id);
    if (result.toast) {
      feedbackCounter.current += 1;
      setFeedback({ id: feedbackCounter.current, text: result.toast.text, detail: result.toast.detail, ok: result.ok });
      if (feedbackTimer.current) window.clearTimeout(feedbackTimer.current);
      // Успешную покупку держим чуть дольше, чтобы успеть прочитать эффект.
      feedbackTimer.current = window.setTimeout(() => setFeedback(null), result.ok ? 3300 : 2800);
    }
  };

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="modal shop-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="shop-title"
        ref={dialogRef}
        tabIndex={-1}
      >
        <header className="modal-head">
          <div className="modal-title-wrap">
            <span className="micro-label">барахолка, 6 позиций</span>
            <h2 id="shop-title">Барахолка Гофера</h2>
            <p>Еда, чистота и немного загадок. Гофер сам решит, что ему нужнее.</p>
          </div>
          <div className="modal-head-actions">
            <div className="coin-pill coin-pill-lg" aria-label={`Байтиков: ${state.coins}`}>
              <span className="byte-coin" aria-hidden="true">Б</span>
              <span>{state.coins}</span>
              <small>байтиков</small>
            </div>
            <button type="button" className="icon-btn modal-close" onClick={onClose} aria-label="Закрыть барахолку">
              <X size={20} strokeWidth={2.4} />
            </button>
          </div>
        </header>

        {feedback && (
          <div key={feedback.id} className={`shop-feedback ${feedback.ok ? 'is-ok' : 'is-warn'}`} role="status">
            <span className="shop-feedback-icon" aria-hidden="true">
              {feedback.ok ? <Check size={16} strokeWidth={2.8} /> : <Info size={16} strokeWidth={2.6} />}
            </span>
            <div>
              <strong>{feedback.text}</strong>
              {feedback.detail && <span>{feedback.detail}</span>}
            </div>
          </div>
        )}

        <div className="shop-grid">
          {SHOP_ITEMS.map((item) => {
            const Icon = SHOP_ICONS[item.icon];
            const affordable = state.coins >= item.price;
            const useful = isItemUseful(item, state);
            const disabled = !affordable || !useful;
            const bought = state.bought[item.id] ?? 0;
            const label = !affordable ? `Не хватает ${item.price - state.coins} б.` : !useful ? 'Пока не нужно' : `Купить за ${item.price}`;
            return (
              <article
                key={item.id}
                className={`shop-card ${disabled ? 'is-disabled' : ''}`}
                style={{ '--item-color': item.color } as CSSProperties}
              >
                <div className="shop-card-top">
                  <div className="shop-icon" aria-hidden="true">
                    <Icon size={28} strokeWidth={2.2} />
                  </div>
                  <div className="shop-price">
                    <span className="byte-coin byte-coin-sm" aria-hidden="true">Б</span>
                    <span>{item.price}</span>
                  </div>
                </div>
                <div className="shop-card-body">
                  <h3>{item.name}</h3>
                  <p>{item.description}</p>
                  <EffectsList item={item} />
                </div>
                <div className="shop-card-foot">
                  <button
                    type="button"
                    className="shop-buy-btn"
                    disabled={disabled}
                    onClick={() => handleBuy(item.id)}
                    aria-label={`${item.name}: ${label}`}
                  >
                    {label}
                  </button>
                  {bought > 0 && <span className="bought-count">куплено: {bought}</span>}
                </div>
              </article>
            );
          })}
        </div>

        <footer className="modal-foot-note">
          <span className="byte-coin byte-coin-sm" aria-hidden="true">Б</span>
          Байтики капают за игру «Хватай байты», а иногда находятся в карманах Гофера. Цены условные, как и дедлайны.
        </footer>
      </div>
    </div>
  );
}
