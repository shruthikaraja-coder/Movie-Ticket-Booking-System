import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Wand2, Ban, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { AdminHeader } from './AdminLayout';
import { ConfirmDialog, EmptyState, ErrorState, Modal, Spinner, StatusBadge } from '../../components/UI';
import { api } from '../../lib/api';
import { useAsync } from '../../hooks/useAsync';
import { errMsg, formatINR, formatTime, nextDays, dayLabel, formatDate, toISODate, isPast } from '../../lib/format';

export default function AdminShows() {
  const [date, setDate] = useState(toISODate());
  const [cinemaId, setCinemaId] = useState('');
  const [movieId, setMovieId] = useState('');
  const { data: shows, loading, error, reload } = useAsync(() => api.shows.list({ date }), [date]);
  const { data: meta } = useAsync(async () => ({ movies: await api.movies.list(), cinemas: await api.cinemas.list() }), []);
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);

  const list = useMemo(() => (shows || []).filter((s) => (!cinemaId || s.cinema?.id === cinemaId) && (!movieId || s.movie_id === movieId)), [shows, cinemaId, movieId]);
  const screens = useMemo(() => (meta?.cinemas || []).flatMap((c) => (c.screens || []).map((s) => ({ ...s, cinema: c }))), [meta]);

  const autoSchedule = async () => {
    setBusy(true);
    try {
      const n = await api.shows.autoSchedule(7);
      toast.success(n ? `Created ${n} new shows` : 'Schedule already complete for the next 7 days');
      reload(true);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };
  const setStatus = async (s, status) => {
    try {
      await api.shows.update(s.id, { status });
      toast.success(status === 'cancelled' ? 'Show cancelled — it is hidden from customers' : 'Show re-activated');
      reload(true);
    } catch (e) {
      toast.error(errMsg(e));
    }
  };
  const remove = async () => {
    setBusy(true);
    try {
      await api.shows.remove(del.id);
      toast.success('Show deleted');
      setDel(null);
      reload(true);
    } catch (e) {
      toast.error(errMsg(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <AdminHeader title="Shows & Pricing" text="Schedule showtimes and manage ticket prices per show.">
        <button onClick={autoSchedule} disabled={busy} className="btn-ghost">{busy ? <Spinner className="h-4 w-4" /> : <Wand2 className="h-4 w-4" />} Auto-schedule 7 days</button>
        <button onClick={() => setEdit({ movie_id: '', screen_id: '', show_date: date, show_time: '18:30', price_silver: '', price_gold: '', price_premium: '' })} className="btn-primary"><Plus className="h-4 w-4" /> Add show</button>
      </AdminHeader>

      <div className="hide-scrollbar mb-4 flex gap-2 overflow-x-auto">
        {nextDays(7).map((d) => (
          <button key={d} onClick={() => setDate(d)} className={`shrink-0 rounded-xl border px-4 py-2 text-sm font-semibold transition ${d === date ? 'border-brand-500 bg-brand-500/15 text-white' : 'border-white/10 text-zinc-400 hover:text-white'}`}>
            {dayLabel(d)} <span className="text-xs opacity-60">{formatDate(d, { day: 'numeric', month: 'short' })}</span>
          </button>
        ))}
        <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="input w-auto py-2" />
      </div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <select value={cinemaId} onChange={(e) => setCinemaId(e.target.value)} className="input py-2.5 sm:w-64"><option value="">All cinemas</option>{meta?.cinemas.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
        <select value={movieId} onChange={(e) => setMovieId(e.target.value)} className="input py-2.5 sm:w-64"><option value="">All movies</option>{meta?.movies.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</select>
      </div>

      {error ? <ErrorState error={error} onRetry={reload} /> : loading ? <div className="skeleton h-96" /> : list.length === 0 ? (
        <EmptyState title="No shows on this date" text="Add a show manually or use Auto-schedule." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table-x">
            <thead><tr><th>Time</th><th>Movie</th><th>Cinema · Screen</th><th>Occupancy</th><th>Silver / Gold / Premium</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {list.map((s) => {
                const occ = s.total_seats ? Math.round(((s.total_seats - s.available_seats) / s.total_seats) * 100) : 0;
                return (
                  <tr key={s.id} className={s.status === 'cancelled' ? 'opacity-50' : ''}>
                    <td className="whitespace-nowrap font-semibold text-white">{formatTime(s.show_time)}{isPast(s.show_date, s.show_time) && <span className="ml-2 text-[10px] text-zinc-500">done</span>}</td>
                    <td className="max-w-[180px] truncate">{s.movie?.title}</td>
                    <td><p className="text-white">{s.cinema?.name}</p><p className="text-xs text-zinc-500">{s.screen?.name}</p></td>
                    <td className="min-w-[120px]">
                      <div className="flex items-center gap-2"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/5"><div className="h-full rounded-full bg-brand-500" style={{ width: `${occ}%` }} /></div><span className="text-xs">{occ}%</span></div>
                      <p className="mt-0.5 text-[11px] text-zinc-500">{s.available_seats}/{s.total_seats} free</p>
                    </td>
                    <td className="whitespace-nowrap">{formatINR(s.price_silver)} / {formatINR(s.price_gold)} / {formatINR(s.price_premium)}</td>
                    <td><StatusBadge status={s.status} /></td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <button onClick={() => setEdit({ ...s })} className="rounded-lg p-2 text-zinc-400 hover:bg-white/10 hover:text-white" title="Edit prices"><Pencil className="h-4 w-4" /></button>
                        {s.status === 'active' ? (
                          <button onClick={() => setStatus(s, 'cancelled')} className="rounded-lg p-2 text-zinc-400 hover:bg-amber-500/10 hover:text-amber-300" title="Cancel show"><Ban className="h-4 w-4" /></button>
                        ) : (
                          <button onClick={() => setStatus(s, 'active')} className="rounded-lg p-2 text-zinc-400 hover:bg-emerald-500/10 hover:text-emerald-300" title="Re-activate"><RotateCcw className="h-4 w-4" /></button>
                        )}
                        <button onClick={() => setDel(s)} className="rounded-lg p-2 text-zinc-400 hover:bg-red-500/10 hover:text-red-300" title="Delete"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <ShowForm show={edit} movies={meta?.movies || []} screens={screens} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(true); }} />
      <ConfirmDialog open={!!del} danger busy={busy} title="Delete this show?" text="Shows with bookings cannot be deleted — cancel them instead." confirmLabel="Delete" onConfirm={remove} onClose={() => setDel(null)} />
    </div>
  );
}

function ShowForm({ show, movies, screens, onClose, onSaved }) {
  const [f, setF] = useState(null);
  const [src, setSrc] = useState(null);
  const [busy, setBusy] = useState(false);
  if (show !== src) {
    setSrc(show);
    setF(show ? { ...show } : null);
  }
  if (!f) return <Modal open={false} onClose={onClose} />;
  const isNew = !f.id;
  const pickScreen = (id) => {
    const s = screens.find((x) => x.id === id);
    setF({ ...f, screen_id: id, ...(s && { price_silver: s.price_silver, price_gold: s.price_gold, price_premium: s.price_premium }) });
  };
  const save = async (e) => {
    e.preventDefault();
    if (isNew && (!f.movie_id || !f.screen_id)) return toast.error('Choose a movie and a screen');
    const prices = { price_silver: Number(f.price_silver), price_gold: Number(f.price_gold), price_premium: Number(f.price_premium) };
    if (Object.values(prices).some((p) => !(p >= 0) || f[`price_silver`] === '')) return toast.error('Enter valid prices');
    setBusy(true);
    try {
      if (isNew) await api.shows.create({ movie_id: f.movie_id, screen_id: f.screen_id, show_date: f.show_date, show_time: f.show_time, ...prices });
      else await api.shows.update(f.id, { ...prices, show_time: f.show_time });
      toast.success(isNew ? 'Show added' : 'Show updated');
      onSaved();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={!!show} onClose={onClose} title={isNew ? 'Add show' : 'Edit show & prices'}>
      <form onSubmit={save} className="space-y-4 p-6">
        {isNew ? (
          <>
            <div><label className="label">Movie</label><select className="input" value={f.movie_id} onChange={(e) => setF({ ...f, movie_id: e.target.value })}><option value="">Select movie</option>{movies.filter((m) => m.status === 'now_showing').map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</select></div>
            <div><label className="label">Screen</label><select className="input" value={f.screen_id} onChange={(e) => pickScreen(e.target.value)}><option value="">Select screen</option>{screens.map((s) => <option key={s.id} value={s.id}>{s.cinema.name} — {s.name}</option>)}</select></div>
            <div className="grid grid-cols-2 gap-4">
              <div><label className="label">Date</label><input type="date" className="input" value={f.show_date} min={toISODate()} onChange={(e) => setF({ ...f, show_date: e.target.value })} /></div>
              <div><label className="label">Time</label><input type="time" className="input" value={f.show_time} onChange={(e) => setF({ ...f, show_time: e.target.value })} /></div>
            </div>
          </>
        ) : (
          <div className="rounded-xl bg-white/[0.03] p-4 text-sm">
            <p className="font-semibold text-white">{f.movie?.title}</p>
            <p className="text-xs text-zinc-500">{f.cinema?.name} · {f.screen?.name} · {formatDate(f.show_date)}</p>
            <div className="mt-3"><label className="label">Time</label><input type="time" className="input" value={f.show_time} onChange={(e) => setF({ ...f, show_time: e.target.value })} /></div>
          </div>
        )}
        <div className="grid grid-cols-3 gap-3">
          {['silver', 'gold', 'premium'].map((c) => (
            <div key={c}><label className="label capitalize">{c} ₹</label><input type="number" min="0" className="input" value={f[`price_${c}`]} onChange={(e) => setF({ ...f, [`price_${c}`]: e.target.value })} /></div>
          ))}
        </div>
        <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-ghost">Cancel</button><button disabled={busy} className="btn-primary">{busy && <Spinner className="h-4 w-4 text-white" />} Save</button></div>
      </form>
    </Modal>
  );
}
