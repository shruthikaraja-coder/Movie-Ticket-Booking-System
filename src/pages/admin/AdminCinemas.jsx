import { useState } from 'react';
import { Plus, Pencil, Trash2, MapPin, Monitor, Armchair } from 'lucide-react';
import { toast } from 'sonner';
import { AdminHeader } from './AdminLayout';
import { ConfirmDialog, EmptyState, ErrorState, Modal, Spinner, cx } from '../../components/UI';
import { api } from '../../lib/api';
import { useAsync } from '../../hooks/useAsync';
import { LAYOUTS } from '../../data/seed';
import { buildSeats, errMsg, formatINR, CATEGORY_META } from '../../lib/format';

const CAT_CYCLE = ['silver', 'gold', 'premium'];

export default function AdminCinemas() {
  const { data: cinemas, loading, error, reload } = useAsync(() => api.cinemas.list(), []);
  const [cinema, setCinema] = useState(null);
  const [screen, setScreen] = useState(null);
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      if (del.kind === 'cinema') await api.cinemas.remove(del.item.id);
      else await api.cinemas.removeScreen(del.item.id);
      toast.success(`${del.kind === 'cinema' ? 'Cinema' : 'Screen'} deleted`);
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
      <AdminHeader title="Cinemas & Screens" text="Manage venues, auditoriums, seat layouts and default ticket prices.">
        <button onClick={() => setCinema({ name: '', location: '', city: 'Chennai', amenities: [] })} className="btn-primary"><Plus className="h-4 w-4" /> Add cinema</button>
      </AdminHeader>
      {error ? <ErrorState error={error} onRetry={reload} /> : loading ? <div className="skeleton h-96" /> : !cinemas.length ? <EmptyState title="No cinemas yet" text="Add your first cinema." /> : (
        <div className="grid gap-5 xl:grid-cols-2">
          {cinemas.map((c) => (
            <div key={c.id} className="card p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-display text-xl font-bold text-white">{c.name}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-500"><MapPin className="h-3.5 w-3.5" />{c.location}, {c.city}</p>
                  <div className="mt-2 flex flex-wrap gap-1">{(c.amenities || []).map((a) => <span key={a} className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-zinc-400">{a}</span>)}</div>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => setCinema(c)} className="rounded-lg p-2 text-zinc-400 hover:bg-white/10 hover:text-white" aria-label="Edit cinema"><Pencil className="h-4 w-4" /></button>
                  <button onClick={() => setDel({ kind: 'cinema', item: c })} className="rounded-lg p-2 text-zinc-400 hover:bg-red-500/10 hover:text-red-300" aria-label="Delete cinema"><Trash2 className="h-4 w-4" /></button>
                </div>
              </div>
              <div className="mt-5 space-y-2">
                {(c.screens || []).map((s) => (
                  <div key={s.id} className="flex items-center gap-3 rounded-xl border border-white/5 bg-white/[0.02] p-3">
                    <Monitor className="h-5 w-5 shrink-0 text-brand-300" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white">{s.name} <span className="text-xs font-normal text-zinc-500">· {s.type}</span></p>
                      <p className="text-xs text-zinc-500">{buildSeats(s.layout).length} seats · {formatINR(s.price_silver)} / {formatINR(s.price_gold)} / {formatINR(s.price_premium)}</p>
                    </div>
                    <button onClick={() => setScreen({ ...s })} className="btn-ghost btn-sm"><Armchair className="h-3.5 w-3.5" /> Layout & prices</button>
                    <button onClick={() => setDel({ kind: 'screen', item: s })} className="rounded-lg p-2 text-zinc-500 hover:text-red-300" aria-label="Delete screen"><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
                <button onClick={() => setScreen({ cinema_id: c.id, name: `Screen ${(c.screens?.length || 0) + 1}`, type: 'Standard', layout: structuredClone(LAYOUTS.standard), price_silver: 150, price_gold: 220, price_premium: 350 })} className="w-full rounded-xl border border-dashed border-white/10 py-3 text-sm font-semibold text-zinc-400 transition hover:border-brand-500/40 hover:text-white">
                  + Add screen
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <CinemaForm cinema={cinema} onClose={() => setCinema(null)} onSaved={() => { setCinema(null); reload(true); }} />
      <ScreenForm screen={screen} onClose={() => setScreen(null)} onSaved={() => { setScreen(null); reload(true); }} />
      <ConfirmDialog open={!!del} danger busy={busy} title={`Delete ${del?.item?.name}?`} text={del?.kind === 'cinema' ? 'All screens and shows in this cinema will be removed.' : 'All shows on this screen will be removed.'} confirmLabel="Delete" onConfirm={remove} onClose={() => setDel(null)} />
    </div>
  );
}

function CinemaForm({ cinema, onClose, onSaved }) {
  const [f, setF] = useState(null);
  const [src, setSrc] = useState(null);
  const [busy, setBusy] = useState(false);
  if (cinema !== src) {
    setSrc(cinema);
    setF(cinema ? { ...cinema, amenitiesText: (cinema.amenities || []).join(', ') } : null);
  }
  const save = async (e) => {
    e.preventDefault();
    if (!f.name.trim() || !f.location.trim()) return toast.error('Name and location are required');
    const payload = { name: f.name.trim(), location: f.location.trim(), city: f.city.trim() || 'Chennai', amenities: f.amenitiesText.split(',').map((s) => s.trim()).filter(Boolean) };
    setBusy(true);
    try {
      if (f.id) await api.cinemas.update(f.id, payload);
      else await api.cinemas.create(payload);
      toast.success(f.id ? 'Cinema updated' : 'Cinema added');
      onSaved();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={!!cinema} onClose={onClose} title={f?.id ? 'Edit cinema' : 'Add cinema'}>
      {f && (
        <form onSubmit={save} className="space-y-4 p-6">
          <div><label className="label">Name</label><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div><label className="label">Location</label><input className="input" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} placeholder="Mall / street, area" /></div>
          <div><label className="label">City</label><input className="input" value={f.city} onChange={(e) => setF({ ...f, city: e.target.value })} /></div>
          <div><label className="label">Amenities (comma separated)</label><input className="input" value={f.amenitiesText} onChange={(e) => setF({ ...f, amenitiesText: e.target.value })} placeholder="IMAX, Dolby Atmos, Parking" /></div>
          <div className="flex justify-end gap-3 pt-2"><button type="button" onClick={onClose} className="btn-ghost">Cancel</button><button disabled={busy} className="btn-primary">{busy && <Spinner className="h-4 w-4 text-white" />} Save</button></div>
        </form>
      )}
    </Modal>
  );
}

function ScreenForm({ screen, onClose, onSaved }) {
  const [f, setF] = useState(null);
  const [src, setSrc] = useState(null);
  const [busy, setBusy] = useState(false);
  if (screen !== src) {
    setSrc(screen);
    setF(screen ? structuredClone(screen) : null);
  }
  if (!f) return <Modal open={false} onClose={onClose} />;
  const L = f.layout;
  const setL = (patch) => setF({ ...f, layout: { ...L, ...patch } });
  const rows = L.sections.flatMap((s) => s.rows.map((r) => ({ row: r, category: s.category })));
  const disabled = new Set(L.disabled || []);

  // rows are kept as an ordered list; sections are rebuilt from consecutive same-category rows
  const setRows = (list) => {
    const sections = [];
    list.forEach(({ row, category }) => {
      const last = sections[sections.length - 1];
      if (last && last.category === category) last.rows.push(row);
      else sections.push({ category, rows: [row] });
    });
    const valid = new Set(list.map((r) => r.row));
    setL({ sections, disabled: (L.disabled || []).filter((l) => valid.has(l.match(/^[A-Z]+/)[0]) && Number(l.match(/\d+$/)[0]) <= L.cols) });
  };
  const relabel = (list) => list.map((r, i) => ({ ...r, row: String.fromCharCode(65 + i) }));
  const toggleSeat = (label) => {
    const d = new Set(disabled);
    d.has(label) ? d.delete(label) : d.add(label);
    setL({ disabled: [...d] });
  };

  const save = async (e) => {
    e.preventDefault();
    if (!f.name.trim()) return toast.error('Screen name is required');
    if (!rows.length) return toast.error('Add at least one row');
    if (L.cols < 4 || L.cols > 30) return toast.error('Seats per row must be between 4 and 30');
    setBusy(true);
    try {
      await api.cinemas.saveScreen({ ...f, price_silver: Number(f.price_silver), price_gold: Number(f.price_gold), price_premium: Number(f.price_premium) });
      toast.success('Screen saved');
      onSaved();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={!!screen} onClose={onClose} wide title={f.id ? `Edit · ${f.name}` : 'Add screen'}>
      <form onSubmit={save} className="space-y-6 p-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2"><label className="label">Screen name</label><input className="input" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
          <div><label className="label">Format</label><select className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>{['Standard', 'Dolby Atmos', 'IMAX', '4DX', 'Recliner'].map((t) => <option key={t}>{t}</option>)}</select></div>
          <div><label className="label">Seats / row</label><input type="number" min="4" max="30" className="input" value={L.cols} onChange={(e) => setL({ cols: Math.max(1, Math.min(30, Number(e.target.value) || 0)) })} /></div>
          <div><label className="label">Aisles after seat #</label><input className="input" value={(L.aisles || []).join(', ')} onChange={(e) => setL({ aisles: e.target.value.split(',').map((x) => Number(x.trim())).filter((n) => n > 0 && n < L.cols) })} placeholder="4, 12" /></div>
        </div>
        <div className="grid grid-cols-3 gap-4">
          {CAT_CYCLE.map((c) => (
            <div key={c}><label className="label" style={{ color: CATEGORY_META[c].swatch }}>{CATEGORY_META[c].label} price ₹</label><input type="number" min="0" className="input" value={f[`price_${c}`]} onChange={(e) => setF({ ...f, [`price_${c}`]: e.target.value })} /></div>
          ))}
        </div>
        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="label mb-0">Seat layout · {buildSeats(L).length} seats — click a row’s category to cycle it, click a seat to remove/restore it</p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setRows(relabel([...rows, { row: '', category: rows[rows.length - 1]?.category || 'silver' }]))} className="btn-ghost btn-sm" disabled={rows.length >= 26}>+ Row</button>
              <button type="button" onClick={() => setRows(rows.slice(0, -1))} className="btn-ghost btn-sm" disabled={rows.length <= 1}>− Row</button>
            </div>
          </div>
          <div className="hide-scrollbar overflow-x-auto rounded-2xl border border-white/5 bg-black/30 p-4">
            <div className="mx-auto mb-5 h-1.5 w-3/4 rounded-full bg-brand-400/70 shadow-[0_0_20px_rgba(255,77,90,.6)]" />
            <div className="mx-auto w-max space-y-1.5">
              {rows.map((r, ri) => (
                <div key={r.row} className="flex items-center gap-1">
                  <button type="button" onClick={() => setRows(rows.map((x, i) => (i === ri ? { ...x, category: CAT_CYCLE[(CAT_CYCLE.indexOf(x.category) + 1) % 3] } : x)))} className="mr-2 w-20 rounded-md border border-white/10 py-1 text-[10px] font-bold uppercase" style={{ color: CATEGORY_META[r.category].swatch }}>
                    {r.row} · {CATEGORY_META[r.category].label}
                  </button>
                  {Array.from({ length: L.cols }, (_, i) => i + 1).map((n) => {
                    const label = `${r.row}${n}`;
                    const off = disabled.has(label);
                    return (
                      <button type="button" key={label} onClick={() => toggleSeat(label)} title={label} className={cx('h-5 w-5 rounded-t-md rounded-b-sm border transition', (L.aisles || []).includes(n) && 'mr-3', off ? 'border-dashed border-white/10 bg-transparent' : 'hover:scale-110')} style={off ? undefined : { borderColor: CATEGORY_META[r.category].swatch, background: CATEGORY_META[r.category].swatch + '33' }} />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
          {f.id && <p className="mt-2 text-xs text-zinc-500">Layouts that remove already-booked seats for upcoming shows are rejected.</p>}
        </div>
        <div className="flex justify-end gap-3 border-t border-white/5 pt-5"><button type="button" onClick={onClose} className="btn-ghost">Cancel</button><button disabled={busy} className="btn-primary">{busy && <Spinner className="h-4 w-4 text-white" />} Save screen</button></div>
      </form>
    </Modal>
  );
}
