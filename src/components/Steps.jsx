import { Check } from 'lucide-react';
import { cx } from './UI';

const STEPS = ['Showtime', 'Seats', 'Payment', 'Ticket'];
export default function Steps({ current = 0 }) {
  return (
    <ol className="flex items-center gap-2">
      {STEPS.map((s, i) => (
        <li key={s} className="flex items-center gap-2">
          <span className={cx('grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold transition', i < current ? 'bg-emerald-500 text-white' : i === current ? 'bg-brand-500 text-white shadow-glow' : 'bg-white/10 text-zinc-500')}>
            {i < current ? <Check className="h-3.5 w-3.5" /> : i + 1}
          </span>
          <span className={cx('text-xs font-semibold', i === current ? 'text-white' : 'text-zinc-500')}>{s}</span>
          {i < STEPS.length - 1 && <span className="h-px w-6 bg-white/10" />}
        </li>
      ))}
    </ol>
  );
}
