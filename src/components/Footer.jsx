import { Link } from 'react-router-dom';
import { Camera, PlayCircle, AtSign, Globe, Mail, Phone, MapPin } from 'lucide-react';
import Logo from './Logo';
import { isDemo } from '../lib/api';

const COLS = [
  { title: 'Discover', links: [['Now Showing', '/movies?tab=now_showing'], ['Coming Soon', '/movies?tab=coming_soon'], ['All Movies', '/movies'], ['Favorites', '/favorites']] },
  { title: 'Account', links: [['My Bookings', '/bookings'], ['Profile', '/profile'], ['Sign in', '/login'], ['Create account', '/register']] },
  { title: 'Cinemas', links: [['ShruthiFlix Grand', '/movies'], ['ShruthiFlix Luxe', '/movies'], ['Starlight Cinemas', '/movies'], ['Admin Portal', '/admin/login']] },
];

export default function Footer() {
  return (
    <footer className="relative mt-24 overflow-hidden border-t border-white/[0.06] bg-ink-950">
      <div className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[60rem] -translate-x-1/2 rounded-full bg-brand-600/10 blur-3xl" />
      <div className="container-x relative grid gap-12 py-16 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div>
          <Logo />
          <p className="mt-4 font-display text-2xl font-bold text-white">
            Movies. Moments. <span className="text-gradient-brand">Memories.</span>
          </p>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-zinc-500">
            Book the best seats at premium cinemas across Chennai in seconds — with live seat maps, instant e-tickets and zero queues.
          </p>
          <div className="mt-6 flex gap-2">
            {[Camera, PlayCircle, AtSign, Globe].map((I, i) => (
              <a key={i} href="#" onClick={(e) => e.preventDefault()} className="grid h-10 w-10 place-items-center rounded-full border border-white/10 text-zinc-400 transition hover:border-brand-500/60 hover:bg-brand-500/10 hover:text-white" aria-label="Social link">
                <I className="h-4 w-4" />
              </a>
            ))}
          </div>
        </div>
        {COLS.map((c) => (
          <div key={c.title}>
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.2em] text-zinc-500">{c.title}</p>
            <ul className="space-y-2.5">
              {c.links.map(([l, to]) => (
                <li key={l}>
                  <Link to={to} className="text-sm text-zinc-400 transition hover:text-white">{l}</Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="container-x relative grid gap-4 border-t border-white/[0.06] py-6 text-xs text-zinc-500 md:grid-cols-3">
        <span className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5" /> Chennai, Tamil Nadu, India</span>
        <span className="flex items-center gap-2"><Mail className="h-3.5 w-3.5" /> support@shruthiflix.com <Phone className="ml-3 h-3.5 w-3.5" /> 1800-200-FLIX</span>
        <span className="md:text-right">© {new Date().getFullYear()} ShruthiFlix. A college project{isDemo ? ' · Demo mode' : ''} · Payments are simulated.</span>
      </div>
    </footer>
  );
}
