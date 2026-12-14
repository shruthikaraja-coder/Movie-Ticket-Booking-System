import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { IndianRupee, Ticket, Users, Film, Armchair, TrendingUp, ArrowRight } from 'lucide-react';
import { AdminHeader } from './AdminLayout';
import { ErrorState, StatusBadge } from '../../components/UI';
import { api } from '../../lib/api';
import { useAsync } from '../../hooks/useAsync';
import { addDays, formatINR, toISODate, formatDate, formatDateTime } from '../../lib/format';

export default function Dashboard() {
  const { data, loading, error, reload } = useAsync(async () => {
    const [bookings, movies, customers, shows] = await Promise.all([api.bookings.all(), api.movies.list(), api.admin.customers(), api.shows.list({ date: toISODate() })]);
    return { bookings, movies, customers, shows };
  }, []);

  const stats = useMemo(() => {
    if (!data) return null;
    const ok = data.bookings.filter((b) => b.status !== 'cancelled');
    const revenue = ok.reduce((s, b) => s + b.total, 0);
    const tickets = ok.reduce((s, b) => s + b.quantity, 0);
    const total = data.shows.reduce((s, x) => s + x.total_seats, 0);
    const avail = data.shows.reduce((s, x) => s + x.available_seats, 0);
    const days = Array.from({ length: 7 }, (_, i) => toISODate(addDays(new Date(), i - 6)));
    const byDay = days.map((d) => ({ d, v: ok.filter((b) => toISODate(new Date(b.created_at)) === d).reduce((s, b) => s + b.total, 0) }));
    const movieRev = {};
    ok.forEach((b) => b.movie && (movieRev[b.movie.title] = (movieRev[b.movie.title] || 0) + b.total));
    const top = Object.entries(movieRev).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const methods = {};
    ok.forEach((b) => (methods[b.payment_method] = (methods[b.payment_method] || 0) + 1));
    return {
      revenue, tickets, bookings: data.bookings.length, cancelled: data.bookings.length - ok.length,
      customers: data.customers.filter((c) => c.role === 'customer').length,
      nowShowing: data.movies.filter((m) => m.status === 'now_showing').length,
      occupancy: total ? Math.round(((total - avail) / total) * 100) : 0, showsToday: data.shows.length,
      byDay, top, methods: Object.entries(methods).sort((a, b) => b[1] - a[1]), recent: data.bookings.slice(0, 6),
    };
  }, [data]);

  if (error) return <ErrorState error={error} onRetry={reload} />;

  const cards = stats && [
    { l: 'Total revenue', v: formatINR(stats.revenue), i: IndianRupee, s: `${stats.cancelled} cancelled bookings refunded` },
    { l: 'Bookings', v: stats.bookings, i: Ticket, s: `${stats.tickets} tickets sold` },
    { l: 'Customers', v: stats.customers, i: Users, s: 'Registered accounts' },
    { l: 'Now showing', v: stats.nowShowing, i: Film, s: `${data.movies.length} movies in catalogue` },
    { l: 'Occupancy today', v: `${stats.occupancy}%`, i: Armchair, s: `${stats.showsToday} shows today` },
  ];

  return (
    <div>
      <AdminHeader title="Dashboard" text={`Overview for ${formatDate(toISODate(), { weekday: 'long', day: 'numeric', month: 'long' })}`} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {loading
          ? Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton h-32" />)
          : cards.map((c, i) => (
              <motion.div key={c.l} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="card relative overflow-hidden p-5">
                <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-brand-500/10 blur-2xl" />
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold uppercase tracking-wider text-zinc-500">{c.l}</p>
                  <c.i className="h-4 w-4 text-brand-300" />
                </div>
                <p className="mt-3 font-display text-3xl font-extrabold text-white">{c.v}</p>
                <p className="mt-1 text-xs text-zinc-500">{c.s}</p>
              </motion.div>
            ))}
      </div>

      {stats && (
        <>
          <div className="mt-6 grid gap-6 xl:grid-cols-[2fr_1fr]">
            <div className="card p-6">
              <div className="mb-6 flex items-center justify-between">
                <div>
                  <p className="font-bold text-white">Revenue · last 7 days</p>
                  <p className="text-xs text-zinc-500">Confirmed bookings by booking date</p>
                </div>
                <TrendingUp className="h-5 w-5 text-brand-300" />
              </div>
              <RevenueChart data={stats.byDay} />
            </div>
            <div className="card p-6">
              <p className="font-bold text-white">Payment methods</p>
              <p className="mb-5 text-xs text-zinc-500">Share of confirmed bookings</p>
              <HBars rows={stats.methods.map(([k, v]) => [String(k).replace('_', ' '), v])} format={(v) => `${v}`} empty="No payments yet" />
            </div>
          </div>
          <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_2fr]">
            <div className="card p-6">
              <p className="font-bold text-white">Top movies by revenue</p>
              <p className="mb-5 text-xs text-zinc-500">All time</p>
              <HBars rows={stats.top} format={formatINR} empty="No bookings yet" />
            </div>
            <div className="card overflow-hidden">
              <div className="flex items-center justify-between p-6 pb-3">
                <p className="font-bold text-white">Recent bookings</p>
                <Link to="/admin/bookings" className="flex items-center gap-1 text-xs font-semibold text-brand-300">View all <ArrowRight className="h-3 w-3" /></Link>
              </div>
              <div className="overflow-x-auto">
                <table className="table-x">
                  <thead><tr><th>Booking</th><th>Customer</th><th>Movie</th><th>Amount</th><th>Status</th></tr></thead>
                  <tbody>
                    {stats.recent.length === 0 && <tr><td colSpan={5} className="py-10 text-center text-zinc-500">No bookings yet</td></tr>}
                    {stats.recent.map((b) => (
                      <tr key={b.id}>
                        <td><p className="font-mono text-xs text-white">{b.booking_code}</p><p className="text-[11px] text-zinc-500">{formatDateTime(b.created_at)}</p></td>
                        <td>{b.user?.name || '—'}</td>
                        <td className="max-w-[160px] truncate">{b.movie?.title}</td>
                        <td className="font-semibold text-white">{formatINR(b.total)}</td>
                        <td><StatusBadge status={b.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function RevenueChart({ data }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...data.map((d) => d.v));
  const peak = data.reduce((a, b) => (b.v > a.v ? b : a), data[0]);
  return (
    <div className="relative">
      <div className="flex h-56 items-end gap-2 border-b border-white/10 sm:gap-4">
        {data.map((d, i) => (
          <div key={d.d} className="relative flex h-full flex-1 cursor-default items-end justify-center" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
            {(hover === i || (hover === null && d === peak && d.v > 0)) && (
              <div className="absolute z-10 -translate-y-2 whitespace-nowrap rounded-lg border border-white/10 bg-ink-800 px-2.5 py-1.5 text-center text-xs shadow-card" style={{ bottom: `${(d.v / max) * 100}%` }}>
                <p className="font-bold text-white">{formatINR(d.v)}</p>
                <p className="text-[10px] text-zinc-500">{formatDate(d.d, { day: 'numeric', month: 'short' })}</p>
              </div>
            )}
            <motion.div
              initial={{ height: 0 }}
              animate={{ height: `${Math.max(d.v ? 2 : 0, (d.v / max) * 100)}%` }}
              transition={{ duration: 0.8, delay: i * 0.05, ease: [0.22, 1, 0.36, 1] }}
              className={`w-full max-w-[48px] rounded-t ${hover === i ? 'bg-brand-400' : 'bg-brand-500/80'}`}
            />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 sm:gap-4">
        {data.map((d) => <span key={d.d} className="flex-1 text-center text-[11px] text-zinc-500">{formatDate(d.d, { weekday: 'short' })}</span>)}
      </div>
    </div>
  );
}

function HBars({ rows, format, empty }) {
  if (!rows.length) return <p className="py-8 text-center text-sm text-zinc-500">{empty}</p>;
  const max = Math.max(...rows.map((r) => r[1]));
  return (
    <div className="space-y-4">
      {rows.map(([k, v], i) => (
        <div key={k} title={`${k}: ${format(v)}`}>
          <div className="mb-1.5 flex justify-between gap-3 text-sm">
            <span className="truncate capitalize text-zinc-300">{k}</span>
            <span className="shrink-0 font-semibold text-white">{format(v)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/5">
            <motion.div initial={{ width: 0 }} animate={{ width: `${(v / max) * 100}%` }} transition={{ duration: 0.8, delay: i * 0.06 }} className="h-full rounded-full bg-brand-500" />
          </div>
        </div>
      ))}
    </div>
  );
}
