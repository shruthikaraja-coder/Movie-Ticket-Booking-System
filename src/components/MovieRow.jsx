import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';
import MovieCard from './MovieCard';
import { PosterSkeleton } from './UI';

export default function MovieRow({ eyebrow, title, movies, loading, link, ranked }) {
  const ref = useRef();
  const scroll = (dir) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth' });
  if (!loading && !movies?.length) return null;
  return (
    <section className="container-x mt-16">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
          <h2 className="section-title">{title}</h2>
        </div>
        <div className="flex items-center gap-2">
          {link && (
            <Link to={link} className="group mr-2 hidden items-center gap-1 text-sm font-semibold text-zinc-400 transition hover:text-white sm:flex">
              View all <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </Link>
          )}
          <button onClick={() => scroll(-1)} className="grid h-10 w-10 place-items-center rounded-full border border-white/10 text-zinc-300 transition hover:border-white/30 hover:bg-white/5" aria-label="Scroll left">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button onClick={() => scroll(1)} className="grid h-10 w-10 place-items-center rounded-full border border-white/10 text-zinc-300 transition hover:border-white/30 hover:bg-white/5" aria-label="Scroll right">
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>
      <div ref={ref} className="hide-scrollbar -mx-4 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pb-4 pt-2 sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
        {loading
          ? Array.from({ length: 6 }).map((_, i) => <PosterSkeleton key={i} className="w-[44%] shrink-0 sm:w-[30%] md:w-[23%] lg:w-[18%]" />)
          : movies.map((m, i) => (
              <div key={m.id} className={`${ranked ? 'pl-8' : ''} w-[44%] shrink-0 snap-start sm:w-[30%] md:w-[23%] lg:w-[18%]`}>
                <MovieCard movie={m} index={i} rank={ranked ? i + 1 : undefined} />
              </div>
            ))}
      </div>
    </section>
  );
}
