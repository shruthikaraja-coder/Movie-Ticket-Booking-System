import { motion, AnimatePresence } from 'framer-motion';
import { Star, X, AlertTriangle, Loader2, Film } from 'lucide-react';
import { useEffect } from 'react';
import clsx from 'clsx';

export const cx = clsx;

export function Spinner({ className = 'h-5 w-5' }) {
  return <Loader2 className={cx('animate-spin text-brand-400', className)} />;
}

export function FullLoader({ label = 'Loading' }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4">
      <div className="relative h-14 w-14">
        <div className="absolute inset-0 rounded-full border-2 border-white/10" />
        <div className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-brand-500" />
        <Film className="absolute inset-0 m-auto h-5 w-5 text-brand-400" />
      </div>
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-zinc-500">{label}</p>
    </div>
  );
}

export function EmptyState({ icon: Icon = Film, title, text, action }) {
  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card flex flex-col items-center px-6 py-16 text-center">
      <div className="relative mb-5">
        <div className="absolute inset-0 rounded-full bg-brand-500/30 blur-2xl" />
        <div className="relative grid h-16 w-16 place-items-center rounded-2xl border border-white/10 bg-gradient-to-b from-white/10 to-white/[0.02]">
          <Icon className="h-7 w-7 text-brand-300" />
        </div>
      </div>
      <h3 className="text-xl font-bold">{title}</h3>
      {text && <p className="mt-2 max-w-md text-sm text-zinc-400">{text}</p>}
      {action && <div className="mt-6">{action}</div>}
    </motion.div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <EmptyState
      icon={AlertTriangle}
      title="Something went wrong"
      text={error?.message || String(error)}
      action={onRetry && <button className="btn-ghost" onClick={() => onRetry()}>Try again</button>}
    />
  );
}

export function PosterSkeleton({ className }) {
  return (
    <div className={className}>
      <div className="skeleton aspect-[2/3] w-full rounded-2xl" />
      <div className="skeleton mt-3 h-4 w-3/4" />
      <div className="skeleton mt-2 h-3 w-1/2" />
    </div>
  );
}

export function Stars({ value = 0, size = 'h-4 w-4', onChange, className }) {
  return (
    <div className={cx('flex items-center gap-0.5', className)}>
      {[1, 2, 3, 4, 5].map((i) => {
        const fill = Math.max(0, Math.min(1, value - (i - 1)));
        const El = onChange ? 'button' : 'span';
        return (
          <El
            key={i}
            type={onChange ? 'button' : undefined}
            onClick={onChange ? () => onChange(i) : undefined}
            className={cx('relative', onChange && 'transition hover:scale-125')}
            aria-label={onChange ? `${i} star${i > 1 ? 's' : ''}` : undefined}
          >
            <Star className={cx(size, 'text-zinc-600')} />
            <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
              <Star className={cx(size, 'fill-gold-400 text-gold-400')} />
            </span>
          </El>
        );
      })}
    </div>
  );
}

export function RatingPill({ movie, className }) {
  if (movie.status === 'coming_soon')
    return <span className={cx('badge bg-sky-500/20 text-sky-300 backdrop-blur', className)}>Soon</span>;
  return (
    <span className={cx('badge bg-black/60 text-white backdrop-blur', className)}>
      <Star className="h-3 w-3 fill-gold-400 text-gold-400" />
      {Number(movie.rating).toFixed(1)}
    </span>
  );
}

export function Modal({ open, onClose, children, className, title, wide }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose?.();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-[80] flex items-end justify-center p-0 sm:items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, y: 40, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.97 }}
            transition={{ type: 'spring', damping: 26, stiffness: 300 }}
            className={cx('glass-strong relative max-h-[92vh] w-full overflow-y-auto rounded-t-3xl sm:rounded-3xl', wide ? 'sm:max-w-4xl' : 'sm:max-w-lg', className)}
          >
            {title && (
              <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/5 bg-ink-850/90 px-6 py-4 backdrop-blur-xl">
                <h3 className="text-lg font-bold">{title}</h3>
                <button onClick={onClose} className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white" aria-label="Close">
                  <X className="h-5 w-5" />
                </button>
              </div>
            )}
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function ConfirmDialog({ open, title, text, confirmLabel = 'Confirm', danger, busy, onConfirm, onClose }) {
  return (
    <Modal open={open} onClose={onClose}>
      <div className="p-6">
        <div className={cx('mb-4 grid h-12 w-12 place-items-center rounded-2xl', danger ? 'bg-red-500/15 text-red-300' : 'bg-brand-500/15 text-brand-300')}>
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h3 className="text-xl font-bold">{title}</h3>
        <p className="mt-2 text-sm text-zinc-400">{text}</p>
        <div className="mt-6 flex justify-end gap-3">
          <button className="btn-ghost" onClick={onClose} disabled={busy}>Keep it</button>
          <button className={danger ? 'btn btn bg-red-600 text-white hover:bg-red-500' : 'btn-primary'} onClick={onConfirm} disabled={busy}>
            {busy && <Spinner className="h-4 w-4 text-white" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function PageHeader({ eyebrow, title, text, children }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="font-display text-3xl font-extrabold sm:text-4xl">{title}</h1>
        {text && <p className="mt-2 max-w-2xl text-sm text-zinc-400">{text}</p>}
      </div>
      {children}
    </div>
  );
}

export function StatusBadge({ status }) {
  const map = {
    confirmed: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
    completed: 'bg-sky-500/15 text-sky-300 ring-sky-500/30',
    cancelled: 'bg-red-500/15 text-red-300 ring-red-500/30',
    paid: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
    success: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
    refunded: 'bg-amber-500/15 text-amber-300 ring-amber-500/30',
    pending: 'bg-zinc-500/15 text-zinc-300 ring-zinc-500/30',
    failed: 'bg-red-500/15 text-red-300 ring-red-500/30',
    active: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
    now_showing: 'bg-brand-500/15 text-brand-300 ring-brand-500/30',
    coming_soon: 'bg-sky-500/15 text-sky-300 ring-sky-500/30',
    admin: 'bg-violet-500/15 text-violet-300 ring-violet-500/30',
    customer: 'bg-zinc-500/15 text-zinc-300 ring-zinc-500/30',
    upcoming: 'bg-sky-500/15 text-sky-300 ring-sky-500/30',
  };
  return <span className={cx('badge ring-1', map[status] || map.pending)}>{String(status).replace('_', ' ')}</span>;
}

export function Avatar({ name, className = 'h-9 w-9 text-sm' }) {
  const letters = (name || 'U').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  return (
    <span className={cx('grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-rose-800 font-bold text-white ring-2 ring-white/10', className)}>
      {letters}
    </span>
  );
}
