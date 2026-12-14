import { useMemo, useState } from 'react';
import { Search, Eye, Download } from 'lucide-react';
import { toast } from 'sonner';
import { AdminHeader } from './AdminLayout';
import { EmptyState, ErrorState, Modal, StatusBadge, ConfirmDialog } from '../../components/UI';
import Ticket from '../../components/Ticket';
import { api } from '../../lib/api';
import { useAsync } from '../../hooks/useAsync';
import { errMsg, formatDate, formatDateTime, formatINR, formatTime } from '../../lib/format';

export default function AdminBookings() {
  const { data: bookings, loading, error, reload } = useAsync(() => api.bookings.all(), []);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [view, setView] = useState(null);
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (bookings || []).filter((b) => (!status || b.status === status) && (!s || [b.booking_code, b.user?.name, b.user?.email, b.movie?.title, b.cinema?.name].join(' ').toLowerCase().includes(s)));
  }, [bookings, q, status]);

  const apply = async () => {
    setBusy(true);
    try {
      await api.bookings.setStatus(pending.b.id, pending.status);
      toast.success(`Booking ${pending.b.booking_code} marked ${pending.status}`);
      setPending(null);
      setView(null);
      reload(true);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    const rows = [['Booking ID', 'Customer', 'Email', 'Movie', 'Cinema', 'Date', 'Time', 'Seats', 'Total', 'Status', 'Payment', 'Booked at']];
    list.forEach((b) => rows.push([b.booking_code, b.user?.name, b.user?.email, b.movie?.title, b.cinema?.name, b.show?.show_date, b.show?.show_time, b.seats.map((s) => s.label).join(' '), b.total, b.status, b.payment_status, b.created_at]));
    const csv = rows.map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'shruthiflix-bookings.csv';
    a.click();
  };

  return (
    <div>
      <AdminHeader title="Bookings" text={`${bookings?.length || 0} bookings across all cinemas.`}>
        <button onClick={exportCsv} className="btn-ghost" disabled={!list.length}><Download className="h-4 w-4" /> Export CSV</button>
      </AdminHeader>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1 sm:max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search booking ID, customer, movie, cinema" className="input py-2.5 pl-10" />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="input py-2.5 sm:w-48">
          <option value="">All statuses</option><option value="confirmed">Confirmed</option><option value="completed">Completed</option><option value="cancelled">Cancelled</option>
        </select>
      </div>
      {error ? <ErrorState error={error} onRetry={reload} /> : loading ? <div className="skeleton h-96" /> : list.length === 0 ? <EmptyState title="No bookings found" text="Bookings made by customers will show up here." /> : (
        <div className="card overflow-x-auto">
          <table className="table-x">
            <thead><tr><th>Booking</th><th>Customer</th><th>Movie & show</th><th>Seats</th><th>Amount</th><th>Status</th><th>Payment</th><th /></tr></thead>
            <tbody>
              {list.map((b) => (
                <tr key={b.id}>
                  <td><p className="font-mono text-xs font-bold text-white">{b.booking_code}</p><p className="text-[11px] text-zinc-500">{formatDateTime(b.created_at)}</p></td>
                  <td><p className="text-white">{b.user?.name || '—'}</p><p className="text-xs text-zinc-500">{b.user?.email}</p></td>
                  <td><p className="max-w-[200px] truncate text-white">{b.movie?.title}</p><p className="text-xs text-zinc-500">{b.cinema?.name} · {b.show && `${formatDate(b.show.show_date, { day: 'numeric', month: 'short' })} ${formatTime(b.show.show_time)}`}</p></td>
                  <td className="max-w-[140px] truncate font-mono text-xs">{b.seats.map((s) => s.label).join(', ')}</td>
                  <td className="font-semibold text-white">{formatINR(b.total)}</td>
                  <td><StatusBadge status={b.status} /></td>
                  <td><StatusBadge status={b.payment_status} /></td>
                  <td><button onClick={() => setView(b)} className="rounded-lg p-2 text-zinc-400 hover:bg-white/10 hover:text-white" aria-label="View"><Eye className="h-4 w-4" /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal open={!!view} onClose={() => setView(null)} wide title={`Booking ${view?.booking_code || ''}`}>
        {view && (
          <div className="space-y-5 p-6">
            <Ticket booking={view} />
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white/[0.03] p-4">
              <p className="text-sm text-zinc-400">Customer: <b className="text-white">{view.user?.name}</b> · {view.user?.email} · {view.user?.phone}</p>
              <div className="flex gap-2">
                {view.status === 'confirmed' && <button onClick={() => setPending({ b: view, status: 'completed' })} className="btn-ghost btn-sm">Mark completed</button>}
                {view.status === 'completed' && <button onClick={() => setPending({ b: view, status: 'confirmed' })} className="btn-ghost btn-sm">Mark confirmed</button>}
                {view.status !== 'cancelled' && <button onClick={() => setPending({ b: view, status: 'cancelled' })} className="btn-danger btn-sm">Cancel & refund</button>}
              </div>
            </div>
          </div>
        )}
      </Modal>
      <ConfirmDialog open={!!pending} danger={pending?.status === 'cancelled'} busy={busy} title={`Mark ${pending?.b.booking_code} as ${pending?.status}?`} text={pending?.status === 'cancelled' ? 'Seats will be released and the payment refunded. The customer will be notified.' : 'The booking status will be updated.'} confirmLabel="Confirm" onConfirm={apply} onClose={() => setPending(null)} />
    </div>
  );
}
