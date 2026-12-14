import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Eye, EyeOff, Mail, Lock, User, Phone, ArrowRight, Sparkles, KeyRound, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import AuthLayout from '../components/AuthLayout';
import { Spinner, cx } from '../components/UI';
import { useAuth } from '../context/AuthContext';
import { api, isDemo } from '../lib/api';
import { errMsg } from '../lib/format';

export function Input({ icon: Icon, error, type = 'text', ...props }) {
  const [show, setShow] = useState(false);
  const isPw = type === 'password';
  return (
    <div>
      <div className="relative">
        {Icon && <Icon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />}
        <input type={isPw && show ? 'text' : type} className={cx('input', Icon && 'pl-11', isPw && 'pr-11', error && 'border-red-500/60')} {...props} />
        {isPw && (
          <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-white" aria-label={show ? 'Hide password' : 'Show password'}>
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
      </div>
      {error && <p className="mt-1.5 text-xs text-red-400">{error}</p>}
    </div>
  );
}

const strength = (pw) => [/.{8,}/, /[A-Z]/, /[a-z]/, /\d/, /[^\w]/].filter((r) => r.test(pw)).length;

function DemoAccounts({ onPick, adminOnly }) {
  if (!isDemo) return null;
  const accts = [
    ...(adminOnly ? [] : [{ l: 'Customer', e: 'demo@shruthiflix.com', p: 'Demo@123' }]),
    { l: 'Admin', e: 'admin@shruthiflix.com', p: 'Admin@123' },
  ];
  return (
    <div className="mb-6 rounded-2xl border border-gold-400/20 bg-gold-400/[0.06] p-4">
      <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-gold-300"><Sparkles className="h-3.5 w-3.5" /> Demo accounts</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {accts.map((a) => (
          <button key={a.l} type="button" onClick={() => onPick(a.e, a.p)} className="rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-left text-xs transition hover:border-gold-400/40">
            <span className="block font-bold text-white">{a.l}</span>
            <span className="font-mono text-zinc-400">{a.e}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function Login({ admin = false }) {
  const { signIn, signOut } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [form, setForm] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    if (!form.email || !form.password) return setErr('Please enter your email and password.');
    setBusy(true);
    try {
      const u = await signIn(form);
      if (admin && u?.role !== 'admin') {
        await signOut();
        throw new Error('This account does not have admin access.');
      }
      toast.success(`Welcome back${u?.name ? ', ' + u.name.split(' ')[0] : ''}!`);
      nav(admin ? loc.state?.from || '/admin' : loc.state?.from || '/', { replace: true });
    } catch (e2) {
      setErr(errMsg(e2));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      title={admin ? 'Admin sign in' : 'Welcome back'}
      subtitle={admin ? 'Manage movies, cinemas, shows and bookings.' : 'Sign in to book tickets, save favourites and view your bookings.'}
      footer={admin ? <Link to="/login" className="text-brand-300 hover:text-brand-200">← Customer sign in</Link> : <>New to ShruthiFlix? <Link to="/register" state={loc.state} className="font-semibold text-brand-300 hover:text-brand-200">Create an account</Link></>}
    >
      <DemoAccounts adminOnly={admin} onPick={(email, password) => setForm({ email, password })} />
      {admin && <div className="mb-6 flex items-center gap-3 rounded-2xl border border-violet-500/20 bg-violet-500/[0.07] p-4 text-sm text-violet-200"><ShieldCheck className="h-5 w-5" /> Restricted area — admin accounts only.</div>}
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div><label className="label" htmlFor="email">Email</label><Input id="email" icon={Mail} type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@example.com" /></div>
        <div>
          <div className="flex items-center justify-between"><label className="label" htmlFor="pw">Password</label>{!admin && <Link to="/forgot-password" className="mb-1.5 text-xs font-semibold text-brand-300 hover:text-brand-200">Forgot password?</Link>}</div>
          <Input id="pw" icon={Lock} type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="••••••••" />
        </div>
        {err && <p className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200">{err}</p>}
        <button disabled={busy} className="btn-primary w-full py-3.5 text-base">{busy ? <Spinner className="h-4 w-4 text-white" /> : <ArrowRight className="h-4 w-4" />} Sign in</button>
      </form>
    </AuthLayout>
  );
}

export function Register() {
  const { signUp } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const s = strength(form.password);
  const set = (k) => (e) => {
    setForm({ ...form, [k]: e.target.value });
    setErrors({ ...errors, [k]: undefined });
  };

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (form.name.trim().length < 2) er.name = 'Please enter your full name';
    if (!/^\S+@\S+\.\S+$/.test(form.email)) er.email = 'Enter a valid email address';
    if (form.phone && !/^[6-9]\d{9}$/.test(form.phone)) er.phone = 'Enter a valid 10-digit mobile number';
    if (s < 3 || form.password.length < 8) er.password = 'Use 8+ characters with upper & lower case letters and a number';
    if (form.password !== form.confirm) er.confirm = 'Passwords do not match';
    setErrors(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      const r = await signUp({ name: form.name.trim(), email: form.email.trim(), phone: form.phone, password: form.password });
      if (r.needsConfirmation) setSent(true);
      else {
        toast.success('Account created! 🎉', { description: 'Welcome to ShruthiFlix.' });
        nav(loc.state?.from || '/', { replace: true });
      }
    } catch (e2) {
      toast.error(errMsg(e2));
    } finally {
      setBusy(false);
    }
  };

  if (sent)
    return (
      <AuthLayout title="Check your inbox" subtitle={`We sent a confirmation link to ${form.email}. Click it to activate your account, then sign in.`} footer={<Link to="/login" className="font-semibold text-brand-300">Go to sign in</Link>}>
        <Mail className="h-16 w-16 text-brand-400" />
      </AuthLayout>
    );

  return (
    <AuthLayout title="Create your account" subtitle="Join ShruthiFlix in seconds. It’s free." footer={<>Already have an account? <Link to="/login" state={loc.state} className="font-semibold text-brand-300 hover:text-brand-200">Sign in</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div><label className="label" htmlFor="name">Full name</label><Input id="name" icon={User} value={form.name} onChange={set('name')} error={errors.name} placeholder="Shruthi R" autoComplete="name" /></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label" htmlFor="remail">Email</label><Input id="remail" icon={Mail} type="email" value={form.email} onChange={set('email')} error={errors.email} placeholder="you@example.com" autoComplete="email" /></div>
          <div><label className="label" htmlFor="phone">Mobile (optional)</label><Input id="phone" icon={Phone} value={form.phone} onChange={(e) => set('phone')({ target: { value: e.target.value.replace(/\D/g, '').slice(0, 10) } })} error={errors.phone} placeholder="9876543210" inputMode="tel" /></div>
        </div>
        <div>
          <label className="label" htmlFor="rpw">Password</label>
          <Input id="rpw" icon={Lock} type="password" value={form.password} onChange={set('password')} error={errors.password} placeholder="At least 8 characters" autoComplete="new-password" />
          <div className="mt-2 flex gap-1">
            {[1, 2, 3, 4, 5].map((i) => <span key={i} className={cx('h-1 flex-1 rounded-full transition', i <= s ? (s < 3 ? 'bg-red-500' : s < 5 ? 'bg-amber-400' : 'bg-emerald-400') : 'bg-white/10')} />)}
          </div>
        </div>
        <div><label className="label" htmlFor="rpw2">Confirm password</label><Input id="rpw2" icon={Lock} type="password" value={form.confirm} onChange={set('confirm')} error={errors.confirm} placeholder="Repeat password" autoComplete="new-password" /></div>
        <button disabled={busy} className="btn-primary w-full py-3.5 text-base">{busy ? <Spinner className="h-4 w-4 text-white" /> : <Sparkles className="h-4 w-4" />} Create account</button>
      </form>
    </AuthLayout>
  );
}

export function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    if (!/^\S+@\S+\.\S+$/.test(email)) return toast.error('Enter a valid email address');
    setBusy(true);
    try {
      setDone(await api.auth.resetPassword(email.trim()));
    } catch (e2) {
      toast.error(errMsg(e2));
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthLayout title="Forgot password?" subtitle="Enter your email and we’ll send you a link to reset your password." footer={<Link to="/login" className="font-semibold text-brand-300">← Back to sign in</Link>}>
      {done ? (
        <div className="card p-6">
          <Mail className="h-10 w-10 text-brand-400" />
          <p className="mt-4 font-semibold text-white">Check your email</p>
          <p className="mt-1 text-sm text-zinc-400">If an account exists for {email}, a password reset link is on its way.</p>
          {done.demoLink && (
            <div className="mt-5 rounded-xl border border-gold-400/20 bg-gold-400/[0.06] p-4 text-sm">
              <p className="text-xs font-bold uppercase tracking-widest text-gold-300">Demo mode</p>
              <p className="mt-1 text-zinc-400">Email isn’t sent offline — use this simulated link:</p>
              <Link to={done.demoLink} className="btn-primary btn-sm mt-3">Open reset link</Link>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div><label className="label" htmlFor="femail">Email</label><Input id="femail" icon={Mail} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" /></div>
          <button disabled={busy} className="btn-primary w-full py-3.5">{busy ? <Spinner className="h-4 w-4 text-white" /> : <KeyRound className="h-4 w-4" />} Send reset link</button>
        </form>
      )}
    </AuthLayout>
  );
}

export function ResetPassword() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { refresh } = useAuth();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (strength(pw) < 3 || pw.length < 8) return toast.error('Use 8+ characters with upper & lower case letters and a number');
    if (pw !== pw2) return toast.error('Passwords do not match');
    setBusy(true);
    try {
      await api.auth.updatePassword(pw, params.get('token'));
      await refresh();
      toast.success('Password updated', { description: 'You are now signed in.' });
      nav('/', { replace: true });
    } catch (e2) {
      toast.error(errMsg(e2));
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthLayout title="Set a new password" subtitle="Choose a strong password you haven’t used before.">
      <form onSubmit={submit} className="space-y-4">
        <div><label className="label" htmlFor="np">New password</label><Input id="np" icon={Lock} type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></div>
        <div><label className="label" htmlFor="np2">Confirm password</label><Input id="np2" icon={Lock} type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" /></div>
        <button disabled={busy} className="btn-primary w-full py-3.5">{busy && <Spinner className="h-4 w-4 text-white" />} Update password</button>
      </form>
    </AuthLayout>
  );
}
