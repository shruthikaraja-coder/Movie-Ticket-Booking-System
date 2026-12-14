import { Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart, Ticket, Trash2, Star, Clock } from 'lucide-react';
import Page from '../components/Page';
import { EmptyState, ErrorState, PageHeader, PosterSkeleton } from '../components/UI';
import { api } from '../lib/api';
import { useAsync } from '../hooks/useAsync';
import { useApp } from '../context/AppContext';
import { durationLabel, formatDate } from '../lib/format';

export default function Favorites() {
  const { favIds, toggleFavorite } = useApp();
  const { data, loading, error, reload } = useAsync(() => api.favorites.list(), []);
  const nav = useNavigate();
  const list = (data || []).filter((m) => favIds.includes(m.id));

  return (
    <Page className="container-x pb-10 pt-28">
      <PageHeader eyebrow="Your watchlist" title="Favorites" text="Movies you’ve saved. Book tickets straight from here.">
        {list.length > 0 && <span className="chip"><Heart className="h-3.5 w-3.5 fill-brand-400 text-brand-400" /> {list.length} saved</span>}
      </PageHeader>
      {error ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading ? (
        <div className="grid grid-cols-2 gap-6 sm:grid-cols-3 lg:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <PosterSkeleton key={i} />)}</div>
      ) : list.length === 0 ? (
        <EmptyState icon={Heart} title="No favourites yet" text="Tap the heart on any movie to save it here for later." action={<Link to="/movies" className="btn-primary">Discover movies</Link>} />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          <AnimatePresence mode="popLayout">
            {list.map((m, i) => (
              <motion.div layout key={m.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} transition={{ delay: i * 0.05 }} className="group relative overflow-hidden rounded-3xl border border-white/10">
                <img src={m.backdrop_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40 transition duration-700 group-hover:scale-105" />
                <div className="absolute inset-0 bg-gradient-to-r from-ink-900 via-ink-900/90 to-ink-900/40" />
                <div className="relative flex gap-5 p-5">
                  <Link to={`/movie/${m.id}`} className="shrink-0"><img src={m.poster_url} alt="" className="h-44 w-[118px] rounded-xl object-cover shadow-card ring-1 ring-white/10" /></Link>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <Link to={`/movie/${m.id}`} className="font-display text-xl font-bold text-white hover:text-brand-300">{m.title}</Link>
                    <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
                      {m.status === 'now_showing' ? <span className="flex items-center gap-1"><Star className="h-3 w-3 fill-gold-400 text-gold-400" />{Number(m.rating).toFixed(1)}</span> : <span className="text-sky-300">Releases {formatDate(m.release_date, { day: 'numeric', month: 'short' })}</span>}
                      <span>{m.language}</span>
                      <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{durationLabel(m.duration)}</span>
                    </p>
                    <p className="mt-2 line-clamp-2 text-sm text-zinc-400">{m.description}</p>
                    <div className="mt-auto flex gap-2 pt-4">
                      {m.status === 'now_showing' ? (
                        <button onClick={() => nav(`/movie/${m.id}/book`)} className="btn-primary btn-sm px-4 py-2"><Ticket className="h-4 w-4" /> Book tickets</button>
                      ) : (
                        <Link to={`/movie/${m.id}`} className="btn-ghost btn-sm px-4 py-2">View details</Link>
                      )}
                      <button onClick={() => toggleFavorite(m)} className="btn-ghost btn-sm px-3 py-2" aria-label="Remove from favourites"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}
    </Page>
  );
}
