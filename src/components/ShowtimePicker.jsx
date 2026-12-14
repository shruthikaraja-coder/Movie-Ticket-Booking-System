import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { MapPin, Sun, Sunrise, Sunset, Moon, Search, Armchair, Info } from 'lucide-react';
import { api } from '../lib/api';
import { useAsync } from '../hooks/useAsync';
import { cx, EmptyState, ErrorState } from './UI';
import { nextDays, dayLabel, parseISODate, formatTime, daypart, isPast, formatINR, toISODate } from '../lib/format';

const PARTS = [
  { key: 'Morning', icon: Sunrise, hint: 'Before 12 PM' },
  { key: 'Afternoon', icon: Sun, hint: '12 – 4 PM' },
  { key: 'Evening', icon: Sunset, hint: '4 – 8 PM' },
  { key: 'Night', icon: Moon, hint: 'After 8 PM' },
];

export default function ShowtimePicker({ movieId }) {
  const nav = useNavigate();
  const days = useMemo(() => nextDays(7), []);
  const { data: shows, loading, error, reload } = useAsync(() => api.shows.list({ movieId, from: toISODate() }), [movieId]);
  const datesWithShows = useMemo(() => new Set((shows || []).filter((s) => s.status === 'active').map((s) => s.show_date)), [shows]);
  const [date, setDate] = useState(null);
  const [parts, setParts] = useState([]);
  const [q, setQ] = useState('');
  const activeDate = date || days.find((d) => datesWithShows.has(d)) || days[0];

  const cinemas = useMemo(() => {
    const list = (shows || []).filter(
      (s) => s.show_date === activeDate && s.status === 'active' && (!parts.length || parts.includes(daypart(s.show_time))) && (!q || `${s.cinema?.name} ${s.cinema?.location}`.toLowerCase().includes(q.toLowerCase())),
    );
    const map = new Map();
    for (const s of list) {
      if (!s.cinema) continue;
      if (!map.has(s.cinema.id)) map.set(s.cinema.id, { cinema: s.cinema, shows: [] });
      map.get(s.cinema.id).shows.push(s);
    }
    return [...map.values()].map((c) => ({ ...c, shows: c.shows.sort((a, b) => a.show_time.localeCompare(b.show_time)) })).sort((a, b) => a.cinema.name.localeCompare(b.cinema.name));
  }, [shows, activeDate, parts, q]);

  if (error) return <ErrorState error={error} onRetry={reload} />;

  return (
    <div>
      {/* Dates */}
      <div className="hide-scrollbar -mx-1 flex gap-2.5 overflow-x-auto px-1 pb-2">
        {days.map((d) => {
          const dt = parseISODate(d);
          const has = datesWithShows.has(d);
          const active = d === activeDate;
          return (
            <button
              key={d}
              disabled={!has || loading}
              onClick={() => setDate(d)}
              className={cx(
                'relative flex w-[72px] shrink-0 flex-col items-center rounded-2xl border px-2 py-3 transition',
                active ? 'border-brand-500 text-white' : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/25 hover:text-white',
                !has && !loading && 'cursor-not-allowed opacity-30',
              )}
            >
              {active && <motion.span layoutId="date-pill" className="absolute inset-0 rounded-2xl bg-gradient-to-b from-brand-500/30 to-brand-700/20 shadow-glow" />}
              <span className="relative text-[10px] font-bold uppercase tracking-widest">{dayLabel(d) === 'Today' || dayLabel(d) === 'Tomorrow' ? dayLabel(d).slice(0, 3) : dayLabel(d)}</span>
              <span className="relative font-display text-2xl font-bold">{dt.getDate()}</span>
              <span className="relative text-[10px] font-semibold uppercase">{dt.toLocaleDateString('en-IN', { month: 'short' })}</span>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="mt-5 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {PARTS.map((p) => {
            const on = parts.includes(p.key);
            return (
              <button key={p.key} onClick={() => setParts((x) => (on ? x.filter((k) => k !== p.key) : [...x, p.key]))} className={cx('chip transition', on && 'chip-active')} title={p.hint}>
                <p.icon className="h-3.5 w-3.5" /> {p.key}
              </button>
            );
          })}
        </div>
        <div className="relative lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search cinema or area" className="input py-2 pl-9" />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-4 text-[11px] text-zinc-500">
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-400" /> Available</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-400" /> Fast filling</span>
        <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-red-500" /> Almost full</span>
      </div>

      {/* Cinemas */}
      <div className="mt-5 space-y-3">
        {loading ? (
          Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-32 w-full" />)
        ) : cinemas.length === 0 ? (
          <EmptyState icon={Armchair} title="No shows match" text="Try another date, time of day or clear the cinema search." />
        ) : (
          <AnimatePresence mode="popLayout">
            {cinemas.map(({ cinema, shows: list }, ci) => (
              <motion.div
                layout
                key={cinema.id + activeDate}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ delay: ci * 0.05 }}
                className="card flex flex-col gap-4 p-5 md:flex-row md:items-start"
              >
                <div className="md:w-64 md:shrink-0">
                  <p className="font-display text-lg font-bold text-white">{cinema.name}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-500"><MapPin className="h-3.5 w-3.5" /> {cinema.location}, {cinema.city}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {(cinema.amenities || []).slice(0, 3).map((a) => (
                      <span key={a} className="rounded bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-zinc-400">{a}</span>
                    ))}
                  </div>
                </div>
                <div className="flex flex-1 flex-wrap gap-2.5">
                  {list.map((s) => {
                    const past = isPast(s.show_date, s.show_time);
                    const ratio = s.total_seats ? s.available_seats / s.total_seats : 0;
                    const soldOut = s.available_seats === 0;
                    const tone = ratio > 0.5 ? 'emerald' : ratio > 0.2 ? 'amber' : 'red';
                    return (
                      <button
                        key={s.id}
                        disabled={past || soldOut}
                        onClick={() => nav(`/show/${s.id}/seats`)}
                        className={cx(
                          'group relative min-w-[118px] rounded-xl border px-3.5 py-2.5 text-left transition',
                          past || soldOut ? 'cursor-not-allowed border-white/5 bg-white/[0.02] opacity-40' : 'border-white/10 bg-white/[0.03] hover:-translate-y-0.5 hover:border-brand-500/60 hover:bg-brand-500/10',
                        )}
                      >
                        <span className={cx('block text-sm font-bold', tone === 'emerald' ? 'text-emerald-300' : tone === 'amber' ? 'text-amber-300' : 'text-red-400')}>
                          {formatTime(s.show_time)}
                        </span>
                        <span className="mt-0.5 block text-[10px] font-semibold uppercase tracking-wider text-zinc-500">{s.screen?.type}</span>
                        <span className="mt-1 block text-[10px] text-zinc-500">{past ? 'Started' : soldOut ? 'Sold out' : `${s.available_seats} seats left`}</span>
                        {!past && !soldOut && (
                          <span className="pointer-events-none absolute -top-2 left-1/2 z-10 hidden w-44 -translate-x-1/2 -translate-y-full rounded-xl border border-white/10 bg-ink-800 p-3 text-xs shadow-card group-hover:block">
                            <span className="mb-1.5 flex items-center gap-1 font-semibold text-white"><Info className="h-3 w-3" /> {s.screen?.name}</span>
                            <span className="flex justify-between text-zinc-400"><span>Silver</span><span>{formatINR(s.price_silver)}</span></span>
                            <span className="flex justify-between text-zinc-400"><span>Gold</span><span>{formatINR(s.price_gold)}</span></span>
                            <span className="flex justify-between text-zinc-400"><span>Premium</span><span>{formatINR(s.price_premium)}</span></span>
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
