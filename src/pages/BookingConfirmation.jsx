import { useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Download, Printer, Ticket as TicketIcon, CheckCircle2, XCircle, Home, CalendarPlus } from 'lucide-react';
import { toast } from 'sonner';
import Page from '../components/Page';
import Ticket, { downloadTicketPdf } from '../components/Ticket';
import Steps from '../components/Steps';
import { ConfirmDialog, ErrorState, FullLoader, Spinner, StatusBadge } from '../components/UI';
import { api } from '../lib/api';
import { useAsync } from '../hooks/useAsync';
import { formatDateTime, formatINR, isPast, errMsg, CATEGORY_META, showDateTime } from '../lib/format';

function Confetti() {
  const colors = ['#e50914', '#ff4d5a', '#f5c451', '#ffffff', '#9be7ff'];
  return (
    <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden">
      {Array.from({ length: 70 }).map((_, i) => (
        <motion.span
          key={i}
          className="absolute top-0 block h-2.5 w-1.5 rounded-sm"
          style={{ left: `${Math.random() * 100}%`, background: colors[i % colors.length] }}
          initial={{ y: -40, rotate: 0, opacity: 1 }}
          animate={{ y: '105vh', rotate: Math.random() * 720 - 360, x: Math.random() * 200 - 100, opacity: [1, 1, 0] }}
          transition={{ duration: 2.4 + Math.random() * 2, delay: Math.random() * 0.6, ease: 'easeIn' }}
        />
      ))}
    </div>
  );
}

export default function BookingConfirmation() {
  const { id } = useParams();
  const [params] = useSearchParams();
  const fresh = params.get('new') === '1';
  const { data: b, loading, error, reload } = useAsync(() => api.bookings.get(id), [id]);
  const ticketRef = useRef();
  const [pdfBusy, setPdfBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (loading) return <div className="pt-28"><FullLoader label="Fetching your ticket" /></div>;
  if (error) return <div className="container-x pt-32"><ErrorState error={error} onRetry={reload} /></div>;

  const cancelled = b.status === 'cancelled';
  const canCancel = b.status === 'confirmed' && b.show && !isPast(b.show.show_date, b.show.show_time);

  const pdf = async () => {
    setPdfBusy(true);
    try {
      await downloadTicketPdf(ticketRef.current, b);
      toast.success('Ticket downloaded');
    } catch (e) {
      toast.error('Could not create PDF: ' + errMsg(e));
    } finally {
      setPdfBusy(false);
    }
  };
  const cancel = async () => {
    setBusy(true);
    try {
      await api.bookings.cancel(b.id);
      toast.success('Booking cancelled', { description: `Refund of ${formatINR(b.total)} initiated.` });
      setCancelOpen(false);
      reload(true);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  const calendar = () => {
    const start = showDateTime(b.show.show_date, b.show.show_time);
    const end = new Date(start.getTime() + (b.movie?.duration || 150) * 60000);
    const f = (d) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ShruthiFlix//EN', 'BEGIN:VEVENT', `UID:${b.booking_code}@shruthiflix`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(start)}`, `DTEND:${f(end)}`, `SUMMARY:${b.movie?.title} – ShruthiFlix`, `LOCATION:${b.cinema?.name}\\, ${b.cinema?.location}`, `DESCRIPTION:Booking ${b.booking_code} · Seats ${b.seats.map((s) => s.label).join(' ')}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    a.download = `${b.booking_code}.ics`;
    a.click();
  };

  return (
    <Page className="pb-20 pt-24">
      {fresh && !cancelled && <Confetti />}
      <div className="container-x">
        <div className="no-print mb-6 flex justify-center"><Steps current={fresh ? 4 : 3} /></div>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="no-print mb-10 text-center">
          {cancelled ? <XCircle className="mx-auto h-14 w-14 text-red-400" /> : <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-400" />}
          <h1 className="mt-4 font-display text-3xl font-extrabold sm:text-4xl">{cancelled ? 'Booking cancelled' : fresh ? 'Booking confirmed! 🍿' : 'Your ticket'}</h1>
          <p className="mt-2 text-sm text-zinc-400">
            {cancelled ? `Refund of ${formatINR(b.total)} has been initiated to your ${String(b.payment_method).replace('_', ' ')}.` : `Booking ID ${b.booking_code} · A copy has been sent to your notifications.`}
          </p>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 30, rotateX: 20 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={{ duration: 0.8, delay: 0.2 }} className="print-area [perspective:1000px]">
          <Ticket ref={ticketRef} booking={b} />
        </motion.div>

        <div className="no-print mt-8 flex flex-wrap justify-center gap-3">
          <button onClick={pdf} disabled={pdfBusy} className="btn-primary">{pdfBusy ? <Spinner className="h-4 w-4 text-white" /> : <Download className="h-4 w-4" />} Download PDF</button>
          <button onClick={() => window.print()} className="btn-ghost"><Printer className="h-4 w-4" /> Print ticket</button>
          {!cancelled && b.show && <button onClick={calendar} className="btn-ghost"><CalendarPlus className="h-4 w-4" /> Add to calendar</button>}
          <Link to="/bookings" className="btn-ghost"><TicketIcon className="h-4 w-4" /> My bookings</Link>
          <Link to="/" className="btn-ghost"><Home className="h-4 w-4" /> Home</Link>
        </div>

        <div className="no-print mx-auto mt-10 grid max-w-3xl gap-4 md:grid-cols-2">
          <div className="card p-6">
            <p className="mb-4 text-xs font-bold uppercase tracking-widest text-zinc-500">Price breakdown</p>
            <dl className="space-y-2 text-sm">
              {b.seats.map((s) => (
                <div key={s.label} className="flex justify-between text-zinc-400"><dt>Seat {s.label} · {CATEGORY_META[s.category]?.label}</dt><dd className="text-white">{formatINR(s.price)}</dd></div>
              ))}
              <div className="flex justify-between text-zinc-400"><dt>Convenience fee</dt><dd className="text-white">{formatINR(b.convenience_fee)}</dd></div>
              <div className="flex justify-between border-t border-white/10 pt-3 font-bold"><dt className="text-zinc-200">Total</dt><dd className="text-white">{formatINR(b.total)}</dd></div>
            </dl>
          </div>
          <div className="card p-6">
            <p className="mb-4 text-xs font-bold uppercase tracking-widest text-zinc-500">Payment</p>
            <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between text-zinc-400"><dt>Status</dt><dd><StatusBadge status={b.payment_status} /></dd></div>
              <div className="flex justify-between text-zinc-400"><dt>Booking</dt><dd><StatusBadge status={b.status} /></dd></div>
              <div className="flex justify-between text-zinc-400"><dt>Method</dt><dd className="capitalize text-white">{String(b.payment_method).replace('_', ' ')}</dd></div>
              <div className="flex justify-between text-zinc-400"><dt>Transaction</dt><dd className="font-mono text-xs text-white">{b.payment?.transaction_ref || '—'}</dd></div>
              <div className="flex justify-between text-zinc-400"><dt>Booked on</dt><dd className="text-white">{formatDateTime(b.created_at)}</dd></div>
            </dl>
            {canCancel && <button onClick={() => setCancelOpen(true)} className="btn-danger btn-sm mt-5 w-full">Cancel booking</button>}
          </div>
        </div>
      </div>
      <ConfirmDialog open={cancelOpen} danger busy={busy} title="Cancel this booking?" text={`Your seats (${b.seats.map((s) => s.label).join(', ')}) will be released and ${formatINR(b.total)} refunded to your original payment method.`} confirmLabel="Yes, cancel booking" onConfirm={cancel} onClose={() => setCancelOpen(false)} />
    </Page>
  );
}
