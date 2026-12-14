import { Link } from 'react-router-dom';
import { Clapperboard } from 'lucide-react';
import Page from '../components/Page';

export default function NotFound() {
  return (
    <Page className="container-x flex min-h-[80vh] flex-col items-center justify-center pt-20 text-center">
      <Clapperboard className="h-16 w-16 animate-float text-brand-400" />
      <p className="mt-6 font-display text-8xl font-extrabold text-gradient">404</p>
      <h1 className="mt-2 text-2xl font-bold">This scene didn’t make the final cut</h1>
      <p className="mt-2 max-w-md text-sm text-zinc-400">The page you’re looking for doesn’t exist or has moved.</p>
      <div className="mt-8 flex gap-3">
        <Link to="/" className="btn-primary">Back to home</Link>
        <Link to="/movies" className="btn-ghost">Browse movies</Link>
      </div>
    </Page>
  );
}
