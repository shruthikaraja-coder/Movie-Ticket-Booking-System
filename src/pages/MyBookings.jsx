import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Ticket as TicketIcon, Download, Eye, XCircle, MapPin, CalendarDays, Clock, Wallet, Film } from 'lucide-react';
import { toast } from 'sonner';
import Page from '../components/Page';
import Ticket, { downloadTicketPdf } from '../components/Ticket';
import { ConfirmDialog, EmptyState, ErrorState, Modal, PageHeader, Spinner, StatusBadge, cx } from '../components/UI';
import { api } from '../lib/api';
import { useAsync } from '../hooks/useAsync';
import { formatDate, formatINR, formatTime, isPast, errMsg } from '../lib/format';

const TABS = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'past', label: 'Past' },
  { key: 'cancelled', label: 'Cancelled' },
  { key: 'all', label: 'All history' },
];

export default function MyBookings() {
  const { data: bookings, loading, error, reload } = useAsync(() => api.bookings.mine(), []);
  const [tab, setTab] = useState('upcoming');
  const [view, setView] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pdfFor, setPdfFor] = useState(null);
  const pdfRef = useRef();

  const groups = useMemo(() => {
    const list = bookings || [];
    const started = (b) => !b.show || isPast(b.show.show_date, b.show.show_time);
    return {
      upcoming: list.filter((b) => b.status === 'confirmed' && !started(b)),
      past: list.filter((b) => b.status !== 'cancelled' && started(b)),
      cancelled: list.filter((b) => b.status === 'cancelled'),
      all: list,
    };
  }, [bookings]);

  useEffect(() => {
    if (!pdfFor) return;
    const t = setTimeout(async () => {
      try {
        await downloadTicketPdf(pdfRef.current, pdfFor);
        toast.success('Ticket downloaded');
      } catch (e) {
        toast.error(errMsg(e));
      } finally {
        setPdfFor(null);
      }
    }, 150);
    return () => clearTimeout(t);
  }, [pdfFor]);

  const cancel = async () => {
    setBusy(true);
    try {
      await api.bookings.cancel(cancelling.id);
      toast.success('Booking cancelled', { description: `Refund of ${formatINR(cancelling.total)} initiated.` });
      setCancelling(null);
      reload(true);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const spent = (bookings || []).filter((b) => b.status !== 'cancelled').reduce((s, b) => s + b.total, 0);
  const list = groups[tab];

  return (
    <Page className="container-x pb-10 pt-28">
      <PageHeader eyebrow="Your tickets" title="My Bookings" text="All your upcoming shows, past movies and booking history in one place." />

      <div className="mb-8 grid grid-cols-3 gap-3">
        {[
          { l: 'Upcoming shows', v: groups.upcoming.length, i: TicketIcon },
          { l: 'Movies watched', v: groups.past.length, i: Film },
          { l: 'Total spent', v: formatINR(spent), i: Wallet },
        ].map((s) => (
          <div key={s.l} className="card flex items-center gap-4 p-4 sm:p-5">
            <span className="hidden h-11 w-11 place-items-center rounded-xl bg-brand-500/15 text-brand-300 sm:grid"><s.i className="h-5 w-5" /></span>
            <div>
              <p className="font-display text-xl font-bold text-white sm:text-2xl">{loading ? '–' : s.v}</p>
              <p className="text-xs text-zinc-500">{s.l}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="glass mb-6 inline-flex max-w-full overflow-x-auto rounded-full p-1 hide-scrollbar">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} className={cx('relative shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition', tab === t.key ? 'text-white' : 'text-zinc-400 hover:text-white')}>
            {tab === t.key && <motion.span layoutId="bk-tab" className="absolute inset-0 rounded-full bg-brand-500 shadow-glow" />}
            <span className="relative">{t.label} <span className="text-xs opacity-60">{groups[t.key].length}</span></span>
          </button>
        ))}
      </div>

      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading ? (
        <div className="space-y-4">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-40" />)}</div>
      ) : list.length === 0 ? (
        <EmptyState
          icon={TicketIcon}
          title={tab === 'upcoming' ? 'No upcoming shows' : tab === 'cancelled' ? 'No cancelled bookings' : 'No bookings yet'}
          text={tab === 'upcoming' ? 'Your next movie night is just a few taps away.' : 'Bookings will appear here.'}
          action={<Link to="/movies" className="btn-primary">Book a movie</Link>}
        />
      ) : (
        <div className="space-y-4">
          <AnimatePresence mode="popLayout">
            {list.map((b, i) => {
              const upcoming = b.status === 'confirmed' && b.show && !isPast(b.show.show_date, b.show.show_time);
              return (
                <motion.div layout key={b.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ delay: i * 0.04 }} className="card group flex flex-col overflow-hidden sm:flex-row">
                  <div className="relative h-40 w-full shrink-0 overflow-hidden sm:h-auto sm:w-36">
                    <img src={b.movie?.poster_url} alt="" className={cx('h-full w-full object-cover transition duration-700 group-hover:scale-105', b.status === 'cancelled' && 'grayscale')} />
                  </div>
                  <div className="flex flex-1 flex-col gap-4 p-5 lg:flex-row lg:items-center">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={upcoming ? 'upcoming' : b.status} />
                        <StatusBadge status={b.payment_status} />
                        <span className="font-mono text-xs text-zinc-500">{b.booking_code}</span>
                      </div>
                      <h3 className="mt-2 font-display text-xl font-bold text-white">{b.movie?.title}</h3>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-400">
                        <span className="flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{b.cinema?.name}</span>
                        <span className="flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{b.show && formatDate(b.show.show_date)}</span>
                        <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{b.show && formatTime(b.show.show_time)}</span>
                      </div>
                      <p className="mt-2 text-sm text-zinc-300">
                        {b.screen?.name} · Seats <b className="text-white">{b.seats.map((s) => s.label).join(', ')}</b> · <b className="text-white">{formatINR(b.total)}</b>
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 lg:flex-col">
                      <button onClick={() => setView(b)} className="btn-ghost btn-sm"><Eye className="h-3.5 w-3.5" /> View ticket</button>
                      <button onClick={() => setPdfFor(b)} disabled={!!pdfFor} className="btn-ghost btn-sm">
                        {pdfFor?.id === b.id ? <Spinner className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />} Download
                      </button>
                      {upcoming && <button onClick={() => setCancelling(b)} className="btn-danger btn-sm"><XCircle className="h-3.5 w-3.5" /> Cancel</button>}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      <Modal open={!!view} onClose={() => setView(null)} wide title="Your e-ticket">
        {view && (
          <div className="p-4 sm:p-6">
            <Ticket booking={view} />
            <div className="mt-5 flex justify-center gap-3">
              <Link to={`/booking/${view.id}`} className="btn-ghost btn-sm">Open full page</Link>
              <button onClick={() => setPdfFor(view)} className="btn-primary btn-sm"><Download className="h-3.5 w-3.5" /> Download PDF</button>
            </div>
          </div>
        )}
      </Modal>

      {/* off-screen ticket used for PDF rendering */}
      {pdfFor && (
        <div className="fixed -left-[9999px] top-0 w-[768px]" aria-hidden>
          <Ticket ref={pdfRef} booking={pdfFor} />
        </div>
      )}

      <ConfirmDialog
        open={!!cancelling}
        danger
        busy={busy}
        title="Cancel this booking?"
        text={cancelling ? `${cancelling.movie?.title} · seats ${cancelling.seats.map((s) => s.label).join(', ')}. The seats will be released and ${formatINR(cancelling.total)} refunded.` : ''}
        confirmLabel="Yes, cancel"
        onConfirm={cancel}
        onClose={() => setCancelling(null)}
      />
    </Page>
  );
}
