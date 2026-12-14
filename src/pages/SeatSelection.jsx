import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, MapPin, CalendarDays, Clock, RefreshCw, Armchair, X, ChevronRight, Users } from 'lucide-react';
import { toast } from 'sonner';
import Page from '../components/Page';
import SeatMap, { SeatLegend } from '../components/SeatMap';
import Steps from '../components/Steps';
import { ErrorState, FullLoader, cx } from '../components/UI';
import { api } from '../lib/api';
import { useAsync } from '../hooks/useAsync';
import { useAuth } from '../context/AuthContext';
import { checkout } from '../lib/storage';
import { computeTotals, formatDate, formatINR, formatTime, isPast, MAX_SEATS_PER_BOOKING, CATEGORY_META, CONVENIENCE_FEE_PER_TICKET } from '../lib/format';

export default function SeatSelection() {
  const { showId } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const { data: show, loading, error, reload } = useAsync(() => api.shows.get(showId), [showId]);
  const { data: siblings } = useAsync(async () => (show ? api.shows.list({ movieId: show.movie_id, date: show.show_date }) : []), [show?.id]);
  const [booked, setBooked] = useState(new Set());
  const [selected, setSelected] = useState(() => {
    const ck = checkout.get();
    return ck?.showId === showId ? new Map(ck.seats.map((s) => [s.label, s])) : new Map();
  });
  const [syncing, setSyncing] = useState(false);

  const refreshBooked = useCallback(
    async (silent) => {
      setSyncing(true);
      try {
        const list = new Set(await api.shows.bookedSeats(showId));
        setBooked(list);
        setSelected((sel) => {
          const lost = [...sel.keys()].filter((l) => list.has(l));
          if (!lost.length) return sel;
          if (!silent) toast.warning(`Seat${lost.length > 1 ? 's' : ''} ${lost.join(', ')} just got booked`, { description: 'We removed them from your selection.' });
          const next = new Map(sel);
          lost.forEach((l) => next.delete(l));
          return next;
        });
      } catch (e) {
        toast.error(e.message);
      } finally {
        setSyncing(false);
      }
    },
    [showId],
  );

  // live seat availability
  useEffect(() => {
    refreshBooked(true);
    const t = setInterval(() => refreshBooked(false), 15000);
    const onFocus = () => refreshBooked(false);
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(t);
      window.removeEventListener('focus', onFocus);
    };
  }, [refreshBooked]);

  const seats = useMemo(() => [...selected.values()].sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true })), [selected]);
  const totals = show ? computeTotals(show, seats) : null;
  const selectedSet = useMemo(() => new Set(selected.keys()), [selected]);

  const toggle = useCallback((seat) => {
    setSelected((sel) => {
      const next = new Map(sel);
      if (next.has(seat.label)) next.delete(seat.label);
      else {
        if (next.size >= MAX_SEATS_PER_BOOKING) {
          toast.error(`You can select up to ${MAX_SEATS_PER_BOOKING} seats per booking`);
          return sel;
        }
        next.set(seat.label, seat);
      }
      return next;
    });
  }, []);

  if (loading) return <div className="pt-28"><FullLoader label="Loading seat map" /></div>;
  if (error) return <div className="container-x pt-32"><ErrorState error={error} onRetry={reload} /></div>;

  const { movie, cinema, screen } = show;
  const closed = show.status !== 'active' || isPast(show.show_date, show.show_time);
  const sameCinema = (siblings || []).filter((s) => s.cinema?.id === cinema?.id && s.status === 'active');

  const proceed = () => {
    if (!seats.length) return toast.error('Select at least one seat');
    checkout.set({ showId, seats: seats.map(({ label, category }) => ({ label, category })), startedAt: Date.now() });
    if (!user) {
      toast.info('Sign in to complete your booking', { description: 'Your seats are saved — you’ll be right back.' });
      return nav('/login', { state: { from: '/checkout' } });
    }
    nav('/checkout');
  };

  const byCat = Object.entries(seats.reduce((acc, s) => ((acc[s.category] = (acc[s.category] || 0) + 1), acc), {}));

  return (
    <Page className="pb-40 pt-20">
      {/* Header */}
      <div className="sticky top-16 z-30 border-b border-white/5 bg-ink-900/85 backdrop-blur-2xl lg:top-[72px]">
        <div className="container-x flex items-center gap-4 py-4">
          <button onClick={() => nav(`/movie/${movie.id}/book`)} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 hover:bg-white/10" aria-label="Back">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-bold text-white sm:text-xl">{movie.title} <span className="text-sm font-normal text-zinc-500">· {movie.certificate} · {movie.language}</span></p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-zinc-400">
              <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{cinema?.name}, {cinema?.location}</span>
              <span className="flex items-center gap-1"><CalendarDays className="h-3 w-3" />{formatDate(show.show_date, { weekday: 'short', day: 'numeric', month: 'short' })}</span>
              <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{formatTime(show.show_time)}</span>
              <span>{screen?.name}</span>
            </p>
          </div>
          <div className="ml-auto hidden xl:block"><Steps current={1} /></div>
        </div>
        {sameCinema.length > 1 && (
          <div className="container-x hide-scrollbar flex gap-2 overflow-x-auto pb-3">
            {sameCinema.map((s) => {
              const past = isPast(s.show_date, s.show_time);
              return (
                <Link
                  key={s.id}
                  to={past ? '#' : `/show/${s.id}/seats`}
                  onClick={(e) => past && e.preventDefault()}
                  className={cx('shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold transition', s.id === show.id ? 'border-brand-500 bg-brand-500/15 text-white' : past ? 'cursor-not-allowed border-white/5 text-zinc-600' : 'border-white/10 text-zinc-300 hover:border-white/30')}
                >
                  {formatTime(s.show_time)} <span className="font-normal text-zinc-500">· {s.screen?.type}</span>
                </Link>
              );
            })}
          </div>
        )}
      </div>

      <div className="container-x mt-8">
        {closed ? (
          <div className="card mx-auto max-w-lg p-8 text-center">
            <Clock className="mx-auto h-10 w-10 text-brand-400" />
            <h2 className="mt-4 text-xl font-bold">Bookings closed for this show</h2>
            <p className="mt-2 text-sm text-zinc-400">This show has started or was cancelled. Pick another showtime.</p>
            <Link to={`/movie/${movie.id}/book`} className="btn-primary mt-6">See showtimes</Link>
          </div>
        ) : (
          <div className="card relative overflow-hidden px-2 py-8 sm:px-8">
            <div className="pointer-events-none absolute left-1/2 top-0 h-40 w-2/3 -translate-x-1/2 rounded-full bg-brand-500/10 blur-3xl" />
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 px-2">
              <p className="flex items-center gap-2 text-sm text-zinc-400"><Users className="h-4 w-4" /> {show.available_seats} of {show.total_seats} seats available</p>
              <button onClick={() => refreshBooked(false)} className="btn-ghost btn-sm" disabled={syncing}>
                <RefreshCw className={cx('h-3.5 w-3.5', syncing && 'animate-spin')} /> Live availability
              </button>
            </div>
            <SeatMap layout={screen?.layout} booked={booked} selected={selectedSet} onToggle={toggle} show={show} />
            <div className="mt-6 border-t border-white/5 pt-6"><SeatLegend /></div>
          </div>
        )}
      </div>

      {/* Bottom summary bar */}
      <AnimatePresence>
        {!closed && (
          <motion.div initial={{ y: 120 }} animate={{ y: 0 }} exit={{ y: 120 }} transition={{ type: 'spring', damping: 26 }} className="fixed inset-x-0 bottom-0 z-40 border-t border-white/10 bg-ink-900/90 backdrop-blur-2xl">
            <div className="container-x flex flex-col gap-3 py-4 md:flex-row md:items-center">
              <div className="min-w-0 flex-1">
                {seats.length ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <AnimatePresence>
                      {seats.map((s) => (
                        <motion.button
                          layout
                          key={s.label}
                          initial={{ scale: 0.5, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          exit={{ scale: 0.5, opacity: 0 }}
                          onClick={() => toggle(s)}
                          className="group flex items-center gap-1 rounded-lg bg-brand-500/15 px-2 py-1 text-xs font-bold text-brand-200 ring-1 ring-brand-500/40 hover:bg-brand-500/30"
                          title="Remove seat"
                        >
                          {s.label} <X className="h-3 w-3 opacity-50 group-hover:opacity-100" />
                        </motion.button>
                      ))}
                    </AnimatePresence>
                    <span className="ml-1 text-xs text-zinc-500">{byCat.map(([c, n]) => `${n} ${CATEGORY_META[c].label}`).join(' · ')}</span>
                  </div>
                ) : (
                  <p className="flex items-center gap-2 text-sm text-zinc-400"><Armchair className="h-4 w-4 text-brand-400" /> Tap on seats to select them (max {MAX_SEATS_PER_BOOKING})</p>
                )}
              </div>
              <div className="flex items-center justify-between gap-5 md:justify-end">
                <div className="text-right">
                  <p className="font-display text-2xl font-extrabold text-white">{formatINR(totals?.subtotal || 0)}</p>
                  <p className="text-[11px] text-zinc-500">{seats.length ? `+ ${formatINR(seats.length * CONVENIENCE_FEE_PER_TICKET)} convenience fee` : 'Ticket price'}</p>
                </div>
                <button onClick={proceed} disabled={!seats.length} className="btn-primary px-7 py-3.5 text-base">
                  Proceed <ChevronRight className="h-5 w-5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Page>
  );
}
