import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Search, Upload, X, Star, ImageIcon } from 'lucide-react';
import { toast } from 'sonner';
import { AdminHeader } from './AdminLayout';
import { ConfirmDialog, EmptyState, ErrorState, Modal, Spinner, StatusBadge, cx } from '../../components/UI';
import { api } from '../../lib/api';
import { useAsync } from '../../hooks/useAsync';
import { durationLabel, errMsg, formatDate, toISODate } from '../../lib/format';

const EMPTY = {
  title: '', tagline: '', description: '', genres: [], language: 'Tamil', duration: 140, certificate: 'UA', rating: 7.5,
  release_date: toISODate(), status: 'now_showing', director: '', cast: [{ name: '', role: '' }], trailer_url: '',
  poster_url: '', backdrop_url: '', popularity: 70, featured: false,
};
const GENRES = ['Action', 'Adventure', 'Animation', 'Comedy', 'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy', 'Horror', 'Mystery', 'Romance', 'Sci-Fi', 'Sports', 'Thriller'];
const LANGS = ['Tamil', 'English', 'Hindi', 'Telugu', 'Malayalam', 'Kannada'];

export default function AdminMovies() {
  const { data: movies, loading, error, reload } = useAsync(() => api.movies.list(), []);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const [busy, setBusy] = useState(false);

  const list = useMemo(() => (movies || []).filter((m) => (!status || m.status === status) && m.title.toLowerCase().includes(q.toLowerCase())), [movies, q, status]);

  const remove = async () => {
    setBusy(true);
    try {
      await api.movies.remove(del.id);
      toast.success(`Deleted “${del.title}”`);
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
      <AdminHeader title="Movies" text="Add, edit and remove movies in the catalogue.">
        <button onClick={() => setEdit({ ...EMPTY })} className="btn-primary"><Plus className="h-4 w-4" /> Add movie</button>
      </AdminHeader>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search movies" className="input py-2.5 pl-10" />
        </div>
        <select value={status} onChange={(e) => setStatus(e.target.value)} className="input py-2.5 sm:w-48">
          <option value="">All statuses</option>
          <option value="now_showing">Now showing</option>
          <option value="coming_soon">Coming soon</option>
        </select>
      </div>
      {error ? <ErrorState error={error} onRetry={reload} /> : loading ? <div className="skeleton h-96" /> : list.length === 0 ? <EmptyState title="No movies" text="Add your first movie." /> : (
        <div className="card overflow-x-auto">
          <table className="table-x">
            <thead><tr><th>Movie</th><th>Status</th><th>Language</th><th>Runtime</th><th>Rating</th><th>Release</th><th className="text-right">Actions</th></tr></thead>
            <tbody>
              {list.map((m) => (
                <tr key={m.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      {m.poster_url ? <img src={m.poster_url} alt="" className="h-14 w-10 rounded-md object-cover" /> : <span className="grid h-14 w-10 place-items-center rounded-md bg-white/5"><ImageIcon className="h-4 w-4 text-zinc-600" /></span>}
                      <div>
                        <p className="font-semibold text-white">{m.title} {m.featured && <span className="badge ml-1 bg-gold-400/15 text-gold-300">Featured</span>}</p>
                        <p className="text-xs text-zinc-500">{m.genres.join(', ')}</p>
                      </div>
                    </div>
                  </td>
                  <td><StatusBadge status={m.status} /></td>
                  <td>{m.language}</td>
                  <td>{durationLabel(m.duration)}</td>
                  <td><span className="flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-gold-400 text-gold-400" />{Number(m.rating).toFixed(1)}</span></td>
                  <td className="whitespace-nowrap">{formatDate(m.release_date, { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  <td>
                    <div className="flex justify-end gap-1">
                      <button onClick={() => setEdit({ ...EMPTY, ...m, cast: m.cast?.length ? m.cast : EMPTY.cast })} className="rounded-lg p-2 text-zinc-400 hover:bg-white/10 hover:text-white" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
                      <button onClick={() => setDel(m)} className="rounded-lg p-2 text-zinc-400 hover:bg-red-500/10 hover:text-red-300" aria-label="Delete"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <MovieForm movie={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(true); }} />
      <ConfirmDialog open={!!del} danger busy={busy} title={`Delete “${del?.title}”?`} text="Its shows, reviews and favourites will also be removed. Movies with active bookings cannot be deleted." confirmLabel="Delete movie" onConfirm={remove} onClose={() => setDel(null)} />
    </div>
  );
}

function ImageField({ label, value, onChange, aspect }) {
  const [busy, setBusy] = useState(false);
  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) return toast.error('Please choose an image file');
    setBusy(true);
    try {
      onChange(await api.movies.uploadImage(file));
      toast.success('Image uploaded');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <p className="label">{label}</p>
      <div className="flex gap-3">
        <div className={cx('relative shrink-0 overflow-hidden rounded-xl border border-dashed border-white/15 bg-white/[0.03]', aspect === 'poster' ? 'h-28 w-[75px]' : 'h-28 w-44')}>
          {value ? <img src={value} alt="" className="h-full w-full object-cover" /> : <ImageIcon className="absolute inset-0 m-auto h-6 w-6 text-zinc-600" />}
          {busy && <div className="absolute inset-0 grid place-items-center bg-black/60"><Spinner /></div>}
        </div>
        <div className="flex flex-1 flex-col gap-2">
          <label className="btn-ghost btn-sm w-max cursor-pointer"><Upload className="h-3.5 w-3.5" /> Upload image<input type="file" accept="image/*" className="hidden" onChange={upload} /></label>
          <input value={value?.startsWith('data:') ? '(uploaded image)' : value} onChange={(e) => onChange(e.target.value)} placeholder="…or paste an image URL" className="input py-2 text-xs" />
        </div>
      </div>
    </div>
  );
}

function MovieForm({ movie, onClose, onSaved }) {
  const [f, setF] = useState(movie);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState(movie);
  if (movie !== last) {
    setLast(movie);
    setF(movie);
  }
  if (!f) return <Modal open={false} onClose={onClose} />;
  const set = (k) => (e) => setF({ ...f, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e });

  const save = async (e) => {
    e.preventDefault();
    if (!f.title.trim()) return toast.error('Title is required');
    if (!f.genres.length) return toast.error('Pick at least one genre');
    if (!(Number(f.duration) > 0)) return toast.error('Duration must be positive');
    if (Number(f.rating) < 0 || Number(f.rating) > 10) return toast.error('Rating must be between 0 and 10');
    const { id, avg_user_rating, review_count, created_at, ...rest } = f;
    const payload = { ...rest, title: f.title.trim(), duration: Number(f.duration), rating: Number(f.rating), popularity: Number(f.popularity), cast: f.cast.filter((c) => c.name.trim()), release_date: f.release_date || null };
    setBusy(true);
    try {
      if (id) await api.movies.update(id, payload);
      else await api.movies.create(payload);
      toast.success(id ? 'Movie updated' : 'Movie added');
      onSaved();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={!!movie} onClose={onClose} wide title={f.id ? `Edit · ${f.title}` : 'Add a new movie'}>
      <form onSubmit={save} className="grid gap-5 p-6 md:grid-cols-2">
        <div className="md:col-span-2"><label className="label">Title *</label><input className="input" value={f.title} onChange={set('title')} /></div>
        <div className="md:col-span-2"><label className="label">Tagline</label><input className="input" value={f.tagline} onChange={set('tagline')} /></div>
        <div className="md:col-span-2"><label className="label">Description</label><textarea rows={3} className="input resize-none" value={f.description} onChange={set('description')} /></div>
        <div className="md:col-span-2">
          <p className="label">Genres *</p>
          <div className="flex flex-wrap gap-2">
            {GENRES.map((g) => {
              const on = f.genres.includes(g);
              return <button type="button" key={g} onClick={() => setF({ ...f, genres: on ? f.genres.filter((x) => x !== g) : [...f.genres, g] })} className={cx('chip', on && 'chip-active')}>{g}</button>;
            })}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Language</label><select className="input" value={f.language} onChange={set('language')}>{LANGS.map((l) => <option key={l}>{l}</option>)}</select></div>
          <div><label className="label">Certificate</label><select className="input" value={f.certificate} onChange={set('certificate')}>{['U', 'UA', 'A', 'S'].map((c) => <option key={c}>{c}</option>)}</select></div>
          <div><label className="label">Duration (min)</label><input type="number" min="1" className="input" value={f.duration} onChange={set('duration')} /></div>
          <div><label className="label">Rating /10</label><input type="number" step="0.1" min="0" max="10" className="input" value={f.rating} onChange={set('rating')} /></div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div><label className="label">Status</label><select className="input" value={f.status} onChange={set('status')}><option value="now_showing">Now showing</option><option value="coming_soon">Coming soon</option></select></div>
          <div><label className="label">Release date</label><input type="date" className="input" value={f.release_date || ''} onChange={set('release_date')} /></div>
          <div><label className="label">Popularity (0-100)</label><input type="number" min="0" max="100" className="input" value={f.popularity} onChange={set('popularity')} /></div>
          <label className="flex items-end gap-2 pb-3 text-sm text-zinc-300"><input type="checkbox" checked={!!f.featured} onChange={set('featured')} className="h-4 w-4 accent-brand-500" /> Feature on home banner</label>
        </div>
        <div><label className="label">Director</label><input className="input" value={f.director} onChange={set('director')} /></div>
        <div><label className="label">Trailer (YouTube URL)</label><input className="input" value={f.trailer_url} onChange={set('trailer_url')} placeholder="https://www.youtube.com/watch?v=…" /></div>
        <ImageField label="Poster (2:3)" aspect="poster" value={f.poster_url} onChange={set('poster_url')} />
        <ImageField label="Backdrop (16:9)" value={f.backdrop_url} onChange={set('backdrop_url')} />
        <div className="md:col-span-2">
          <div className="mb-2 flex items-center justify-between"><p className="label mb-0">Cast</p><button type="button" onClick={() => setF({ ...f, cast: [...f.cast, { name: '', role: '' }] })} className="text-xs font-semibold text-brand-300">+ Add cast member</button></div>
          <div className="space-y-2">
            {f.cast.map((c, i) => (
              <div key={i} className="flex gap-2">
                <input className="input py-2" placeholder="Actor name" value={c.name} onChange={(e) => setF({ ...f, cast: f.cast.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })} />
                <input className="input py-2" placeholder="Character" value={c.role} onChange={(e) => setF({ ...f, cast: f.cast.map((x, j) => (j === i ? { ...x, role: e.target.value } : x)) })} />
                <button type="button" onClick={() => setF({ ...f, cast: f.cast.filter((_, j) => j !== i) })} className="rounded-lg px-2 text-zinc-500 hover:text-red-300" aria-label="Remove"><X className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        </div>
        <div className="flex justify-end gap-3 border-t border-white/5 pt-5 md:col-span-2">
          <button type="button" onClick={onClose} className="btn-ghost">Cancel</button>
          <button disabled={busy} className="btn-primary">{busy && <Spinner className="h-4 w-4 text-white" />} {f.id ? 'Save changes' : 'Add movie'}</button>
        </div>
      </form>
    </Modal>
  );
}
