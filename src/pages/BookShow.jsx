import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, Globe, Star } from 'lucide-react';
import Page from '../components/Page';
import ShowtimePicker from '../components/ShowtimePicker';
import { ErrorState, FullLoader, EmptyState } from '../components/UI';
import { api } from '../lib/api';
import { useAsync } from '../hooks/useAsync';
import { durationLabel } from '../lib/format';
import Steps from '../components/Steps';

export default function BookShow() {
  const { id } = useParams();
  const { data: movie, loading, error, reload } = useAsync(() => api.movies.get(id), [id]);
  if (loading) return <div className="pt-28"><FullLoader /></div>;
  if (error) return <div className="container-x pt-32"><ErrorState error={error} onRetry={reload} /></div>;
  return (
    <Page className="pt-20">
      <div className="relative overflow-hidden border-b border-white/5">
        <img src={movie.backdrop_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25 blur-sm" />
        <div className="absolute inset-0 bg-gradient-to-r from-ink-900 via-ink-900/90 to-ink-900/60" />
        <div className="container-x relative flex items-center gap-5 py-8">
          <Link to={`/movie/${movie.id}`} className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/10 hover:bg-white/10" aria-label="Back"><ArrowLeft className="h-5 w-5" /></Link>
          <img src={movie.poster_url} alt="" className="h-24 w-16 rounded-lg object-cover ring-1 ring-white/10" />
          <div className="min-w-0">
            <h1 className="truncate font-display text-2xl font-extrabold sm:text-3xl">{movie.title}</h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-zinc-400">
              <span className="flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-gold-400 text-gold-400" />{Number(movie.rating).toFixed(1)}</span>
              <span>{movie.certificate}</span>
              <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{durationLabel(movie.duration)}</span>
              <span className="flex items-center gap-1"><Globe className="h-3.5 w-3.5" />{movie.language}</span>
              <span>{movie.genres.join(', ')}</span>
            </p>
          </div>
          <div className="ml-auto hidden lg:block"><Steps current={0} /></div>
        </div>
      </div>
      <div className="container-x mt-8">
        {movie.status === 'coming_soon' ? (
          <EmptyState title="Bookings open soon" text={`${movie.title} hasn’t released yet. Add it to favourites and we’ll keep it handy for you.`} action={<Link to={`/movie/${movie.id}`} className="btn-ghost">Back to movie</Link>} />
        ) : (
          <ShowtimePicker movieId={movie.id} />
        )}
      </div>
    </Page>
  );
}
