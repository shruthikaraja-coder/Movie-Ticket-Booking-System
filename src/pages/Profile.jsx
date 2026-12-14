import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { User, Phone, MapPin, Mail, Lock, LogOut, Ticket, Heart, LayoutDashboard, RotateCcw, Save } from 'lucide-react';
import { toast } from 'sonner';
import Page from '../components/Page';
import { Avatar, ConfirmDialog, Spinner, StatusBadge } from '../components/UI';
import { Input } from './Auth';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { api, isDemo } from '../lib/api';
import { useAsync } from '../hooks/useAsync';
import { errMsg, formatDate, formatINR } from '../lib/format';
import { recent } from '../lib/storage';

export default function Profile() {
  const { user, updateProfile, signOut, isAdmin } = useAuth();
  const { favIds } = useApp();
  const nav = useNavigate();
  const { data: bookings } = useAsync(() => api.bookings.mine(), []);
  const [form, setForm] = useState({ name: user.name || '', phone: user.phone || '', city: user.city || 'Chennai' });
  const [pw, setPw] = useState({ next: '', confirm: '' });
  const [busy, setBusy] = useState('');
  const [resetOpen, setResetOpen] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    if (form.name.trim().length < 2) return toast.error('Name is too short');
    if (form.phone && !/^[6-9]\d{9}$/.test(form.phone)) return toast.error('Enter a valid 10-digit mobile number');
    setBusy('profile');
    try {
      await updateProfile({ ...form, name: form.name.trim() });
      toast.success('Profile updated');
    } catch (e2) {
      toast.error(errMsg(e2));
    } finally {
      setBusy('');
    }
  };
  const changePw = async (e) => {
    e.preventDefault();
    if (pw.next.length < 8 || !/[A-Z]/.test(pw.next) || !/\d/.test(pw.next)) return toast.error('Use 8+ characters including an uppercase letter and a number');
    if (pw.next !== pw.confirm) return toast.error('Passwords do not match');
    setBusy('pw');
    try {
      await api.auth.updatePassword(pw.next);
      setPw({ next: '', confirm: '' });
      toast.success('Password changed');
    } catch (e2) {
      toast.error(errMsg(e2));
    } finally {
      setBusy('');
    }
  };

  const confirmed = (bookings || []).filter((b) => b.status !== 'cancelled');
  return (
    <Page className="container-x pb-10 pt-28">
      <div className="relative mb-8 overflow-hidden rounded-3xl border border-white/10 p-8">
        <div className="absolute inset-0 bg-gradient-to-br from-brand-600/25 via-ink-850 to-ink-850" />
        <div className="relative flex flex-col items-start gap-6 sm:flex-row sm:items-center">
          <Avatar name={user.name || user.email} className="h-20 w-20 text-2xl" />
          <div className="flex-1">
            <div className="flex items-center gap-3"><h1 className="font-display text-3xl font-extrabold">{user.name || 'Movie lover'}</h1><StatusBadge status={user.role} /></div>
            <p className="mt-1 text-sm text-zinc-400">{user.email}{user.created_at && ` · Member since ${formatDate(user.created_at, { month: 'long', year: 'numeric' })}`}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {isAdmin && <Link to="/admin" className="btn-ghost"><LayoutDashboard className="h-4 w-4" /> Admin</Link>}
            <button onClick={async () => { await signOut(); nav('/'); toast.success('Signed out'); }} className="btn-danger"><LogOut className="h-4 w-4" /> Sign out</button>
          </div>
        </div>
        <div className="relative mt-8 grid grid-cols-3 gap-3">
          {[
            { i: Ticket, l: 'Bookings', v: confirmed.length, to: '/bookings' },
            { i: Heart, l: 'Favourites', v: favIds.length, to: '/favorites' },
            { i: Ticket, l: 'Total spent', v: formatINR(confirmed.reduce((s, b) => s + b.total, 0)), to: '/bookings' },
          ].map((s) => (
            <Link key={s.l} to={s.to} className="glass rounded-2xl p-4 transition hover:border-white/20">
              <p className="font-display text-2xl font-bold text-white">{s.v}</p>
              <p className="text-xs text-zinc-400">{s.l}</p>
            </Link>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={save} className="card space-y-4 p-6">
          <h2 className="text-lg font-bold">Personal details</h2>
          <div><label className="label">Email</label><Input icon={Mail} value={user.email} disabled /></div>
          <div><label className="label" htmlFor="pn">Full name</label><Input id="pn" icon={User} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="pp">Mobile</label><Input id="pp" icon={Phone} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} inputMode="tel" /></div>
            <div><label className="label" htmlFor="pc">City</label><Input id="pc" icon={MapPin} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
          </div>
          <button disabled={busy === 'profile'} className="btn-primary">{busy === 'profile' ? <Spinner className="h-4 w-4 text-white" /> : <Save className="h-4 w-4" />} Save changes</button>
        </form>
        <div className="space-y-6">
          <form onSubmit={changePw} className="card space-y-4 p-6">
            <h2 className="text-lg font-bold">Change password</h2>
            <div><label className="label" htmlFor="np">New password</label><Input id="np" icon={Lock} type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} autoComplete="new-password" /></div>
            <div><label className="label" htmlFor="np2">Confirm new password</label><Input id="np2" icon={Lock} type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} autoComplete="new-password" /></div>
            <button disabled={busy === 'pw'} className="btn-ghost">{busy === 'pw' && <Spinner className="h-4 w-4" />} Update password</button>
          </form>
          <div className="card space-y-3 p-6">
            <h2 className="text-lg font-bold">Privacy</h2>
            <button onClick={() => { recent.clear(); toast.success('Viewing history cleared'); }} className="btn-ghost btn-sm">Clear recently viewed</button>
            {isDemo && (
              <>
                <p className="pt-2 text-xs text-zinc-500">Demo mode stores data in this browser. Resetting restores the original catalogue and removes all bookings & accounts you created.</p>
                <button onClick={() => setResetOpen(true)} className="btn-danger btn-sm"><RotateCcw className="h-3.5 w-3.5" /> Reset demo data</button>
              </>
            )}
          </div>
        </div>
      </div>
      <ConfirmDialog open={resetOpen} danger title="Reset all demo data?" text="All bookings, reviews, favourites and new accounts in this browser will be erased." confirmLabel="Reset" onClose={() => setResetOpen(false)} onConfirm={() => { api.resetDemo(); toast.success('Demo data reset'); nav('/'); }} />
    </Page>
  );
}
