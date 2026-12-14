import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Play, Ticket, Star, Heart, Clock, Info } from 'lucide-react';
import TrailerModal from './TrailerModal';
import { useApp } from '../context/AppContext';
import { durationLabel, year } from '../lib/format';
import { cx } from './UI';

const DURATION = 7000;

export default function HeroCarousel({ movies = [], loading }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const [trailer, setTrailer] = useState(false);
  const { isFavorite, toggleFavorite } = useApp();

  useEffect(() => {
    if (paused || trailer || movies.length < 2) return;
    const t = setTimeout(() => setI((x) => (x + 1) % movies.length), DURATION);
    return () => clearTimeout(t);
  }, [i, paused, trailer, movies.length]);

  if (loading || !movies.length)
    return (
      <section className="relative h-[88vh] min-h-[600px] w-full overflow-hidden bg-ink-950">
        <div className="skeleton absolute inset-0 rounded-none" />
      </section>
    );

  const m = movies[i];
  const fav = isFavorite(m.id);

  return (
    <section className="noise relative h-[92vh] min-h-[640px] w-full overflow-hidden bg-black" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      <AnimatePresence mode="sync">
        <motion.div key={m.id} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 1.1 }}>
          <img src={m.backdrop_url} alt="" className="h-full w-full animate-kenburns object-cover" />
        </motion.div>
      </AnimatePresence>
      <div className="absolute inset-0 bg-gradient-to-r from-black via-black/70 to-black/10" />
      <div className="absolute inset-0 bg-gradient-to-t from-ink-900 via-transparent to-black/40" />
      <div className="absolute -left-40 bottom-0 h-[40rem] w-[40rem] rounded-full bg-brand-600/20 blur-[120px]" />

      <div className="container-x relative flex h-full flex-col justify-end pb-20 sm:pb-40 lg:justify-center lg:pb-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={m.id}
            initial="hidden"
            animate="show"
            exit="exit"
            variants={{ show: { transition: { staggerChildren: 0.08 } }, exit: { opacity: 0, x: -30, transition: { duration: 0.3 } } }}
            className="max-w-2xl"
          >
            <motion.div variants={item} className="mb-5 flex flex-wrap items-center gap-2">
              <span className="badge bg-brand-500 text-white shadow-glow">#{i + 1} Trending in Chennai</span>
              <span className="badge border border-white/15 bg-white/5 text-zinc-200 backdrop-blur">{m.language}</span>
            </motion.div>
            <motion.h1 variants={item} className="font-display text-5xl font-extrabold leading-[0.95] tracking-tight text-white drop-shadow-2xl sm:text-6xl lg:text-7xl xl:text-8xl">
              {m.title}
            </motion.h1>
            <motion.p variants={item} className="mt-4 font-display text-lg italic text-zinc-300 sm:text-xl">
              “{m.tagline}”
            </motion.p>
            <motion.div variants={item} className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-zinc-300">
              <span className="flex items-center gap-1.5 font-bold text-white">
                <Star className="h-4 w-4 fill-gold-400 text-gold-400" /> {Number(m.rating).toFixed(1)}<span className="font-normal text-zinc-500">/10</span>
              </span>
              <span className="rounded border border-white/30 px-1.5 text-xs font-bold">{m.certificate}</span>
              <span className="flex items-center gap-1.5"><Clock className="h-4 w-4 text-zinc-500" />{durationLabel(m.duration)}</span>
              <span>{year(m.release_date)}</span>
              <span className="text-zinc-400">{m.genres.join(' • ')}</span>
            </motion.div>
            <motion.p variants={item} className="mt-5 line-clamp-3 max-w-xl text-sm leading-relaxed text-zinc-400 sm:text-base">
              {m.description}
            </motion.p>
            <motion.div variants={item} className="mt-8 flex flex-wrap items-center gap-3">
              <Link to={`/movie/${m.id}/book`} className="btn-primary px-7 py-3.5 text-base">
                <Ticket className="h-5 w-5" /> Book Tickets
              </Link>
              <button onClick={() => setTrailer(true)} className="btn-ghost px-6 py-3.5 text-base backdrop-blur-xl">
                <Play className="h-5 w-5 fill-white" /> Trailer
              </button>
              <Link to={`/movie/${m.id}`} className="grid h-[52px] w-[52px] place-items-center rounded-xl border border-white/10 bg-white/[0.06] text-white backdrop-blur-xl transition hover:bg-white/10" aria-label="More info">
                <Info className="h-5 w-5" />
              </Link>
              <button
                onClick={() => toggleFavorite(m)}
                className={cx('grid h-[52px] w-[52px] place-items-center rounded-xl border backdrop-blur-xl transition', fav ? 'border-brand-500 bg-brand-500/20 text-brand-300' : 'border-white/10 bg-white/[0.06] text-white hover:bg-white/10')}
                aria-label="Toggle favourite"
              >
                <Heart className={cx('h-5 w-5', fav && 'fill-brand-400')} />
              </button>
            </motion.div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* thumbnails */}
      <div className="absolute inset-x-0 bottom-10 hidden sm:block">
        <div className="container-x flex justify-start gap-3 overflow-x-auto pb-2 hide-scrollbar lg:justify-end">
          {movies.map((mv, idx) => (
            <button key={mv.id} onClick={() => setI(idx)} className={cx('group relative w-16 shrink-0 overflow-hidden rounded-xl transition-all duration-500 sm:w-20', idx === i ? 'ring-2 ring-brand-500' : 'opacity-50 ring-1 ring-white/10 hover:opacity-100')} aria-label={`Show ${mv.title}`}>
              <img src={mv.poster_url} alt="" className="aspect-[2/3] w-full object-cover" />
              {idx === i && (
                <span className="absolute inset-x-0 bottom-0 h-1 bg-white/20">
                  <motion.span key={`${mv.id}-${paused}`} className="block h-full bg-brand-500" initial={{ width: '0%' }} animate={{ width: paused ? '0%' : '100%' }} transition={{ duration: paused ? 0 : DURATION / 1000, ease: 'linear' }} />
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
      <TrailerModal open={trailer} onClose={() => setTrailer(false)} movie={m} />
    </section>
  );
}

const item = { hidden: { opacity: 0, y: 24 }, show: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } } };
