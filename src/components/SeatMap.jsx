import { memo, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { cx } from './UI';
import { CATEGORY_META, formatINR } from '../lib/format';

const CAT_STYLE = {
  silver: 'border-slate-400/50 text-slate-300 hover:bg-slate-400/20 hover:border-slate-300',
  gold: 'border-gold-400/60 text-gold-300 hover:bg-gold-400/20 hover:border-gold-300',
  premium: 'border-brand-400/70 text-brand-300 hover:bg-brand-400/20 hover:border-brand-300',
};

const Seat = memo(function Seat({ label, number, category, state, onClick, price }) {
  const booked = state === 'booked';
  const selected = state === 'selected';
  return (
    <motion.button
      type="button"
      whileTap={!booked ? { scale: 0.85 } : undefined}
      onClick={booked ? undefined : onClick}
      disabled={booked}
      title={booked ? `${label} · Booked` : `${label} · ${CATEGORY_META[category].label} · ${formatINR(price)}`}
      aria-label={`Seat ${label} ${booked ? 'booked' : selected ? 'selected' : 'available'}`}
      aria-pressed={selected}
      className={cx(
        'relative grid h-7 w-7 shrink-0 place-items-center rounded-t-[9px] rounded-b-[4px] border text-[9px] font-bold transition-all duration-200 sm:h-8 sm:w-8 sm:text-[10px]',
        booked && 'cursor-not-allowed border-transparent bg-white/[0.07] text-transparent',
        selected && 'border-brand-300 bg-gradient-to-b from-brand-400 to-brand-600 text-white shadow-[0_0_14px_rgba(229,9,20,.75)] -translate-y-0.5',
        !booked && !selected && cx('bg-white/[0.02] hover:-translate-y-0.5', CAT_STYLE[category]),
      )}
    >
      {booked ? (
        <svg viewBox="0 0 10 10" className="h-2.5 w-2.5 text-zinc-600" aria-hidden>
          <path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      ) : (
        number
      )}
      <span className={cx('absolute -bottom-[3px] left-1 right-1 h-[2px] rounded-full', selected ? 'bg-brand-200' : booked ? 'bg-white/5' : 'bg-current opacity-40')} />
    </motion.button>
  );
});

export default function SeatMap({ layout, booked, selected, onToggle, show }) {
  const scroller = useRef();
  useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
  }, [layout]);
  if (!layout) return null;
  const disabled = new Set(layout.disabled || []);
  const aisles = new Set(layout.aisles || []);
  const cols = Array.from({ length: layout.cols }, (_, i) => i + 1);

  return (
    <div ref={scroller} className="hide-scrollbar overflow-x-auto pb-4">
      <div className="mx-auto w-max min-w-full px-2">
        {/* Screen */}
        <div className="relative mx-auto mb-12 mt-2 w-[88%] [perspective:400px]">
          <div className="h-3 w-full rounded-[50%] border-t-[3px] border-brand-300/90 shadow-[0_-12px_40px_6px_rgba(255,77,90,.45)] [transform:rotateX(-30deg)]" />
          <div className="pointer-events-none absolute inset-x-6 top-2 h-16 bg-gradient-to-b from-brand-400/20 to-transparent blur-xl" />
          <p className="mt-2 text-center text-[10px] font-bold uppercase tracking-[0.5em] text-zinc-500">Screen this way</p>
        </div>

        {layout.sections.map((sec, si) => (
          <div key={si} className="mb-6">
            <div className="mb-3 flex items-center gap-3">
              <span className="h-px flex-1 bg-gradient-to-r from-transparent to-white/10" />
              <span className="text-[11px] font-bold uppercase tracking-[0.25em]" style={{ color: CATEGORY_META[sec.category].swatch }}>
                {CATEGORY_META[sec.category].label} · {formatINR(show?.[`price_${sec.category}`])}
              </span>
              <span className="h-px flex-1 bg-gradient-to-l from-transparent to-white/10" />
            </div>
            <div className="space-y-2">
              {sec.rows.map((row) => (
                <div key={row} className="flex items-center justify-center gap-1.5 sm:gap-2">
                  <span className="w-5 text-center text-[11px] font-bold text-zinc-600">{row}</span>
                  {cols.map((n) => {
                    const label = `${row}${n}`;
                    const gap = aisles.has(n);
                    return (
                      <div key={label} className={cx('flex', gap && 'mr-4 sm:mr-6')}>
                        {disabled.has(label) ? (
                          <span className="h-7 w-7 sm:h-8 sm:w-8" />
                        ) : (
                          <Seat
                            label={label}
                            number={n}
                            category={sec.category}
                            price={show?.[`price_${sec.category}`]}
                            state={booked.has(label) ? 'booked' : selected.has(label) ? 'selected' : 'available'}
                            onClick={() => onToggle({ label, row, number: n, category: sec.category })}
                          />
                        )}
                      </div>
                    );
                  })}
                  <span className="w-5 text-center text-[11px] font-bold text-zinc-600">{row}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SeatLegend() {
  const items = [
    { label: 'Silver', cls: 'border-slate-400/60' },
    { label: 'Gold', cls: 'border-gold-400/70' },
    { label: 'Premium', cls: 'border-brand-400/80' },
    { label: 'Selected', cls: 'border-brand-300 bg-gradient-to-b from-brand-400 to-brand-600' },
    { label: 'Booked', cls: 'border-transparent bg-white/[0.08]' },
  ];
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
      {items.map((i) => (
        <span key={i.label} className="flex items-center gap-2 text-xs text-zinc-400">
          <span className={cx('h-4 w-4 rounded-t-[6px] rounded-b-[3px] border', i.cls)} /> {i.label}
        </span>
      ))}
    </div>
  );
}
