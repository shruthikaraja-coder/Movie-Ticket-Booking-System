import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { LayoutDashboard, Film, Building2, CalendarClock, Ticket, Users, LogOut, ExternalLink, Menu, X } from 'lucide-react';
import Logo from '../../components/Logo';
import { Avatar, cx } from '../../components/UI';
import { useAuth } from '../../context/AuthContext';
import { isDemo } from '../../lib/api';

const NAV = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admin/movies', label: 'Movies', icon: Film },
  { to: '/admin/cinemas', label: 'Cinemas & Screens', icon: Building2 },
  { to: '/admin/shows', label: 'Shows & Pricing', icon: CalendarClock },
  { to: '/admin/bookings', label: 'Bookings', icon: Ticket },
  { to: '/admin/customers', label: 'Customers', icon: Users },
];

function Sidebar({ onNav }) {
  const { user, signOut } = useAuth();
  const nav = useNavigate();
  return (
    <div className="flex h-full flex-col">
      <Link to="/admin" className="flex items-center gap-2 px-2" onClick={onNav}>
        <Logo />
        <span className="badge bg-violet-500/20 text-violet-300">Admin</span>
      </Link>
      <nav className="mt-10 flex flex-col gap-1">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.end} onClick={onNav} className={({ isActive }) => cx('relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition', isActive ? 'text-white' : 'text-zinc-400 hover:bg-white/[0.04] hover:text-white')}>
            {({ isActive }) => (
              <>
                {isActive && <motion.span layoutId="admin-nav" className="absolute inset-0 rounded-xl bg-gradient-to-r from-brand-500/25 to-brand-500/5 ring-1 ring-brand-500/30" />}
                <n.icon className="relative h-4 w-4" />
                <span className="relative">{n.label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>
      <div className="mt-auto space-y-3">
        <Link to="/" className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-zinc-400 hover:bg-white/[0.04] hover:text-white"><ExternalLink className="h-4 w-4" /> View website</Link>
        <div className="flex items-center gap-3 rounded-2xl border border-white/5 bg-white/[0.03] p-3">
          <Avatar name={user?.name || user?.email} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-white">{user?.name}</p>
            <p className="truncate text-[11px] text-zinc-500">{user?.email}</p>
          </div>
          <button onClick={async () => { await signOut(); nav('/admin/login'); }} className="rounded-lg p-2 text-zinc-400 hover:bg-white/10 hover:text-white" aria-label="Sign out"><LogOut className="h-4 w-4" /></button>
        </div>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen lg:pl-72">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 border-r border-white/5 bg-ink-950/80 p-5 backdrop-blur-2xl lg:block">
        <Sidebar />
      </aside>
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/5 bg-ink-900/80 px-4 py-3 backdrop-blur-2xl lg:hidden">
        <Logo />
        <button onClick={() => setOpen(true)} className="rounded-lg p-2 hover:bg-white/10" aria-label="Open admin menu"><Menu className="h-5 w-5" /></button>
      </header>
      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-black/70" onClick={() => setOpen(false)} />
            <motion.aside initial={{ x: '-100%' }} animate={{ x: 0 }} exit={{ x: '-100%' }} transition={{ type: 'spring', damping: 30 }} className="absolute inset-y-0 left-0 w-72 border-r border-white/5 bg-ink-950 p-5">
              <button onClick={() => setOpen(false)} className="absolute right-3 top-3 rounded-lg p-2 hover:bg-white/10" aria-label="Close"><X className="h-5 w-5" /></button>
              <Sidebar onNav={() => setOpen(false)} />
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>
      <main className="p-4 sm:p-6 lg:p-10">
        {isDemo && <div className="mb-6 rounded-xl border border-gold-400/20 bg-gold-400/[0.06] px-4 py-2.5 text-xs text-gold-200">Demo mode · changes are saved in this browser. Connect Supabase (see README) for a shared cloud database.</div>}
        <Outlet />
      </main>
    </div>
  );
}

export function AdminHeader({ title, text, children }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="font-display text-3xl font-extrabold">{title}</h1>
        {text && <p className="mt-1 text-sm text-zinc-400">{text}</p>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}
