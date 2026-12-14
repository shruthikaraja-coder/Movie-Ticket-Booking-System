export const CONVENIENCE_FEE_PER_TICKET = 30; // ₹, incl. GST – must match supabase create_booking()
export const MAX_SEATS_PER_BOOKING = 10;

export const CATEGORY_META = {
  silver: { label: 'Silver', color: 'slate', swatch: '#9aa4b2' },
  gold: { label: 'Gold', color: 'amber', swatch: '#f5c451' },
  premium: { label: 'Premium', color: 'rose', swatch: '#ff4d5a' },
};

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
export const formatINR = (n) => inr.format(Math.round(Number(n) || 0));

export const pad = (n) => String(n).padStart(2, '0');
export const toISODate = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseISODate = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
export const nextDays = (n = 7) => Array.from({ length: n }, (_, i) => toISODate(addDays(new Date(), i)));

export const showDateTime = (date, time) => {
  const d = parseISODate(date);
  const [h, m] = String(time).slice(0, 5).split(':').map(Number);
  d.setHours(h, m, 0, 0);
  return d;
};
export const isPast = (date, time) => showDateTime(date, time).getTime() < Date.now();

export const formatTime = (t) => {
  const [h, m] = String(t).slice(0, 5).split(':').map(Number);
  const ap = h >= 12 ? 'PM' : 'AM';
  return `${pad(((h + 11) % 12) + 1)}:${pad(m)} ${ap}`;
};
export const formatDate = (s, opts = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) =>
  (typeof s === 'string' && s.length === 10 ? parseISODate(s) : new Date(s)).toLocaleDateString('en-IN', opts);
export const formatDateTime = (s) =>
  new Date(s).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

export const dayLabel = (iso) => {
  const today = toISODate();
  const tomorrow = toISODate(addDays(new Date(), 1));
  if (iso === today) return 'Today';
  if (iso === tomorrow) return 'Tomorrow';
  return parseISODate(iso).toLocaleDateString('en-IN', { weekday: 'short' });
};

export const daypart = (t) => {
  const h = Number(String(t).slice(0, 2));
  if (h < 12) return 'Morning';
  if (h < 16) return 'Afternoon';
  if (h < 20) return 'Evening';
  return 'Night';
};

export const durationLabel = (min) => `${Math.floor(min / 60)}h ${pad(min % 60)}m`;
export const year = (d) => (d ? String(d).slice(0, 4) : '');

export const priceFor = (show, category) => Number(show?.[`price_${category}`] ?? 0);

export function computeTotals(show, seats) {
  const subtotal = seats.reduce((s, seat) => s + priceFor(show, seat.category), 0);
  const convenience_fee = seats.length * CONVENIENCE_FEE_PER_TICKET;
  return { quantity: seats.length, subtotal, convenience_fee, total: subtotal + convenience_fee };
}

// Expand a layout JSON into the full list of seats.
export function buildSeats(layout) {
  if (!layout) return [];
  const disabled = new Set(layout.disabled || []);
  const out = [];
  for (const sec of layout.sections || []) {
    for (const row of sec.rows) {
      for (let n = 1; n <= layout.cols; n++) {
        const label = `${row}${n}`;
        if (!disabled.has(label)) out.push({ label, row, number: n, category: sec.category });
      }
    }
  }
  return out;
}

export const youtubeId = (url = '') => {
  const m = String(url).match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
  return m ? m[1] : /^[\w-]{11}$/.test(url) ? url : null;
};

export const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || 'U';

export const bookingCode = () => {
  const d = new Date();
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `SF${String(d.getFullYear()).slice(2)}${pad(d.getMonth() + 1)}${pad(d.getDate())}${rand}`;
};

export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));

export const errMsg = (e) => e?.message || e?.error_description || String(e || 'Something went wrong');
