import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, Smartphone, CreditCard, Landmark, ShieldCheck, Lock, Timer, CheckCircle2, XCircle, MapPin, CalendarDays, Clock, Wallet, QrCode } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { toast } from 'sonner';
import Page from '../components/Page';
import Steps from '../components/Steps';
import { EmptyState, ErrorState, FullLoader, Modal, Spinner, cx } from '../components/UI';
import { api } from '../lib/api';
import { useAsync } from '../hooks/useAsync';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';
import { checkout } from '../lib/storage';
import { computeTotals, formatDate, formatINR, formatTime, CATEGORY_META, CONVENIENCE_FEE_PER_TICKET, priceFor, errMsg } from '../lib/format';

const HOLD_MS = 8 * 60 * 1000;
const METHODS = [
  { key: 'upi', label: 'UPI', icon: Smartphone, hint: 'GPay, PhonePe, Paytm, BHIM' },
  { key: 'debit_card', label: 'Debit Card', icon: CreditCard, hint: 'Visa, Mastercard, RuPay' },
  { key: 'credit_card', label: 'Credit Card', icon: Wallet, hint: 'Visa, Mastercard, Amex' },
  { key: 'netbanking', label: 'Net Banking', icon: Landmark, hint: 'All major Indian banks' },
];
const BANKS = ['State Bank of India', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Mahindra Bank', 'Indian Bank', 'Canara Bank', 'Bank of Baroda'];
const DEMO_OTP = '123456';

const luhn = (num) => {
  const d = num.replace(/\D/g, '');
  if (d.length < 13) return false;
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let n = Number(d[d.length - 1 - i]);
    if (i % 2) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
};
const brand = (n) => (/^4/.test(n) ? 'VISA' : /^(5[1-5]|2[2-7])/.test(n) ? 'MASTERCARD' : /^3[47]/.test(n) ? 'AMEX' : /^(60|65|81|82|508)/.test(n) ? 'RUPAY' : '');

export default function Checkout() {
  const nav = useNavigate();
  const { user } = useAuth();
  const { refreshNotifications } = useApp();
  const pending = useMemo(() => checkout.get(), []);
  const { data: show, loading, error, reload } = useAsync(async () => (pending ? api.shows.get(pending.showId) : null), [pending?.showId]);
  const [method, setMethod] = useState('upi');
  const [form, setForm] = useState({ upi: '', card: '', name: '', exp: '', cvv: '', bank: BANKS[0], email: user?.email || '', phone: user?.phone || '' });
  const [errors, setErrors] = useState({});
  const [phase, setPhase] = useState(null); // null | processing | otp | upi | bank | booking | success | failed
  const [otp, setOtp] = useState('');
  const [failReason, setFailReason] = useState('');
  const [left, setLeft] = useState(() => (pending ? Math.max(0, HOLD_MS - (Date.now() - pending.startedAt)) : 0));
  const [agree, setAgree] = useState(true);

  useEffect(() => {
    if (!pending) return;
    const t = setInterval(() => setLeft(Math.max(0, HOLD_MS - (Date.now() - pending.startedAt))), 1000);
    return () => clearInterval(t);
  }, [pending]);

  useEffect(() => {
    if (pending && left === 0 && !phase) {
      toast.error('Your session expired', { description: 'Please select your seats again.' });
      nav(`/show/${pending.showId}/seats`, { replace: true });
    }
  }, [left, pending, phase, nav]);

  if (!pending)
    return (
      <Page className="container-x pt-32">
        <EmptyState title="Nothing to check out" text="Choose a movie and pick your seats to start a booking." action={<Link to="/movies" className="btn-primary">Browse movies</Link>} />
      </Page>
    );
  if (loading) return <div className="pt-28"><FullLoader label="Preparing checkout" /></div>;
  if (error) return <div className="container-x pt-32"><ErrorState error={error} onRetry={reload} /></div>;

  const { movie, cinema, screen } = show;
  const seats = pending.seats;
  const totals = computeTotals(show, seats);
  const set = (k) => (e) => {
    let v = e.target.value;
    if (k === 'card') v = v.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim();
    if (k === 'exp') v = v.replace(/\D/g, '').slice(0, 4).replace(/^(\d{2})(\d)/, '$1/$2');
    if (k === 'cvv') v = v.replace(/\D/g, '').slice(0, 4);
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((er) => ({ ...er, [k]: undefined }));
  };

  const validate = () => {
    const e = {};
    if (!/^\S+@\S+\.\S+$/.test(form.email)) e.email = 'Enter a valid email';
    if (!/^[6-9]\d{9}$/.test(form.phone.replace(/\D/g, '').slice(-10))) e.phone = 'Enter a valid 10-digit mobile number';
    if (method === 'upi' && !/^[\w.-]{2,}@[a-zA-Z]{2,}$/.test(form.upi.trim())) e.upi = 'Enter a valid UPI ID (e.g. name@okaxis)';
    if (method.endsWith('card')) {
      if (!luhn(form.card)) e.card = 'Enter a valid card number';
      const [mm, yy] = form.exp.split('/').map(Number);
      const expDate = new Date(2000 + (yy || 0), mm || 0, 0, 23, 59);
      if (!mm || mm > 12 || !yy || expDate < new Date()) e.exp = 'Invalid or expired';
      if (!/^\d{3,4}$/.test(form.cvv)) e.cvv = 'Invalid CVV';
      if (form.name.trim().length < 3) e.name = 'Enter the name on card';
    }
    setErrors(e);
    return !Object.keys(e).length;
  };

  const pay = async () => {
    if (!agree) return toast.error('Please accept the booking terms');
    if (!validate()) return toast.error('Please fix the highlighted fields');
    setPhase('processing');
    await new Promise((r) => setTimeout(r, 1300));
    if (method.endsWith('card')) {
      if (form.card.replace(/\s/g, '') === '4000000000000002') {
        setFailReason('Your bank declined this transaction (test card). No money was debited.');
        return setPhase('failed');
      }
      setOtp('');
      return setPhase('otp');
    }
    if (method === 'upi') return setPhase('upi');
    return setPhase('bank');
  };

  const confirmBooking = async () => {
    setPhase('booking');
    try {
      const ref = `${method.toUpperCase().slice(0, 3)}${Date.now().toString().slice(-10)}`;
      const booking = await api.bookings.create({ showId: show.id, seats: seats.map((s) => s.label), method, paymentRef: ref });
      setPhase('success');
      checkout.clear();
      refreshNotifications();
      setTimeout(() => nav(`/booking/${booking.id}?new=1`, { replace: true }), 1600);
    } catch (e) {
      if (e.code === 'SEAT_TAKEN') {
        setPhase(null);
        toast.error(e.message, { description: 'Your payment was not processed. Please choose other seats.' });
        checkout.set({ ...pending, seats: seats.filter((s) => !e.seats?.includes(s.label)) });
        return nav(`/show/${show.id}/seats`, { replace: true });
      }
      setFailReason(errMsg(e));
      setPhase('failed');
    }
  };

  const mm = Math.floor(left / 60000);
  const ss = Math.floor((left % 60000) / 1000);
  const cardBrand = brand(form.card.replace(/\s/g, ''));

  return (
    <Page className="pb-20 pt-24">
      <div className="container-x">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link to={`/show/${show.id}/seats`} className="grid h-10 w-10 place-items-center rounded-full border border-white/10 hover:bg-white/10" aria-label="Back to seats"><ArrowLeft className="h-5 w-5" /></Link>
            <div>
              <p className="eyebrow">Almost there</p>
              <h1 className="font-display text-3xl font-extrabold">Checkout</h1>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden lg:block"><Steps current={2} /></div>
            <span className={cx('flex items-center gap-2 rounded-full px-4 py-2 font-mono text-sm font-bold', left < 120000 ? 'bg-red-500/15 text-red-300' : 'bg-white/[0.06] text-zinc-200')}>
              <Timer className="h-4 w-4" /> {String(mm).padStart(2, '0')}:{String(ss).padStart(2, '0')}
            </span>
          </div>
        </div>

        <div className="grid gap-8 lg:grid-cols-[1fr_400px]">
          {/* Payment */}
          <div className="space-y-6">
            <section className="card p-6">
              <h2 className="mb-4 text-lg font-bold">Contact details</h2>
              <p className="-mt-3 mb-4 text-xs text-zinc-500">Your e-ticket will be sent here.</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Email" error={errors.email}><input className="input" value={form.email} onChange={set('email')} type="email" autoComplete="email" /></Field>
                <Field label="Mobile number" error={errors.phone}><input className="input" value={form.phone} onChange={set('phone')} inputMode="tel" placeholder="98765 43210" autoComplete="tel" /></Field>
              </div>
            </section>

            <section className="card overflow-hidden">
              <div className="flex items-center justify-between border-b border-white/5 p-6 pb-4">
                <h2 className="text-lg font-bold">Payment method</h2>
                <span className="flex items-center gap-1.5 text-xs text-emerald-300"><Lock className="h-3.5 w-3.5" /> 256-bit secure</span>
              </div>
              <div className="grid md:grid-cols-[220px_1fr]">
                <div className="flex gap-2 overflow-x-auto border-b border-white/5 p-3 md:flex-col md:border-b-0 md:border-r">
                  {METHODS.map((m) => (
                    <button key={m.key} onClick={() => setMethod(m.key)} className={cx('relative flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-left transition', method === m.key ? 'text-white' : 'text-zinc-400 hover:bg-white/[0.04] hover:text-white')}>
                      {method === m.key && <motion.span layoutId="pm" className="absolute inset-0 rounded-xl bg-brand-500/15 ring-1 ring-brand-500/50" />}
                      <m.icon className="relative h-5 w-5" />
                      <span className="relative">
                        <span className="block text-sm font-semibold">{m.label}</span>
                        <span className="hidden text-[11px] text-zinc-500 md:block">{m.hint}</span>
                      </span>
                    </button>
                  ))}
                </div>
                <div className="p-6">
                  <AnimatePresence mode="wait">
                    <motion.div key={method} initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }} transition={{ duration: 0.2 }}>
                      {method === 'upi' && (
                        <div className="space-y-4">
                          <div className="flex flex-wrap gap-2">
                            {['okaxis', 'okhdfcbank', 'ybl', 'paytm'].map((h) => (
                              <button key={h} type="button" onClick={() => setForm((f) => ({ ...f, upi: `${(f.upi.split('@')[0] || user?.name?.split(' ')[0]?.toLowerCase() || 'me')}@${h}` }))} className="chip hover:border-white/25">@{h}</button>
                            ))}
                          </div>
                          <Field label="UPI ID" error={errors.upi}><input className="input" value={form.upi} onChange={set('upi')} placeholder="yourname@okaxis" autoComplete="off" /></Field>
                          <p className="text-xs text-zinc-500">You’ll receive a payment request in your UPI app.</p>
                        </div>
                      )}
                      {method.endsWith('card') && (
                        <div className="space-y-4">
                          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-zinc-700 via-zinc-900 to-black p-5 ring-1 ring-white/10">
                            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-brand-500/30 blur-3xl" />
                            <div className="relative flex justify-between text-xs font-bold tracking-widest text-zinc-400">
                              <span>{method === 'credit_card' ? 'CREDIT' : 'DEBIT'}</span>
                              <span className="text-white">{cardBrand}</span>
                            </div>
                            <p className="relative mt-8 font-mono text-xl tracking-[0.15em] text-white">{form.card || '•••• •••• •••• ••••'}</p>
                            <div className="relative mt-4 flex justify-between text-xs uppercase text-zinc-400">
                              <span className="truncate">{form.name || 'Card holder'}</span>
                              <span>{form.exp || 'MM/YY'}</span>
                            </div>
                          </div>
                          <Field label="Card number" error={errors.card}><input className="input font-mono" value={form.card} onChange={set('card')} inputMode="numeric" placeholder="4111 1111 1111 1111" autoComplete="cc-number" /></Field>
                          <Field label="Name on card" error={errors.name}><input className="input" value={form.name} onChange={set('name')} placeholder="As printed on card" autoComplete="cc-name" /></Field>
                          <div className="grid grid-cols-2 gap-4">
                            <Field label="Expiry" error={errors.exp}><input className="input font-mono" value={form.exp} onChange={set('exp')} placeholder="MM/YY" inputMode="numeric" autoComplete="cc-exp" /></Field>
                            <Field label="CVV" error={errors.cvv}><input className="input font-mono" value={form.cvv} onChange={set('cvv')} type="password" placeholder="•••" inputMode="numeric" autoComplete="cc-csc" /></Field>
                          </div>
                          <p className="rounded-xl bg-white/[0.03] p-3 text-[11px] leading-relaxed text-zinc-500">
                            Demo cards: <b className="font-mono text-zinc-300">4111 1111 1111 1111</b> (success) · <b className="font-mono text-zinc-300">4000 0000 0000 0002</b> (declined). Any future expiry & CVV.
                          </p>
                        </div>
                      )}
                      {method === 'netbanking' && (
                        <div className="space-y-4">
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                            {BANKS.slice(0, 4).map((b) => (
                              <button key={b} type="button" onClick={() => setForm((f) => ({ ...f, bank: b }))} className={cx('rounded-xl border p-3 text-center text-xs font-semibold transition', form.bank === b ? 'border-brand-500 bg-brand-500/10 text-white' : 'border-white/10 text-zinc-400 hover:border-white/25')}>
                                <Landmark className="mx-auto mb-1.5 h-5 w-5" />
                                {b.replace(' Bank', '').replace('State Bank of India', 'SBI')}
                              </button>
                            ))}
                          </div>
                          <Field label="Or choose another bank">
                            <select className="input" value={form.bank} onChange={set('bank')}>
                              {BANKS.map((b) => <option key={b}>{b}</option>)}
                            </select>
                          </Field>
                        </div>
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </section>
            <p className="flex items-start gap-2 text-xs text-zinc-500">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" /> This is a simulated payment gateway built for a college demonstration. No real money is charged and no card data leaves your browser.
            </p>
          </div>

          {/* Summary */}
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="card overflow-hidden">
              <div className="relative p-6">
                <img src={movie.backdrop_url} alt="" className="absolute inset-0 h-full w-full object-cover opacity-20" />
                <div className="absolute inset-0 bg-gradient-to-b from-ink-850/30 to-ink-850" />
                <div className="relative flex gap-4">
                  <img src={movie.poster_url} alt="" className="h-28 w-[75px] rounded-lg object-cover ring-1 ring-white/10" />
                  <div className="min-w-0">
                    <p className="font-display text-xl font-bold text-white">{movie.title}</p>
                    <p className="text-xs text-zinc-400">{movie.certificate} · {movie.language} · {screen?.type}</p>
                    <p className="mt-2 flex items-start gap-1.5 text-xs text-zinc-300"><MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />{cinema?.name}, {cinema?.location}</p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-300"><CalendarDays className="h-3.5 w-3.5" />{formatDate(show.show_date)} <Clock className="ml-1 h-3.5 w-3.5" />{formatTime(show.show_time)}</p>
                  </div>
                </div>
              </div>
              <div className="space-y-4 border-t border-dashed border-white/10 p-6">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-zinc-500">{screen?.name} · {seats.length} ticket{seats.length > 1 && 's'}</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {seats.map((s) => <span key={s.label} className="rounded-md bg-white/[0.06] px-2 py-1 font-mono text-xs font-bold text-white">{s.label}</span>)}
                  </div>
                </div>
                <dl className="space-y-2 text-sm">
                  {Object.entries(seats.reduce((a, s) => ((a[s.category] = (a[s.category] || 0) + 1), a), {})).map(([cat, n]) => (
                    <Row key={cat} k={`${CATEGORY_META[cat].label} × ${n} @ ${formatINR(priceFor(show, cat))}`} v={formatINR(n * priceFor(show, cat))} />
                  ))}
                  <Row k={`Convenience fee (${formatINR(CONVENIENCE_FEE_PER_TICKET)} × ${seats.length}, incl. GST)`} v={formatINR(totals.convenience_fee)} />
                </dl>
                <div className="flex items-center justify-between border-t border-white/10 pt-4">
                  <span className="font-semibold text-zinc-300">Amount payable</span>
                  <span className="font-display text-3xl font-extrabold text-white">{formatINR(totals.total)}</span>
                </div>
                <label className="flex items-start gap-2 text-xs text-zinc-500">
                  <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-0.5 accent-brand-500" />
                  I agree to the booking terms. Tickets can be cancelled any time before the show for a full refund.
                </label>
                <button onClick={pay} disabled={!!phase} className="btn-primary w-full py-4 text-base">
                  <Lock className="h-4 w-4" /> Pay {formatINR(totals.total)}
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Payment gateway simulation */}
      <Modal open={!!phase} onClose={() => (phase === 'failed' || phase === 'otp' || phase === 'upi' || phase === 'bank') && setPhase(null)}>
        <div className="p-8 text-center">
          <p className="mb-6 flex items-center justify-center gap-2 text-[11px] font-bold uppercase tracking-[0.3em] text-zinc-500"><ShieldCheck className="h-4 w-4 text-emerald-400" /> ShruthiPay Secure Gateway</p>
          {phase === 'processing' && <Processing text="Contacting your bank…" />}
          {phase === 'booking' && <Processing text="Confirming your seats…" />}
          {phase === 'otp' && (
            <div>
              <h3 className="text-xl font-bold">Enter OTP</h3>
              <p className="mt-2 text-sm text-zinc-400">We sent a one-time password to your mobile ending in {form.phone.slice(-4) || 'XXXX'} for {formatINR(totals.total)}.</p>
              <input autoFocus value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} className="input mx-auto mt-5 max-w-[220px] text-center font-mono text-2xl tracking-[0.5em]" placeholder="••••••" inputMode="numeric" />
              <p className="mt-2 text-xs text-zinc-500">Demo OTP: <b className="font-mono text-zinc-300">{DEMO_OTP}</b></p>
              <div className="mt-6 flex justify-center gap-3">
                <button className="btn-ghost" onClick={() => setPhase(null)}>Cancel</button>
                <button className="btn-primary" disabled={otp.length !== 6} onClick={() => (otp === DEMO_OTP ? confirmBooking() : toast.error('Incorrect OTP. Try again.'))}>Verify & Pay</button>
              </div>
            </div>
          )}
          {phase === 'upi' && <UpiApprove amount={totals.total} upi={form.upi} onApprove={confirmBooking} onCancel={() => setPhase(null)} />}
          {phase === 'bank' && (
            <div>
              <Landmark className="mx-auto h-12 w-12 text-brand-300" />
              <h3 className="mt-4 text-xl font-bold">{form.bank}</h3>
              <p className="mt-2 text-sm text-zinc-400">You’ve been securely redirected to your bank’s NetBanking page to authorise {formatINR(totals.total)} to ShruthiFlix.</p>
              <div className="mt-6 flex justify-center gap-3">
                <button className="btn-ghost" onClick={() => setPhase(null)}>Cancel</button>
                <button className="btn-primary" onClick={confirmBooking}>Authorise payment</button>
              </div>
            </div>
          )}
          {phase === 'success' && (
            <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
              <div className="relative mx-auto h-20 w-20">
                <span className="absolute inset-0 animate-ping rounded-full bg-emerald-500/30" />
                <CheckCircle2 className="relative h-20 w-20 text-emerald-400" />
              </div>
              <h3 className="mt-5 text-2xl font-bold">Payment successful!</h3>
              <p className="mt-2 text-sm text-zinc-400">Your seats are confirmed. Generating your e-ticket…</p>
            </motion.div>
          )}
          {phase === 'failed' && (
            <div>
              <XCircle className="mx-auto h-16 w-16 text-red-400" />
              <h3 className="mt-4 text-xl font-bold">Payment failed</h3>
              <p className="mt-2 text-sm text-zinc-400">{failReason}</p>
              <div className="mt-6 flex justify-center gap-3">
                <button className="btn-ghost" onClick={() => setPhase(null)}>Change method</button>
                <button className="btn-primary" onClick={() => { setPhase(null); setTimeout(pay, 50); }}>Retry</button>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </Page>
  );
}

function UpiApprove({ amount, upi, onApprove, onCancel }) {
  const [t, setT] = useState(6);
  const [showQr, setShowQr] = useState(false);
  const approveRef = useRef(onApprove);
  const fired = useRef(false);
  approveRef.current = onApprove;
  useEffect(() => {
    if (t <= 0) {
      if (!fired.current) {
        fired.current = true;
        approveRef.current();
      }
      return;
    }
    const x = setTimeout(() => setT((v) => v - 1), 1000);
    return () => clearTimeout(x);
  }, [t]);
  return (
    <div>
      {showQr ? (
        <div className="mx-auto w-max rounded-2xl bg-white p-3"><QRCodeSVG value={`upi://pay?pa=shruthiflix@okaxis&pn=ShruthiFlix&am=${amount}&cu=INR`} size={160} /></div>
      ) : (
        <div className="relative mx-auto grid h-20 w-20 place-items-center">
          <span className="absolute inset-0 animate-ping rounded-full bg-brand-500/20" />
          <Smartphone className="relative h-10 w-10 text-brand-300" />
        </div>
      )}
      <h3 className="mt-5 text-xl font-bold">Approve in your UPI app</h3>
      <p className="mt-2 text-sm text-zinc-400">A collect request of {formatINR(amount)} was sent to <b className="text-white">{upi}</b>.</p>
      <p className="mt-4 font-mono text-sm text-zinc-500">Simulating approval in {t}s…</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button className="btn-ghost" onClick={onCancel}>Cancel</button>
        <button className="btn-ghost" onClick={() => setShowQr((s) => !s)}><QrCode className="h-4 w-4" /> {showQr ? 'Hide' : 'Scan'} QR</button>
        <button className="btn-primary" onClick={() => setT(0)}>I’ve approved</button>
      </div>
    </div>
  );
}

function Processing({ text }) {
  return (
    <div className="py-4">
      <Spinner className="mx-auto h-12 w-12" />
      <p className="mt-5 font-semibold text-white">{text}</p>
      <p className="mt-1 text-xs text-zinc-500">Please don’t close or refresh this window.</p>
    </div>
  );
}

function Field({ label, error, children }) {
  return (
    <div className="text-left">
      <p className="label">{label}</p>
      {children}
      {error && <p className="mt-1.5 text-xs text-red-400">{error}</p>}
    </div>
  );
}

function Row({ k, v }) {
  return (
    <div className="flex justify-between gap-4 text-zinc-400">
      <dt>{k}</dt>
      <dd className="shrink-0 text-white">{v}</dd>
    </div>
  );
}
