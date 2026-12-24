import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Angry, ArrowUpRight, Frown, Laugh, Moon, type LucideIcon } from 'lucide-react';
import { MASCOTS, type MascotId } from '../game/mascots';
import { EMOTION_KEYS, EMOTION_LABELS, spriteFor, type Emotion } from '../game/sprites';
import { getVisitCooldown, type GameState } from '../game/game';

const EMOTION_ICONS: Record<Emotion, LucideIcon> = {
  joy: Laugh,
  sad: Frown,
  angry: Angry,
  sleepy: Moon,
};

interface MascotsSectionProps {
  state: GameState;
  now: number;
  onVisit: (id: MascotId) => void;
}

export function MascotsSection({ state, now, onVisit }: MascotsSectionProps) {
  const sectionRef = useRef<HTMLElement>(null);
  const [emotions, setEmotions] = useState<Partial<Record<MascotId, Emotion>>>({});

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const items = Array.from(section.querySelectorAll<HTMLElement>('[data-reveal]'));
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !('IntersectionObserver' in window)) {
      items.forEach((item) => item.classList.add('in-view'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('in-view');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
    );
    items.forEach((item) => observer.observe(item));

    // Страховка: если наблюдатель почему-то не сработал (или страницу снимают целиком без прокрутки),
    // через полторы секунды показываем всё содержимое.
    const fallback = window.setTimeout(() => {
      items.forEach((item) => item.classList.add('in-view'));
      observer.disconnect();
    }, 1600);

    return () => {
      window.clearTimeout(fallback);
      observer.disconnect();
    };
  }, []);

  const visitorSeconds = state.visitor ? Math.max(1, Math.ceil((state.visitor.until - now) / 1000)) : 0;

  return (
    <section className="mascots-section" id="mascots" ref={sectionRef} aria-labelledby="mascots-title">
      <div className="mascots-inner">
        <header className="mascots-head" data-reveal>
          <div className="mascots-head-copy">
            <span className="micro-label micro-label-dark">соседи по офису</span>
            <h2 id="mascots-title">
              Гофер тут <span className="marker">не один.</span>
            </h2>
            <p>
              Позови любого в гости: он появится на экране тамагочи на 14 секунд и поднимет Гоферу вайб. У каждого
              соседа четыре настроения, переключай их прямо на карточке и выбирай, с кем встречать Новый год.
            </p>
          </div>
          <div className="mascots-head-note" data-reveal style={{ '--reveal-delay': '90ms' } as CSSProperties}>
            <span className="note-number">08</span>
            <div>
              <strong>соседей уже надели шапки</strong>
              <p>Каждый гость даёт +6 к вайбу и +7 к дерзости. Гости приходят на 14 секунд.</p>
            </div>
          </div>
        </header>

        <div className="mascots-grid">
          {MASCOTS.map((mascot, index) => {
            const isVisitor = state.visitor?.id === mascot.id;
            const busyWithOther = Boolean(state.visitor) && !isVisitor;
            const cooldown = getVisitCooldown(state, mascot.id, now);
            const sleeping = state.sleeping;
            const emotion = emotions[mascot.id] ?? 'joy';
            const emotionLabel = EMOTION_LABELS[emotion];
            const sprite = spriteFor(mascot.id, emotion) ?? mascot.img;
            let label = 'Позвать в гости';
            let disabled = false;
            let hint = '';

            if (isVisitor) {
              label = `В гостях, ${visitorSeconds} с`;
              disabled = true;
              hint = `${mascot.name} уже в тамагочи`;
            } else if (sleeping) {
              label = 'Гофер спит';
              disabled = true;
              hint = 'Разбуди Гофера, и гости смогут зайти';
            } else if (busyWithOther) {
              label = 'Гофер занят';
              disabled = true;
              hint = 'Дождись, пока текущий гость уйдёт';
            } else if (cooldown > 0) {
              label = `Заглянет через ${cooldown} с`;
              disabled = true;
              hint = 'Этот гость уже заходил недавно. Дадим Гоферу передохнуть.';
            }

            return (
              <article
                key={mascot.id}
                className={`mascot-card ${isVisitor ? 'is-visiting' : ''}`}
                style={
                  {
                    '--card-bg': mascot.bg,
                    '--card-accent': mascot.accent,
                    '--reveal-delay': `${(index % 4) * 65}ms`,
                  } as CSSProperties
                }
                data-reveal
              >
                <div className="mascot-art">
                  <span className="mascot-index" aria-hidden="true">
                    {mascot.index}
                  </span>
                  <span className="mascot-role">{mascot.role}</span>
                  <span className="mascot-art-blob" aria-hidden="true" />
                  <img
                    key={`${mascot.id}-${emotion}`}
                    className="mascot-sprite"
                    src={sprite}
                    alt={`Маскот ${mascot.name}, ${mascot.role}, настроение «${emotionLabel.toLowerCase()}»`}
                    loading="lazy"
                    draggable={false}
                  />
                  <div className="emotion-switch" role="group" aria-label={`Настроение: ${mascot.name}`}>
                    {EMOTION_KEYS.map((key) => {
                      const Icon = EMOTION_ICONS[key];
                      const active = emotion === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          className={`emotion-btn ${active ? 'is-active' : ''}`}
                          aria-pressed={active}
                          aria-label={`${mascot.name}: ${EMOTION_LABELS[key].toLowerCase()}`}
                          title={EMOTION_LABELS[key]}
                          onClick={() =>
                            setEmotions((current) => ({
                              ...current,
                              [mascot.id]: key,
                            }))
                          }
                        >
                          <Icon size={14} strokeWidth={2.5} aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="mascot-body">
                  <div className="mascot-name-row">
                    <h3>{mascot.name}</h3>
                    <span className={`mascot-state ${isVisitor ? 'state-visiting' : cooldown > 0 ? 'state-resting' : ''}`}>
                      {isVisitor ? 'в гостях' : cooldown > 0 ? 'отдыхает' : 'готов в гости'}
                    </span>
                  </div>
                  <span className="mascot-role-inline">{mascot.role}</span>
                  <p className="mascot-quip">{mascot.quip}</p>
                  <button
                    type="button"
                    className="mascot-invite-btn"
                    disabled={disabled}
                    title={hint || `Позвать ${mascot.name} в гости к Гоферу`}
                    onClick={() => onVisit(mascot.id)}
                    aria-label={`${label}: ${mascot.name}, ${mascot.role}`}
                  >
                    {isVisitor && <span className="visitor-pulse" aria-hidden="true" />}
                    <span>{label}</span>
                    {!isVisitor && !disabled && <ArrowUpRight size={18} strokeWidth={2.4} aria-hidden="true" />}
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        <div className="how-strip" id="how" data-reveal>
          <div className="how-head">
            <span className="micro-label micro-label-dark">правила зимнего ухода</span>
            <h3>Как подружиться с Гофером</h3>
          </div>
          <ol className="how-steps">
            <li>
              <span className="how-number">01</span>
              <div>
                <h4>Корми и прибирай</h4>
                <p>Сытость, энергия и чистота тают сами. Шаурма «go build» и мыло «gofmt» спасают положение.</p>
              </div>
            </li>
            <li>
              <span className="how-number">02</span>
              <div>
                <h4>Играй и качай дерзость</h4>
                <p>Каждое действие даёт опыт. К пятому уровню Гофер станет «Легендой AvitoTech».</p>
              </div>
            </li>
            <li>
              <span className="how-number">03</span>
              <div>
                <h4>Зови соседей и играй</h4>
                <p>Гости поднимают вайб, а «Хватай байты» приносит байтики на барахолку. Раунд длится 15 секунд.</p>
              </div>
            </li>
          </ol>
        </div>
      </div>
    </section>
  );
}
