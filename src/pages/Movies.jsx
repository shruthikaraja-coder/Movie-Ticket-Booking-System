import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Search, SlidersHorizontal, X, Film } from 'lucide-react';
import Page from '../components/Page';
import MovieCard from '../components/MovieCard';
import MovieRow from '../components/MovieRow';
import { EmptyState, ErrorState, PosterSkeleton, cx } from '../components/UI';
import { api } from '../lib/api';
import { useAsync } from '../hooks/useAsync';
import { recent } from '../lib/storage';

const TABS = [
  { key: 'all', label: 'All Movies' },
  { key: 'now_showing', label: 'Now Showing' },
  { key: 'coming_soon', label: 'Coming Soon' },
];
const SORTS = {
  popularity: { label: 'Popularity', fn: (a, b) => b.popularity - a.popularity },
  release_new: { label: 'Release date (newest)', fn: (a, b) => (b.release_date || '').localeCompare(a.release_date || '') },
  release_old: { label: 'Release date (oldest)', fn: (a, b) => (a.release_date || '').localeCompare(b.release_date || '') },
  rating: { label: 'Rating', fn: (a, b) => b.rating - a.rating },
  title: { label: 'Title A–Z', fn: (a, b) => a.title.localeCompare(b.title) },
};

export default function Movies() {
  const [params, setParams] = useSearchParams();
  const { data: movies, loading, error, reload } = useAsync(() => api.movies.list(), []);
  const [showFilters, setShowFilters] = useState(false);
  const q = params.get('q') || '';
  const tab = params.get('tab') || 'all';
  const genres = params.getAll('genre');
  const language = params.get('lang') || '';
  const minRating = Number(params.get('rating') || 0);
  const sort = params.get('sort') || 'popularity';

  const set = (key, value) => {
    const p = new URLSearchParams(params);
    p.delete(key);
    [].concat(value).filter((v) => v !== '' && v != null && v !== 0).forEach((v) => p.append(key, v));
    setParams(p, { replace: true });
  };

  const allGenres = useMemo(() => [...new Set((movies || []).flatMap((m) => m.genres))].sort(), [movies]);
  const allLangs = useMemo(() => [...new Set((movies || []).map((m) => m.language))].sort(), [movies]);

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (movies || [])
      .filter((m) => tab === 'all' || m.status === tab)
      .filter((m) => !s || [m.title, m.director, m.language, ...(m.genres || []), ...(m.cast || []).map((c) => c.name)].join(' ').toLowerCase().includes(s))
      .filter((m) => !genres.length || genres.some((g) => m.genres.includes(g)))
      .filter((m) => !language || m.language === language)
      .filter((m) => !minRating || m.rating >= minRating)
      .sort(SORTS[sort]?.fn || SORTS.popularity.fn);
  }, [movies, q, tab, genres, language, minRating, sort]);

  const counts = useMemo(() => ({
    all: movies?.length || 0,
    now_showing: movies?.filter((m) => m.status === 'now_showing').length || 0,
    coming_soon: movies?.filter((m) => m.status === 'coming_soon').length || 0,
  }), [movies]);

  const recentList = useMemo(() => recent.get().map((id) => movies?.find((m) => m.id === id)).filter(Boolean), [movies]);
  const activeFilters = genres.length + (language ? 1 : 0) + (minRating ? 1 : 0);

  return (
    <Page className="pt-28">
      <div className="container-x">
        <div className="mb-8">
          <p className="eyebrow mb-2">Discover</p>
          <h1 className="font-display text-4xl font-extrabold sm:text-5xl">Movies in Chennai</h1>
          <p className="mt-2 text-sm text-zinc-400">Search, filter and book from {counts.now_showing} films now showing and {counts.coming_soon} coming soon.</p>
        </div>

        {/* Tabs + search */}
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="glass inline-flex w-max rounded-full p-1">
            {TABS.map((t) => (
              <button key={t.key} onClick={() => set('tab', t.key === 'all' ? '' : t.key)} className={cx('relative rounded-full px-4 py-2 text-sm font-semibold transition', tab === t.key ? 'text-white' : 'text-zinc-400 hover:text-white')}>
                {tab === t.key && <motion.span layoutId="tab-pill" className="absolute inset-0 rounded-full bg-brand-500 shadow-glow" transition={{ type: 'spring', damping: 30, stiffness: 400 }} />}
                <span className="relative">{t.label} <span className="ml-1 text-xs opacity-60">{counts[t.key]}</span></span>
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <div className="relative flex-1 lg:w-80">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input value={q} onChange={(e) => set('q', e.target.value)} placeholder="Search by title, cast, director…" className="input pl-10" />
              {q && (
                <button onClick={() => set('q', '')} className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white" aria-label="Clear search"><X className="h-4 w-4" /></button>
              )}
            </div>
            <button onClick={() => setShowFilters((s) => !s)} className={cx('btn-ghost', showFilters && 'border-brand-500/50')}>
              <SlidersHorizontal className="h-4 w-4" /> Filters {activeFilters > 0 && <span className="grid h-5 w-5 place-items-center rounded-full bg-brand-500 text-[10px]">{activeFilters}</span>}
            </button>
          </div>
        </div>

        {/* Filters panel */}
        <motion.div initial={false} animate={{ height: showFilters ? 'auto' : 0, opacity: showFilters ? 1 : 0 }} className="overflow-hidden">
          <div className="card mt-4 grid gap-6 p-5 md:grid-cols-[2fr_1fr_1fr_1fr]">
            <div>
              <p className="label">Genre</p>
              <div className="flex flex-wrap gap-2">
                {allGenres.map((g) => {
                  const on = genres.includes(g);
                  return (
                    <button key={g} onClick={() => set('genre', on ? genres.filter((x) => x !== g) : [...genres, g])} className={cx('chip transition hover:border-white/25', on && 'chip-active')}>{g}</button>
                  );
                })}
              </div>
            </div>
            <div>
              <label className="label" htmlFor="f-lang">Language</label>
              <select id="f-lang" value={language} onChange={(e) => set('lang', e.target.value)} className="input py-2.5">
                <option value="">All languages</option>
                {allLangs.map((l) => <option key={l}>{l}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="f-rating">Rating</label>
              <select id="f-rating" value={minRating} onChange={(e) => set('rating', Number(e.target.value))} className="input py-2.5">
                <option value={0}>Any rating</option>
                <option value={7}>7.0+</option>
                <option value={8}>8.0+</option>
                <option value={8.5}>8.5+</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="f-sort">Sort by</label>
              <select id="f-sort" value={sort} onChange={(e) => set('sort', e.target.value === 'popularity' ? '' : e.target.value)} className="input py-2.5">
                {Object.entries(SORTS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            </div>
            {activeFilters > 0 && (
              <button onClick={() => setParams(new URLSearchParams(tab !== 'all' ? { tab } : {}), { replace: true })} className="text-left text-xs font-semibold text-brand-300 hover:text-brand-200 md:col-span-4">
                Clear all filters
              </button>
            )}
          </div>
        </motion.div>

        {/* Grid */}
        <div className="mt-8">
          {error ? (
            <ErrorState error={error} onRetry={reload} />
          ) : loading ? (
            <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {Array.from({ length: 10 }).map((_, i) => <PosterSkeleton key={i} />)}
            </div>
          ) : list.length === 0 ? (
            <EmptyState icon={Film} title="No movies found" text="We couldn’t find anything matching your search and filters. Try something else." action={<button className="btn-ghost" onClick={() => setParams(new URLSearchParams(), { replace: true })}>Reset search</button>} />
          ) : (
            <>
              <p className="mb-4 text-xs text-zinc-500">{list.length} movie{list.length !== 1 && 's'}</p>
              <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {list.map((m, i) => <MovieCard key={m.id} movie={m} index={i} />)}
              </div>
            </>
          )}
        </div>
      </div>
      {recentList.length > 0 && <MovieRow eyebrow="Your history" title="Recently Viewed" movies={recentList} />}
    </Page>
  );
}
