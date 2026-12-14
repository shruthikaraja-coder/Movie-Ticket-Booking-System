import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Heart, Clock, Ticket, CalendarDays } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { cx, RatingPill } from './UI';
import { durationLabel, formatDate } from '../lib/format';

export default function MovieCard({ movie, index = 0, className, rank }) {
  const { isFavorite, toggleFavorite } = useApp();
  const nav = useNavigate();
  const fav = isFavorite(movie.id);
  const soon = movie.status === 'coming_soon';
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 0.5, delay: Math.min(index, 8) * 0.05, ease: [0.22, 1, 0.36, 1] }}
      className={cx('group relative', className)}
    >
      <Link to={`/movie/${movie.id}`} className="block">
        <div className="relative aspect-[2/3] overflow-hidden rounded-2xl bg-ink-800 ring-1 ring-white/[0.08] transition duration-500 group-hover:-translate-y-1.5 group-hover:shadow-[0_25px_50px_-15px_rgba(229,9,20,.45)] group-hover:ring-brand-500/40">
          <img src={movie.poster_url} alt={`${movie.title} poster`} loading="lazy" className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.07]" />
          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/10 to-transparent opacity-70 transition group-hover:opacity-95" />
          <div className="absolute left-3 top-3 flex gap-1.5">
            <RatingPill movie={movie} />
            <span className="badge bg-black/60 text-zinc-200 backdrop-blur">{movie.certificate}</span>
          </div>
          {rank && (
            <span className="pointer-events-none absolute -bottom-6 -left-2 font-display text-[7rem] font-extrabold leading-none text-transparent [-webkit-text-stroke:2px_rgba(255,255,255,.35)]">
              {rank}
            </span>
          )}
          <div className="absolute inset-x-3 bottom-3 translate-y-4 opacity-0 transition duration-500 group-hover:translate-y-0 group-hover:opacity-100">
            <button
              onClick={(e) => {
                e.preventDefault();
                nav(soon ? `/movie/${movie.id}` : `/movie/${movie.id}/book`);
              }}
              className="btn-primary w-full py-2.5"
            >
              {soon ? <CalendarDays className="h-4 w-4" /> : <Ticket className="h-4 w-4" />}
              {soon ? 'View details' : 'Book Now'}
            </button>
          </div>
        </div>
      </Link>
      <button
        onClick={() => toggleFavorite(movie)}
        className={cx(
          'absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full backdrop-blur-md transition active:scale-90',
          fav ? 'bg-brand-500 text-white shadow-glow' : 'bg-black/50 text-white/80 hover:bg-black/70 hover:text-white',
        )}
        aria-label={fav ? 'Remove from favourites' : 'Add to favourites'}
      >
        <Heart className={cx('h-4 w-4 transition', fav && 'fill-white')} />
      </button>
      <div className="mt-3 px-0.5">
        <Link to={`/movie/${movie.id}`} className="line-clamp-1 font-display text-base font-bold text-white transition hover:text-brand-300">
          {movie.title}
        </Link>
        <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-500">
          <span className="truncate">{movie.genres.slice(0, 2).join(' • ')}</span>
          <span className="text-zinc-700">|</span>
          {soon ? (
            <span className="shrink-0 text-sky-300/80">{formatDate(movie.release_date, { day: 'numeric', month: 'short' })}</span>
          ) : (
            <span className="flex shrink-0 items-center gap-1"><Clock className="h-3 w-3" />{durationLabel(movie.duration)}</span>
          )}
        </p>
        <p className="mt-0.5 text-xs text-zinc-600">{movie.language}</p>
      </div>
    </motion.div>
  );
}
