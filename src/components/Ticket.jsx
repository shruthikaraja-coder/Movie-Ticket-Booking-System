import { forwardRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { MapPin, CalendarDays, Clock, Armchair, Film } from 'lucide-react';
import { formatDate, formatTime, formatINR, CATEGORY_META } from '../lib/format';
import Logo from './Logo';
import { cx } from './UI';

// Printable digital ticket. Uses solid colours (no blur) so html2canvas renders it faithfully.
const Ticket = forwardRef(function Ticket({ booking }, ref) {
  const { movie, cinema, screen, show, seats = [] } = booking;
  const cancelled = booking.status === 'cancelled';
  const qr = JSON.stringify({ id: booking.booking_code, show: show?.id, seats: seats.map((s) => s.label), total: booking.total });
  const cats = [...new Set(seats.map((s) => s.category))].map((c) => CATEGORY_META[c]?.label).join(' / ');
  return (
    <div ref={ref} className="relative mx-auto w-full max-w-3xl overflow-hidden rounded-3xl bg-[#121217] text-left shadow-card ring-1 ring-white/10">
      <div className="flex flex-col md:flex-row">
        {/* main */}
        <div className="relative flex-1 overflow-hidden p-6 sm:p-7">
          <img src={movie?.backdrop_url} alt="" crossOrigin="anonymous" className="absolute inset-0 h-full w-full object-cover opacity-[0.16]" />
          <div className="absolute inset-0 bg-gradient-to-br from-[#121217]/40 via-[#121217]/80 to-[#121217]" />
          <div className="relative">
            <div className="flex items-center justify-between">
              <Logo />
              <span className={cx('rounded-md px-2 py-1 text-[10px] font-bold uppercase tracking-widest', cancelled ? 'bg-red-500/20 text-red-300' : 'bg-emerald-500/15 text-emerald-300')}>
                {cancelled ? 'Cancelled' : 'Confirmed'}
              </span>
            </div>
            <div className="mt-6 flex gap-4">
              <img src={movie?.poster_url} alt="" crossOrigin="anonymous" className="h-32 w-[86px] shrink-0 rounded-xl object-cover ring-1 ring-white/10" />
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-brand-400">Admit {booking.quantity}</p>
                <h3 className="mt-1 font-display text-2xl font-extrabold leading-tight text-white">{movie?.title}</h3>
                <p className="mt-1 text-xs text-zinc-400">{movie?.certificate} • {movie?.language} • {screen?.type}</p>
                <p className="mt-3 flex items-start gap-1.5 text-sm text-zinc-300"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-400" /> {cinema?.name}, {cinema?.location}</p>
              </div>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Field icon={CalendarDays} label="Date" value={show ? formatDate(show.show_date, { weekday: 'short', day: 'numeric', month: 'short' }) : '-'} />
              <Field icon={Clock} label="Time" value={show ? formatTime(show.show_time) : '-'} />
              <Field icon={Film} label="Screen" value={screen?.name?.split('•')[0]?.trim()} />
              <Field icon={Armchair} label={cats || 'Seats'} value={seats.map((s) => s.label).join(', ')} />
            </div>
          </div>
        </div>
        {/* perforation */}
        <div className="relative hidden w-0 md:block">
          <span className="absolute -left-4 -top-4 h-8 w-8 rounded-full bg-ink-900" />
          <span className="absolute -bottom-4 -left-4 h-8 w-8 rounded-full bg-ink-900" />
          <span className="absolute inset-y-6 left-0 border-l-2 border-dashed border-white/15" />
        </div>
        <div className="relative h-0 md:hidden">
          <span className="absolute -left-4 -top-4 h-8 w-8 rounded-full bg-ink-900" />
          <span className="absolute -right-4 -top-4 h-8 w-8 rounded-full bg-ink-900" />
          <span className="absolute inset-x-6 top-0 border-t-2 border-dashed border-white/15" />
        </div>
        {/* stub */}
        <div className="flex flex-col items-center justify-center gap-3 bg-[#18181f] p-6 md:w-60">
          <div className={cx('rounded-2xl bg-white p-3', cancelled && 'opacity-30 grayscale')}>
            <QRCodeSVG value={qr} size={132} level="M" fgColor="#0b0b0f" />
          </div>
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-zinc-500">Booking ID</p>
          <p className="font-mono text-base font-bold tracking-wider text-white">{booking.booking_code}</p>
          <div className="w-full border-t border-white/10 pt-3 text-center">
            <p className="text-[10px] uppercase tracking-widest text-zinc-500">Total paid</p>
            <p className="font-display text-xl font-bold text-white">{formatINR(booking.total)}</p>
            <p className="mt-0.5 text-[10px] uppercase tracking-wider text-zinc-500">{(booking.payment_method || '').replace('_', ' ')} • {booking.payment_status}</p>
          </div>
        </div>
      </div>
      <div className="border-t border-white/5 bg-black/30 px-6 py-2.5 text-center text-[10px] text-zinc-500">
        Show this QR at the entrance • Arrive 20 minutes early • Outside food not permitted • Movies. Moments. Memories.
      </div>
    </div>
  );
});

function Field({ icon: Icon, label, value }) {
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-zinc-500"><Icon className="h-3 w-3" /> {label}</p>
      <p className="mt-1 break-words text-sm font-bold text-white">{value || '-'}</p>
    </div>
  );
}

export default Ticket;

export async function downloadTicketPdf(node, booking) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  const canvas = await html2canvas(node, { backgroundColor: '#09090c', scale: 2, useCORS: true });
  const img = canvas.toDataURL('image/jpeg', 0.95);
  const pdf = new jsPDF({ orientation: canvas.width > canvas.height ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
  const pw = pdf.internal.pageSize.getWidth();
  const ph = pdf.internal.pageSize.getHeight();
  pdf.setFillColor(9, 9, 12);
  pdf.rect(0, 0, pw, ph, 'F');
  const w = pw - 60;
  const h = (canvas.height / canvas.width) * w;
  pdf.addImage(img, 'JPEG', 30, Math.max(30, (ph - h) / 2), w, h);
  pdf.setTextColor(140);
  pdf.setFontSize(9);
  pdf.text('ShruthiFlix e-ticket • This is a computer-generated ticket for a simulated college-project booking.', pw / 2, ph - 20, { align: 'center' });
  pdf.save(`ShruthiFlix-${booking.booking_code}.pdf`);
}
