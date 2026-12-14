import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Play, Ticket, Heart, Share2, Clock, CalendarDays, Globe, Star, Clapperboard, MessageSquare, Pencil, Trash2, Bell } from 'lucide-react';
import { toast } from 'sonner';
import Page from '../components/Page';
import ShowtimePicker from '../components/ShowtimePicker';
import MovieRow from '../components/MovieRow';
import { Avatar, ConfirmDialog, EmptyState, ErrorState, FullLoader, Spinner, Stars, cx } from '../components/UI';
import { api } from '../lib/api';
import { useAsync } from '../hooks/useAsync';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { recent } from '../lib/storage';
import { durationLabel, formatDate, youtubeId, errMsg } from '../lib/format';

export default function MovieDetails() {
  const { id } = useParams();
  const nav = useNavigate();
  const { data: movie, loading, error, reload } = useAsync(() => api.movies.get(id), [id]);
  const { data: all } = useAsync(() => api.movies.list(), []);
  const { isFavorite, toggleFavorite } = useApp();
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (movie) {
      recent.push(movie.id);
      document.title = `${movie.title} – ShruthiFlix`;
    }
    setPlaying(false);
    return () => {
      document.title = 'ShruthiFlix – Movies. Moments. Memories.';
    };
  }, [movie]);

  const similar = useMemo(
    () => (all || []).filter((m) => m.id !== id && m.genres.some((g) => movie?.genres.includes(g))).sort((a, b) => b.popularity - a.popularity),
    [all, movie, id],
  );

  if (loading) return <div className="pt-28"><FullLoader label="Loading movie" /></div>;
  if (error) return <div className="container-x pt-32"><ErrorState error={error} onRetry={reload} /></div>;

  const fav = isFavorite(movie.id);
  const soon = movie.status === 'coming_soon';
  const yt = youtubeId(movie.trailer_url);

  const share = async () => {
    const url = location.href;
    try {
      if (navigator.share) await navigator.share({ title: movie.title, text: movie.tagline, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success('Link copied to clipboard');
      }
    } catch {
      /* cancelled */
    }
  };

  return (
    <Page>
      {/* Backdrop hero */}
      <section className="relative min-h-[85vh] overflow-hidden">
        <motion.img initial={{ scale: 1.1, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 1.4 }} src={movie.backdrop_url} alt="" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink-900 via-ink-900/85 to-ink-900/30" />
        <div className="absolute inset-0 bg-gradient-to-t from-ink-900 via-ink-900/20 to-black/50" />
        <div className="container-x relative flex min-h-[85vh] flex-col gap-10 pb-12 pt-28 md:flex-row md:items-end">
          <motion.div initial={{ opacity: 0, y: 30, rotate: -2 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ duration: 0.8, delay: 0.2 }} className="relative mx-auto w-56 shrink-0 md:mx-0 md:w-72">
            <div className="absolute -inset-4 rounded-[2rem] bg-brand-500/25 blur-3xl" />
            <img src={movie.poster_url} alt={`${movie.title} poster`} className="relative w-full rounded-2xl shadow-card ring-1 ring-white/15" />
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, delay: 0.35 }} className="max-w-3xl">
            <div className="flex flex-wrap gap-2">
              {soon ? <span className="badge bg-sky-500/20 text-sky-300">Coming soon</span> : <span className="badge bg-brand-500 text-white">Now showing</span>}
              {movie.genres.map((g) => <span key={g} className="badge border border-white/15 bg-white/5 text-zinc-200">{g}</span>)}
            </div>
            <h1 className="mt-4 font-display text-4xl font-extrabold leading-[1] sm:text-6xl">{movie.title}</h1>
            {movie.tagline && <p className="mt-3 font-display text-lg italic text-zinc-300">“{movie.tagline}”</p>}
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-3 text-sm text-zinc-300">
              {!soon && (
                <span className="flex items-center gap-2 rounded-xl bg-white/[0.06] px-3 py-1.5">
                  <Star className="h-4 w-4 fill-gold-400 text-gold-400" />
                  <b className="text-white">{Number(movie.rating).toFixed(1)}</b>/10
                  {movie.review_count > 0 && <span className="text-zinc-500">· {movie.avg_user_rating.toFixed(1)}★ from {movie.review_count} reviews</span>}
                </span>
              )}
              <span className="rounded border border-white/30 px-1.5 text-xs font-bold">{movie.certificate}</span>
              <span className="flex items-center gap-1.5"><Clock className="h-4 w-4 text-zinc-500" />{durationLabel(movie.duration)}</span>
              <span className="flex items-center gap-1.5"><Globe className="h-4 w-4 text-zinc-500" />{movie.language}</span>
              <span className="flex items-center gap-1.5"><CalendarDays className="h-4 w-4 text-zinc-500" />{formatDate(movie.release_date, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
            </div>
            <p className="mt-5 max-w-2xl leading-relaxed text-zinc-300">{movie.description}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              {soon ? (
                <button onClick={() => toast.success('Reminder set!', { description: `We’ll notify you when ${movie.title} bookings open.` })} className="btn-primary px-7 py-3.5 text-base">
                  <Bell className="h-5 w-5" /> Notify me
                </button>
              ) : (
                <a href="#showtimes" className="btn-primary px-7 py-3.5 text-base"><Ticket className="h-5 w-5" /> Book Tickets</a>
              )}
              <a href="#trailer" onClick={() => setPlaying(true)} className="btn-ghost px-6 py-3.5 text-base"><Play className="h-5 w-5 fill-white" /> Watch Trailer</a>
              <button onClick={() => toggleFavorite(movie)} className={cx('btn-ghost px-4 py-3.5', fav && 'border-brand-500/60 text-brand-300')} aria-label="Toggle favourite">
                <Heart className={cx('h-5 w-5', fav && 'fill-brand-400 text-brand-400')} /> <span className="hidden sm:inline">{fav ? 'Favourited' : 'Favourite'}</span>
              </button>
              <button onClick={share} className="btn-ghost px-4 py-3.5" aria-label="Share"><Share2 className="h-5 w-5" /></button>
            </div>
          </motion.div>
        </div>
      </section>

      <div className="container-x grid gap-12 lg:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-16">
          {/* Showtimes */}
          {!soon && (
            <section id="showtimes" className="scroll-mt-24">
              <p className="eyebrow mb-2">Select cinema & time</p>
              <h2 className="section-title mb-6">Showtimes</h2>
              <ShowtimePicker movieId={movie.id} />
            </section>
          )}

          {/* Trailer */}
          <section id="trailer" className="scroll-mt-24">
            <h2 className="section-title mb-6">Trailer</h2>
            <div className="relative aspect-video overflow-hidden rounded-3xl border border-white/10 bg-black">
              {playing && yt ? (
                <iframe className="h-full w-full" src={`https://www.youtube-nocookie.com/embed/${yt}?autoplay=1&rel=0`} title={`${movie.title} trailer`} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />
              ) : (
                <button onClick={() => yt ? setPlaying(true) : toast.info('Trailer coming soon')} className="group absolute inset-0">
                  <img src={movie.backdrop_url} alt="" className="h-full w-full object-cover opacity-70 transition duration-700 group-hover:scale-105 group-hover:opacity-90" />
                  <span className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                  <span className="absolute left-1/2 top-1/2 grid h-20 w-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-brand-500 shadow-glow transition group-hover:scale-110">
                    <span className="absolute inset-0 animate-ping rounded-full bg-brand-500/40" />
                    <Play className="relative ml-1 h-8 w-8 fill-white text-white" />
                  </span>
                  <span className="absolute bottom-5 left-6 text-left">
                    <span className="block font-display text-xl font-bold text-white">{movie.title}</span>
                    <span className="text-xs text-zinc-400">Official trailer</span>
                  </span>
                </button>
              )}
            </div>
          </section>

          {/* Cast */}
          <section>
            <h2 className="section-title mb-6">Cast & Crew</h2>
            <div className="hide-scrollbar flex gap-5 overflow-x-auto pb-2">
              <Person name={movie.director} role="Director" director />
              {(movie.cast || []).map((c) => <Person key={c.name} name={c.name} role={c.role} />)}
            </div>
          </section>

          <Reviews movie={movie} onChange={reload} />
        </div>

        {/* Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <div className="card p-6">
            <p className="mb-4 text-xs font-bold uppercase tracking-widest text-zinc-500">Movie info</p>
            <dl className="space-y-3 text-sm">
              {[
                ['Director', movie.director],
                ['Language', movie.language],
                ['Runtime', durationLabel(movie.duration)],
                ['Certificate', movie.certificate],
                ['Genres', movie.genres.join(', ')],
                ['Release', formatDate(movie.release_date, { day: 'numeric', month: 'long', year: 'numeric' })],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 border-b border-white/5 pb-3 last:border-0 last:pb-0">
                  <dt className="text-zinc-500">{k}</dt>
                  <dd className="text-right font-semibold text-white">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
          {!soon && (
            <button onClick={() => nav(`/movie/${movie.id}/book`)} className="btn-primary w-full py-4 text-base">
              <Ticket className="h-5 w-5" /> Book tickets now
            </button>
          )}
        </aside>
      </div>

      <MovieRow eyebrow="Because you’re viewing this" title="You May Also Like" movies={similar} />
    </Page>
  );
}

function Person({ name, role, director }) {
  return (
    <div className="w-28 shrink-0 text-center">
      <div className="relative mx-auto w-max">
        <Avatar name={name} className={cx('h-24 w-24 text-2xl', director && 'from-gold-400 to-amber-800')} />
        {director && <Clapperboard className="absolute -bottom-1 -right-1 h-7 w-7 rounded-full bg-ink-900 p-1.5 text-gold-400 ring-2 ring-ink-900" />}
      </div>
      <p className="mt-3 line-clamp-2 text-sm font-bold text-white">{name}</p>
      <p className="line-clamp-1 text-xs text-zinc-500">{role}</p>
    </div>
  );
}

function Reviews({ movie, onChange }) {
  const { user } = useAuth();
  const { data: reviews, loading, reload } = useAsync(() => api.reviews.list(movie.id), [movie.id]);
  const mine = reviews?.find((r) => r.user_id === user?.id);
  const [editing, setEditing] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState(false);

  const dist = [5, 4, 3, 2, 1].map((s) => ({ s, n: (reviews || []).filter((r) => r.rating === s).length }));
  const avg = reviews?.length ? reviews.reduce((a, r) => a + r.rating, 0) / reviews.length : 0;

  const startEdit = () => {
    setRating(mine?.rating || 0);
    setComment(mine?.comment || '');
    setEditing(true);
  };
  const submit = async (e) => {
    e.preventDefault();
    if (!rating) return toast.error('Please choose a star rating');
    if (comment.trim().length < 5) return toast.error('Please write at least a few words');
    setBusy(true);
    try {
      if (mine) await api.reviews.update(mine.id, { rating, comment: comment.trim() });
      else await api.reviews.add({ movieId: movie.id, rating, comment: comment.trim() });
      toast.success(mine ? 'Review updated' : 'Thanks for your review!');
      setEditing(false);
      await reload(true);
      onChange?.();
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    try {
      await api.reviews.remove(mine.id);
      toast.success('Review deleted');
      setDel(false);
      await reload(true);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section>
      <div className="mb-6 flex items-end justify-between">
        <h2 className="section-title">Reviews & Ratings</h2>
        {user && !mine && !editing && <button onClick={startEdit} className="btn-ghost btn-sm"><Pencil className="h-3.5 w-3.5" /> Write a review</button>}
      </div>
      <div className="grid gap-6 md:grid-cols-[220px_1fr]">
        <div className="card p-6 text-center">
          <p className="font-display text-5xl font-extrabold text-white">{avg ? avg.toFixed(1) : '–'}</p>
          <Stars value={avg} className="mt-2 justify-center" />
          <p className="mt-2 text-xs text-zinc-500">{reviews?.length || 0} user reviews</p>
          <div className="mt-5 space-y-1.5">
            {dist.map((d) => (
              <div key={d.s} className="flex items-center gap-2 text-xs text-zinc-500">
                <span className="w-3">{d.s}</span>
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/5">
                  <motion.div initial={{ width: 0 }} whileInView={{ width: `${reviews?.length ? (d.n / reviews.length) * 100 : 0}%` }} viewport={{ once: true }} className="h-full rounded-full bg-gold-400" />
                </div>
                <span className="w-4 text-right">{d.n}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="space-y-4">
          {!user && (
            <div className="card flex flex-wrap items-center justify-between gap-3 p-5">
              <p className="text-sm text-zinc-400">Watched it? Sign in to rate and review.</p>
              <Link to="/login" state={{ from: `/movie/${movie.id}` }} className="btn-ghost btn-sm">Sign in</Link>
            </div>
          )}
          {editing && (
            <motion.form initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} onSubmit={submit} className="card space-y-4 p-5">
              <div>
                <p className="label">Your rating</p>
                <Stars value={rating} onChange={setRating} size="h-7 w-7" />
              </div>
              <div>
                <label className="label" htmlFor="rv">Your review</label>
                <textarea id="rv" value={comment} onChange={(e) => setComment(e.target.value)} rows={3} maxLength={600} className="input resize-none" placeholder="What did you love (or not)? No spoilers please!" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setEditing(false)} className="btn-ghost btn-sm">Cancel</button>
                <button disabled={busy} className="btn-primary btn-sm">{busy && <Spinner className="h-3.5 w-3.5 text-white" />} {mine ? 'Update review' : 'Post review'}</button>
              </div>
            </motion.form>
          )}
          {loading ? (
            <div className="skeleton h-28" />
          ) : !reviews?.length ? (
            <EmptyState icon={MessageSquare} title="No reviews yet" text="Be the first to share what you thought." />
          ) : (
            reviews.map((r, i) => (
              <motion.div key={r.id} initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.04 }} className={cx('card p-5', r.user_id === user?.id && 'border-brand-500/30')}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar name={r.user_name} />
                    <div>
                      <p className="text-sm font-bold text-white">{r.user_name}{r.user_id === user?.id && <span className="ml-2 text-xs font-normal text-brand-300">(you)</span>}</p>
                      <p className="text-xs text-zinc-500">{formatDate(r.created_at, { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Stars value={r.rating} size="h-3.5 w-3.5" />
                    {r.user_id === user?.id && !editing && (
                      <>
                        <button onClick={startEdit} className="rounded p-1 text-zinc-500 hover:text-white" aria-label="Edit review"><Pencil className="h-3.5 w-3.5" /></button>
                        <button onClick={() => setDel(true)} className="rounded p-1 text-zinc-500 hover:text-red-300" aria-label="Delete review"><Trash2 className="h-3.5 w-3.5" /></button>
                      </>
                    )}
                  </div>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-zinc-300">{r.comment}</p>
              </motion.div>
            ))
          )}
        </div>
      </div>
      <ConfirmDialog open={del} danger busy={busy} title="Delete your review?" text="This cannot be undone." confirmLabel="Delete" onConfirm={remove} onClose={() => setDel(false)} />
    </section>
  );
}
