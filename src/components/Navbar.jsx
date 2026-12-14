import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Bell, Heart, LogOut, Menu, Search, Ticket, User, X, LayoutDashboard, Film, Home, CheckCheck, Trash2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { api } from '../lib/api';
import { Avatar, cx, Stars } from './UI';
import Logo from './Logo';
import { durationLabel } from '../lib/format';

const LINKS = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/movies', label: 'Movies', icon: Film },
  { to: '/bookings', label: 'My Bookings', icon: Ticket },
  { to: '/favorites', label: 'Favorites', icon: Heart },
];

function useClickOutside(ref, cb) {
  useEffect(() => {
    const h = (e) => ref.current && !ref.current.contains(e.target) && cb();
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [ref, cb]);
}

function SearchBox({ onDone, autoFocus }) {
  const [q, setQ] = useState('');
  const [movies, setMovies] = useState([]);
  const [open, setOpen] = useState(false);
  const nav = useNavigate();
  const ref = useRef();
  useClickOutside(ref, () => setOpen(false));
  useEffect(() => {
    api.movies.list().then(setMovies).catch(() => {});
  }, []);
  const results = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return [];
    return movies.filter((m) => [m.title, m.language, m.director, ...(m.genres || [])].join(' ').toLowerCase().includes(s)).slice(0, 6);
  }, [q, movies]);
  const go = (path) => {
    setOpen(false);
    setQ('');
    onDone?.();
    nav(path);
  };
  return (
    <div ref={ref} className="relative w-full">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim()) go(`/movies?q=${encodeURIComponent(q.trim())}`);
        }}
      >
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
        <input
          autoFocus={autoFocus}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="Search movies, genres, languages…"
          className="w-full rounded-full border border-white/10 bg-white/[0.05] py-2.5 pl-10 pr-4 text-sm text-white outline-none transition placeholder:text-zinc-500 focus:border-brand-400/60 focus:bg-white/[0.08]"
          aria-label="Search movies"
        />
      </form>
      <AnimatePresence>
        {open && q.trim() && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="glass-strong absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-2xl p-2 shadow-card"
          >
            {results.length ? (
              results.map((m) => (
                <button key={m.id} onClick={() => go(`/movie/${m.id}`)} className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-white/[0.06]">
                  <img src={m.poster_url} alt="" className="h-14 w-10 rounded-md object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">{m.title}</p>
                    <p className="truncate text-xs text-zinc-500">
                      {m.language} • {m.genres.join(', ')} • {durationLabel(m.duration)}
                    </p>
                  </div>
                  {m.status === 'coming_soon' ? <span className="chip">Soon</span> : <Stars value={m.rating / 2} size="h-3 w-3" />}
                </button>
              ))
            ) : (
              <p className="p-4 text-center text-sm text-zinc-500">No movies match “{q}”</p>
            )}
            <button onClick={() => go(`/movies?q=${encodeURIComponent(q.trim())}`)} className="mt-1 w-full rounded-xl px-3 py-2 text-left text-xs font-semibold text-brand-300 hover:bg-white/[0.04]">
              See all results for “{q}” →
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Notifications() {
  const { notifications, unread, markAllRead, clearNotifications, refreshNotifications } = useApp();
  const [open, setOpen] = useState(false);
  const ref = useRef();
  const nav = useNavigate();
  useClickOutside(ref, () => setOpen(false));
  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => {
          setOpen((o) => !o);
          refreshNotifications();
        }}
        className="relative grid h-10 w-10 place-items-center rounded-full text-zinc-300 transition hover:bg-white/10 hover:text-white"
        aria-label="Notifications"
      >
        <Bell className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute right-1.5 top-1.5 grid h-4 min-w-4 place-items-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-white ring-2 ring-ink-900">{unread}</span>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            className="glass-strong absolute right-0 top-full z-50 mt-2 w-[22rem] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl shadow-card"
          >
            <div className="flex items-center justify-between border-b border-white/5 px-4 py-3">
              <p className="text-sm font-bold text-white">Notifications</p>
              <div className="flex gap-1">
                <button onClick={markAllRead} className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white" title="Mark all as read">
                  <CheckCheck className="h-4 w-4" />
                </button>
                <button onClick={clearNotifications} className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white" title="Clear all">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="max-h-96 overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="px-4 py-10 text-center text-sm text-zinc-500">You’re all caught up ✨</p>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n.id}
                    onClick={() => {
                      setOpen(false);
                      if (n.link) nav(n.link);
                    }}
                    className="flex w-full gap-3 border-b border-white/[0.04] px-4 py-3 text-left transition hover:bg-white/[0.04]"
                  >
                    <span className={cx('mt-1.5 h-2 w-2 shrink-0 rounded-full', n.read ? 'bg-zinc-700' : 'bg-brand-500 shadow-[0_0_10px_#e50914]')} />
                    <span>
                      <span className="block text-sm font-semibold text-white">{n.title}</span>
                      <span className="mt-0.5 block text-xs text-zinc-400">{n.body}</span>
                      <span className="mt-1 block text-[10px] uppercase tracking-wider text-zinc-600">{new Date(n.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                    </span>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function ProfileMenu() {
  const { user, isAdmin, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef();
  const nav = useNavigate();
  useClickOutside(ref, () => setOpen(false));
  const items = [
    { to: '/profile', label: 'My Profile', icon: User },
    { to: '/bookings', label: 'My Bookings', icon: Ticket },
    { to: '/favorites', label: 'Favorites', icon: Heart },
    ...(isAdmin ? [{ to: '/admin', label: 'Admin Dashboard', icon: LayoutDashboard }] : []),
  ];
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 rounded-full p-0.5 pr-0.5 transition hover:ring-2 hover:ring-brand-500/40" aria-label="Account menu">
        <Avatar name={user.name || user.email} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            className="glass-strong absolute right-0 top-full z-50 mt-2 w-64 overflow-hidden rounded-2xl p-2 shadow-card"
          >
            <div className="flex items-center gap-3 px-3 py-3">
              <Avatar name={user.name || user.email} className="h-10 w-10 text-sm" />
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-white">{user.name || 'Movie lover'}</p>
                <p className="truncate text-xs text-zinc-500">{user.email}</p>
              </div>
            </div>
            <div className="my-1 h-px bg-white/5" />
            {items.map((it) => (
              <Link key={it.to} to={it.to} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-zinc-300 transition hover:bg-white/[0.06] hover:text-white">
                <it.icon className="h-4 w-4" /> {it.label}
              </Link>
            ))}
            <div className="my-1 h-px bg-white/5" />
            <button
              onClick={async () => {
                setOpen(false);
                await signOut();
                nav('/');
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-red-300 transition hover:bg-red-500/10"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function Navbar() {
  const { user } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [mobile, setMobile] = useState(false);
  const loc = useLocation();
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 24);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  useEffect(() => {
    setMobile(false);
  }, [loc.pathname]);

  return (
    <header className={cx('fixed inset-x-0 top-0 z-50 transition-all duration-500', scrolled ? 'border-b border-white/[0.06] bg-ink-900/75 backdrop-blur-2xl' : 'bg-gradient-to-b from-black/70 to-transparent')}>
      <nav className="container-x flex h-16 items-center gap-4 lg:h-[72px]">
        <Link to="/" className="shrink-0" aria-label="ShruthiFlix home">
          <Logo />
        </Link>
        <div className="ml-6 hidden items-center gap-1 lg:flex">
          {LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) => cx('relative rounded-full px-4 py-2 text-sm font-semibold transition', isActive ? 'text-white' : 'text-zinc-400 hover:text-white')}
            >
              {({ isActive }) => (
                <>
                  {isActive && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-full bg-white/[0.08] ring-1 ring-white/10" transition={{ type: 'spring', damping: 30, stiffness: 400 }} />}
                  <span className="relative">{l.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
        <div className="ml-auto hidden w-72 md:block xl:w-80">
          <SearchBox />
        </div>
        <div className="ml-auto flex items-center gap-1 md:ml-2">
          {user ? (
            <>
              <Notifications />
              <ProfileMenu />
            </>
          ) : (
            <Link to="/login" state={{ from: loc.pathname }} className="btn-primary btn-sm hidden px-4 py-2 sm:inline-flex">
              <User className="h-4 w-4" /> Sign in
            </Link>
          )}
          <button onClick={() => setMobile(true)} className="grid h-10 w-10 place-items-center rounded-full text-zinc-300 hover:bg-white/10 lg:hidden" aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {mobile && (
          <motion.div className="fixed inset-0 z-[70] lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMobile(false)} />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 30, stiffness: 300 }}
              className="glass-strong absolute right-0 top-0 flex h-full w-[85%] max-w-sm flex-col gap-6 p-6"
            >
              <div className="flex items-center justify-between">
                <Logo />
                <button onClick={() => setMobile(false)} className="rounded-full p-2 text-zinc-400 hover:bg-white/10" aria-label="Close menu">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <SearchBox onDone={() => setMobile(false)} />
              <div className="flex flex-col gap-1">
                {LINKS.map((l) => (
                  <NavLink
                    key={l.to}
                    to={l.to}
                    end={l.end}
                    className={({ isActive }) => cx('flex items-center gap-3 rounded-xl px-4 py-3 text-base font-semibold', isActive ? 'bg-brand-500/15 text-white' : 'text-zinc-300 hover:bg-white/5')}
                  >
                    <l.icon className="h-5 w-5" /> {l.label}
                  </NavLink>
                ))}
              </div>
              <div className="mt-auto">
                {user ? (
                  <Link to="/profile" className="btn-ghost w-full">
                    <User className="h-4 w-4" /> {user.name || 'My Profile'}
                  </Link>
                ) : (
                  <Link to="/login" className="btn-primary w-full">
                    Sign in / Register
                  </Link>
                )}
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
