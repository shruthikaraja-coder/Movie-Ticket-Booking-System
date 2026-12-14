import { Modal } from './UI';
import { youtubeId } from '../lib/format';
import { X } from 'lucide-react';

export default function TrailerModal({ open, onClose, movie }) {
  const id = youtubeId(movie?.trailer_url);
  return (
    <Modal open={open} onClose={onClose} wide className="!bg-black sm:!max-w-5xl">
      <div className="flex items-center justify-between px-5 py-3">
        <p className="font-display font-bold text-white">{movie?.title} <span className="font-sans text-sm font-normal text-zinc-500">· Official Trailer</span></p>
        <button onClick={onClose} className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white" aria-label="Close trailer">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="aspect-video w-full bg-black">
        {open && id ? (
          <iframe
            className="h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1`}
            title={`${movie?.title} trailer`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <div className="grid h-full place-items-center text-sm text-zinc-500">Trailer not available yet.</div>
        )}
      </div>
    </Modal>
  );
}
