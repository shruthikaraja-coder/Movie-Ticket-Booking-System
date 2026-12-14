import { useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Sparkles, Armchair, QrCode, ShieldCheck, Zap, ArrowRight, MapPin, CalendarDays, Bell } from 'lucide-react';
import { toast } from 'sonner';
import Page from '../components/Page';
import HeroCarousel from '../components/HeroCarousel';
import MovieRow from '../components/MovieRow';
import { ErrorState } from '../components/UI';
import { api } from '../lib/api';
import { useAsync } from '../hooks/useAsync';
import { recent } from '../lib/storage';
import { formatDate } from '../lib/format';

const GENRES = [
  { name: 'Action', color: 'from-orange-500/30' },
  { name: 'Sci-Fi', color: 'from-cyan-500/30' },
  { name: 'Thriller', color: 'from-rose-500/30' },
  { name: 'Romance', color: 'from-pink-500/30' },
  { name: 'Drama', color: 'from-amber-500/30' },
  { name: 'Comedy', color: 'from-lime-500/30' },
  { name: 'Horror', color: 'from-zinc-400/30' },
  { name: 'Family', color: 'from-sky-500/30' },
];

export default function Home() {
  const { data: movies, loading, error, reload } = useAsync(() => api.movies.list(), []);
  const { data: cinemas } = useAsync(() => api.cinemas.list(), []);
  const nav = useNavigate();

  const groups = useMemo(() => {
    const all = movies || [];
    const now = all.filter((m) => m.status === 'now_showing');
    const soon = all.filter((m) => m.status === 'coming_soon').sort((a, b) => (a.release_date || '').localeCompare(b.release_date || ''));
    const featured = (now.filter((m) => m.featured).length ? now.filter((m) => m.featured) : now).slice(0, 5);
    const trending = [...now].sort((a, b) => b.popularity - a.popularity).slice(0, 10);
    const ids = recent.get();
    const recentList = ids.map((id) => all.find((m) => m.id === id)).filter(Boolean);
    return { now, soon, featured, trending, recentList };
  }, [movies]);

  if (error) return <div className="container-x pt-32"><ErrorState error={error} onRetry={reload} /></div>;

  return (
    <Page>
      <HeroCarousel movies={groups.featured} loading={loading} />

      {/* Feature strip */}
      <section className="container-x relative z-10 -mt-6">
        <div className="glass grid grid-cols-2 gap-px overflow-hidden rounded-2xl md:grid-cols-4">
          {[
            { icon: Armchair, t: 'Live seat maps', d: 'Pick the exact seat you want' },
            { icon: Zap, t: 'Book in 60 seconds', d: 'Fast, smooth checkout' },
            { icon: QrCode, t: 'Instant e-tickets', d: 'QR code, PDF & print' },
            { icon: ShieldCheck, t: 'Secure & guaranteed', d: 'No double bookings, ever' },
          ].map((f, i) => (
            <motion.div key={f.t} initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.08 }} className="flex items-center gap-3 bg-ink-900/60 p-4 sm:p-5">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-500/15 text-brand-300"><f.icon className="h-5 w-5" /></span>
              <span>
                <span className="block text-sm font-bold text-white">{f.t}</span>
                <span className="block text-xs text-zinc-500">{f.d}</span>
              </span>
            </motion.div>
          ))}
        </div>
      </section>

      <MovieRow eyebrow="In cinemas" title="Now Showing" movies={groups.now} loading={loading} link="/movies?tab=now_showing" />
      <MovieRow eyebrow="Top 10 this week" title="Trending in Chennai" movies={groups.trending} loading={loading} ranked />

      {/* Promo */}
      <section className="container-x mt-20">
        <div className="relative overflow-hidden rounded-3xl border border-white/10">
          <img src="/images/backdrops/echoes-of-orion.jpg" alt="" className="absolute inset-0 h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-r from-black via-black/80 to-transparent" />
          <div className="relative grid gap-8 p-8 sm:p-12 lg:grid-cols-2">
            <div>
              <p className="eyebrow mb-3 flex items-center gap-2"><Sparkles className="h-3.5 w-3.5" /> The ShruthiFlix Experience</p>
              <h2 className="font-display text-3xl font-extrabold leading-tight sm:text-5xl">
                IMAX. 4DX. Recliners.<br />
                <span className="text-gradient-brand">Cinema, the way it’s meant to be.</span>
              </h2>
              <p className="mt-4 max-w-md text-sm text-zinc-400">
                From laser IMAX at ShruthiFlix Grand to the gourmet Insignia lounge at Luxe — choose premium formats and book the perfect seat in seconds.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link to="/movies" className="btn-primary">Explore movies <ArrowRight className="h-4 w-4" /></Link>
                <a href="#cinemas" className="btn-ghost">Our cinemas</a>
              </div>
            </div>
            <div className="hidden grid-cols-3 gap-3 self-end lg:grid">
              {[['5', 'Premium cinemas'], ['9', 'Screens'], ['36+', 'Shows daily']].map(([n, l]) => (
                <div key={l} className="glass rounded-2xl p-5 text-center">
                  <p className="font-display text-4xl font-extrabold text-white">{n}</p>
                  <p className="mt-1 text-xs text-zinc-400">{l}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {groups.recentList.length > 0 && <MovieRow eyebrow="Pick up where you left off" title="Recently Viewed" movies={groups.recentList} />}

      {/* Coming soon */}
      <section className="container-x mt-20">
        <div className="mb-6 flex items-end justify-between">
          <div>
            <p className="eyebrow mb-2">Mark your calendar</p>
            <h2 className="section-title">Coming Soon</h2>
          </div>
          <Link to="/movies?tab=coming_soon" className="text-sm font-semibold text-zinc-400 hover:text-white">View all →</Link>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          {(loading ? [] : groups.soon.slice(0, 4)).map((m, i) => (
            <motion.div
              key={m.id}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.08 }}
              className="group relative h-56 cursor-pointer overflow-hidden rounded-3xl border border-white/10"
              onClick={() => nav(`/movie/${m.id}`)}
            >
              <img src={m.backdrop_url} alt="" className="absolute inset-0 h-full w-full object-cover transition duration-700 group-hover:scale-105" />
              <div className="absolute inset-0 bg-gradient-to-r from-black/95 via-black/60 to-transparent" />
              <div className="relative flex h-full items-end gap-5 p-6">
                <img src={m.poster_url} alt="" className="hidden h-full w-auto rounded-xl shadow-card ring-1 ring-white/10 sm:block" />
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-sky-300"><CalendarDays className="h-3.5 w-3.5" /> {formatDate(m.release_date, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                  <h3 className="mt-1 font-display text-2xl font-bold">{m.title}</h3>
                  <p className="mt-1 text-xs text-zinc-400">{m.language} • {m.genres.join(', ')}</p>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toast.success(`We’ll remind you when bookings open`, { description: m.title });
                    }}
                    className="btn-ghost btn-sm mt-4"
                  >
                    <Bell className="h-3.5 w-3.5" /> Remind me
                  </button>
                </div>
              </div>
            </motion.div>
          ))}
          {loading && Array.from({ length: 2 }).map((_, i) => <div key={i} className="skeleton h-56 rounded-3xl" />)}
        </div>
      </section>

      {/* Genres */}
      <section className="container-x mt-20">
        <p className="eyebrow mb-2">Browse</p>
        <h2 className="section-title mb-6">Explore by Genre</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {GENRES.map((g, i) => (
            <motion.div key={g.name} initial={{ opacity: 0, scale: 0.95 }} whileInView={{ opacity: 1, scale: 1 }} viewport={{ once: true }} transition={{ delay: i * 0.04 }}>
              <Link to={`/movies?genre=${encodeURIComponent(g.name)}`} className={`group relative flex h-24 items-end overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-br ${g.color} to-transparent p-4 transition hover:-translate-y-1 hover:border-white/25`}>
                <span className="font-display text-lg font-bold text-white">{g.name}</span>
                <ArrowRight className="absolute right-4 top-4 h-4 w-4 text-zinc-500 transition group-hover:translate-x-1 group-hover:text-white" />
              </Link>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Cinemas */}
      <section id="cinemas" className="container-x mt-20 scroll-mt-24">
        <p className="eyebrow mb-2">Where to watch</p>
        <h2 className="section-title mb-6">Our Cinemas</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(cinemas || []).map((c, i) => (
            <motion.div key={c.id} initial={{ opacity: 0, y: 14 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.06 }} className="card group p-5 transition hover:border-brand-500/30">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-display text-lg font-bold text-white">{c.name}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-500"><MapPin className="h-3.5 w-3.5" /> {c.location}, {c.city}</p>
                </div>
                <span className="chip shrink-0">{c.screens?.length || 0} screens</span>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {(c.amenities || []).map((a) => <span key={a} className="rounded-md bg-white/[0.05] px-2 py-1 text-[11px] text-zinc-400">{a}</span>)}
              </div>
            </motion.div>
          ))}
        </div>
      </section>
    </Page>
  );
}
