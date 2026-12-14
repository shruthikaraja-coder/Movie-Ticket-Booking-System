import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MOVIES } from '../data/seed';
import Logo from './Logo';

const posters = MOVIES.map((m) => `/images/posters/${m.id}.jpg`);
const col = (offset) => [...posters.slice(offset), ...posters.slice(0, offset)];

export default function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden overflow-hidden bg-black lg:block">
        <div className="absolute inset-0 flex -rotate-6 scale-125 gap-4 opacity-60">
          {[0, 4, 8, 2].map((o, i) => (
            <div key={i} className="flex-1 overflow-hidden">
              <div className="flex flex-col gap-4" style={{ animation: `marquee-y ${50 + i * 8}s linear infinite ${i % 2 ? 'reverse' : ''}` }}>
                {[...col(o), ...col(o)].map((p, j) => <img key={j} src={p} alt="" className="w-full rounded-xl" />)}
              </div>
            </div>
          ))}
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-black/40 via-black/60 to-ink-900" />
        <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-black/60" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <Link to="/"><Logo /></Link>
          <div>
            <h2 className="font-display text-5xl font-extrabold leading-tight">
              Movies.<br />Moments.<br /><span className="text-gradient-brand">Memories.</span>
            </h2>
            <p className="mt-4 max-w-sm text-zinc-400">Your front-row seat to every blockbuster in Chennai. Book in seconds, skip the queue.</p>
          </div>
        </div>
      </div>
      <div className="relative flex items-center justify-center px-4 py-24 sm:px-8">
        <div className="pointer-events-none absolute right-0 top-0 h-96 w-96 rounded-full bg-brand-600/15 blur-[100px]" />
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }} className="relative w-full max-w-md">
          <Link to="/" className="mb-10 inline-block lg:hidden"><Logo /></Link>
          <h1 className="font-display text-3xl font-extrabold">{title}</h1>
          {subtitle && <p className="mt-2 text-sm text-zinc-400">{subtitle}</p>}
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-8 text-center text-sm text-zinc-400">{footer}</div>}
        </motion.div>
      </div>
    </div>
  );
}
