// Offline demo backend: a small relational store persisted in localStorage.
// Mirrors the Supabase API surface (see supabaseApi.js) so the UI works identically in both modes.
import { MOVIES, CINEMAS, LAYOUTS, SHOW_SLOTS } from '../data/seed';
import {
  buildSeats, computeTotals, toISODate, addDays, nextDays, bookingCode, uid, isPast, showDateTime, MAX_SEATS_PER_BOOKING,
} from './format';

const DB_KEY = 'sf_db_v2';
const SESSION_KEY = 'sf_session_v2';
const wait = (ms = 220) => new Promise((r) => setTimeout(r, ms + Math.random() * 120));
const clone = (x) => JSON.parse(JSON.stringify(x));
const now = () => new Date().toISOString();

// --- deterministic PRNG for realistic box-office occupancy -----------------
function hash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}
function rng(seed) {
  let s = seed || 1;
  return () => ((s = Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5), ((s >>> 0) % 10000) / 10000);
}
function boxOfficeSeats(showId, layout, popularity, slotIdx, dayOffset) {
  const seats = buildSeats(layout);
  const r = rng(hash(showId));
  const base = 0.12 + (popularity / 100) * 0.3 + slotIdx * 0.07 - dayOffset * 0.04;
  const occ = Math.max(0.04, Math.min(0.78, base + (r() - 0.5) * 0.2));
  const out = new Set();
  const target = Math.floor(seats.length * occ);
  let guard = 0;
  while (out.size < target && guard++ < 2000) {
    const s = seats[Math.floor(r() * seats.length)];
    out.add(s.label);
    // book in pairs / groups like real audiences
    const group = Math.floor(r() * 3);
    for (let g = 1; g <= group; g++) {
      const n = seats.find((x) => x.row === s.row && x.number === s.number + g);
      if (n) out.add(n.label);
    }
  }
  return [...out];
}

// --- database ---------------------------------------------------------------
function seedDb() {
  const users = [
    { id: 'u-admin', email: 'admin@shruthiflix.com', password: 'Admin@123', name: 'Shruthi Admin', phone: '9876543210', city: 'Chennai', role: 'admin', created_at: now() },
    { id: 'u-demo', email: 'demo@shruthiflix.com', password: 'Demo@123', name: 'Demo User', phone: '9123456780', city: 'Chennai', role: 'customer', created_at: now() },
  ];
  const reviewers = ['Priya Sundar', 'Karthik M', 'Aisha Khan', 'Rahul Verma', 'Divya Raman', 'Arjun Nair'];
  reviewers.forEach((name, i) =>
    users.push({ id: `u-r${i}`, email: `${name.split(' ')[0].toLowerCase()}@example.com`, password: uid(), name, phone: '', city: 'Chennai', role: 'customer', created_at: now() }),
  );
  const comments = [
    'Absolutely stunning on the big screen. The interval block gave me goosebumps!',
    'Great performances and the background score is fire. Worth every rupee.',
    'Solid story, a bit slow in the second half but the climax makes up for it.',
    'Visually breathtaking. Watch it in IMAX if you can.',
    'Went with family and everyone loved it. Clean, emotional and fun.',
    'Good one-time watch. The lead pair’s chemistry is the highlight.',
  ];
  const reviews = [];
  MOVIES.filter((m) => m.status === 'now_showing').forEach((m, mi) => {
    const r = rng(hash(m.id));
    const n = 2 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
      const u = (mi + i) % reviewers.length;
      reviews.push({
        id: uid(), user_id: `u-r${u}`, movie_id: m.id,
        rating: Math.max(3, Math.min(5, Math.round(m.rating / 2 + (r() - 0.5) * 1.5))),
        comment: comments[(mi * 2 + i) % comments.length], created_at: addDays(new Date(), -(i + 1)).toISOString(),
      });
    }
  });
  const movies = MOVIES.map(({ image, font, accent, featured, ...m }) => ({
    ...m, featured: !!featured, poster_url: `/images/posters/${m.id}.jpg`, backdrop_url: `/images/backdrops/${m.id}.jpg`, created_at: now(),
  }));
  const cinemas = CINEMAS.map(({ screens, ...c }) => ({ ...c, created_at: now() }));
  const screens = CINEMAS.flatMap((c) =>
    c.screens.map(({ layout, prices, ...s }) => ({ ...s, cinema_id: c.id, layout: clone(LAYOUTS[layout]), price_silver: prices.silver, price_gold: prices.gold, price_premium: prices.premium })),
  );
  const db = { users, movies, cinemas, screens, shows: [], bookings: [], booking_seats: [], payments: [], favorites: [], reviews, notifications: [], meta: { scheduled: [] } };
  scheduleDays(db, 7);
  return db;
}

function scheduleDays(db, days) {
  const playing = db.movies.filter((m) => m.status === 'now_showing').sort((a, b) => b.popularity - a.popularity);
  if (!playing.length) return 0;
  let created = 0;
  const dates = nextDays(days);
  dates.forEach((date, dayOffset) => {
    if (db.meta.scheduled.includes(date)) return;
    db.meta.scheduled.push(date);
    db.screens.forEach((screen, si) => {
      SHOW_SLOTS.forEach((time, k) => {
        const dayIdx = Math.floor(new Date(date).getTime() / 86400000);
        const movie = playing[(si * 3 + k * 5 + dayIdx) % playing.length];
        const id = `sh-${screen.id}-${date}-${time.replace(':', '')}`;
        db.shows.push({
          id, movie_id: movie.id, screen_id: screen.id, show_date: date, show_time: time,
          price_silver: screen.price_silver, price_gold: screen.price_gold, price_premium: screen.price_premium,
          status: 'active', blocked_seats: boxOfficeSeats(id, screen.layout, movie.popularity, k, dayOffset), created_at: now(),
        });
        created++;
      });
    });
  });
  return created;
}

let cache = null;
function db() {
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(DB_KEY));
  } catch {
    cache = null;
  }
  if (!cache) {
    cache = seedDb();
    save();
  } else {
    // keep a rolling 7-day schedule and prune stale shows without bookings
    const cutoff = toISODate(addDays(new Date(), -3));
    const keep = new Set(cache.booking_seats.map((b) => b.show_id));
    cache.shows = cache.shows.filter((s) => s.show_date >= cutoff || keep.has(s.id));
    if (scheduleDays(cache, 7)) save();
  }
  return cache;
}
function save() {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(cache));
  } catch (e) {
    console.error('Could not persist demo database', e);
  }
}
const fail = (msg) => {
  throw new Error(msg);
};

// --- session ----------------------------------------------------------------
const listeners = new Set();
const getSessionUserId = () => localStorage.getItem(SESSION_KEY);
function publicUser(u) {
  if (!u) return null;
  const { password, ...rest } = u;
  return rest;
}
function currentUser() {
  const id = getSessionUserId();
  return id ? db().users.find((u) => u.id === id) || null : null;
}
function requireUser() {
  const u = currentUser();
  if (!u) fail('Please sign in to continue.');
  return u;
}
function requireAdmin() {
  const u = requireUser();
  if (u.role !== 'admin') fail('Admin access required.');
  return u;
}
const emit = () => listeners.forEach((cb) => cb(publicUser(currentUser())));

// --- joins -----------------------------------------------------------------
function bookedLabels(d, show) {
  const set = new Set(show.blocked_seats || []);
  d.booking_seats.filter((b) => b.show_id === show.id && b.active).forEach((b) => set.add(b.seat_label));
  return set;
}
function ratingsFor(d, movieId) {
  const rs = d.reviews.filter((r) => r.movie_id === movieId);
  return { avg_user_rating: rs.length ? rs.reduce((s, r) => s + r.rating, 0) / rs.length : 0, review_count: rs.length };
}
const withRatings = (d, m) => ({ ...m, ...ratingsFor(d, m.id) });
function enrichShow(d, s) {
  const screen = d.screens.find((x) => x.id === s.screen_id);
  const cinema = screen && d.cinemas.find((c) => c.id === screen.cinema_id);
  const total = buildSeats(screen?.layout).length;
  const booked = bookedLabels(d, s).size;
  return { ...s, screen, cinema, total_seats: total, available_seats: Math.max(0, total - booked) };
}
function enrichBooking(d, b) {
  const show = d.shows.find((s) => s.id === b.show_id);
  const es = show ? enrichShow(d, show) : null;
  const movie = show && d.movies.find((m) => m.id === show.movie_id);
  const payment = d.payments.find((p) => p.booking_id === b.id);
  const user = d.users.find((u) => u.id === b.user_id);
  const seats = d.booking_seats.filter((x) => x.booking_id === b.id).map((x) => ({ label: x.seat_label, category: x.category, price: x.price }));
  return { ...b, seats, show: es, movie, cinema: es?.cinema, screen: es?.screen, payment, user: publicUser(user) };
}
function notify(d, userId, title, body, link) {
  d.notifications.unshift({ id: uid(), user_id: userId, title, body, link, read: false, created_at: now() });
}

// --- API -------------------------------------------------------------------
export const localApi = {
  mode: 'demo',

  auth: {
    async getUser() {
      return publicUser(currentUser());
    },
    onChange(cb) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    async signUp({ name, email, password, phone }) {
      await wait();
      const d = db();
      email = email.trim().toLowerCase();
      if (d.users.some((u) => u.email === email)) fail('An account with this email already exists.');
      const u = { id: uid(), email, password, name: name.trim(), phone: phone || '', city: 'Chennai', role: 'customer', created_at: now() };
      d.users.push(u);
      notify(d, u.id, 'Welcome to ShruthiFlix! 🍿', 'Your account is ready. Grab your favourite seats before they are gone.', '/movies');
      save();
      localStorage.setItem(SESSION_KEY, u.id);
      emit();
      return { user: publicUser(u), needsConfirmation: false };
    },
    async signIn({ email, password }) {
      await wait();
      const u = db().users.find((x) => x.email === email.trim().toLowerCase());
      if (!u || u.password !== password) fail('Invalid email or password.');
      if (u.blocked) fail('This account has been suspended. Please contact support.');
      localStorage.setItem(SESSION_KEY, u.id);
      emit();
      return publicUser(u);
    },
    async signOut() {
      localStorage.removeItem(SESSION_KEY);
      emit();
    },
    async resetPassword(email) {
      await wait(500);
      const d = db();
      const u = d.users.find((x) => x.email === email.trim().toLowerCase());
      // Demo mode: emulate the email link with a short-lived token.
      if (u) {
        u.reset_token = uid();
        u.reset_expires = Date.now() + 15 * 60 * 1000;
        save();
        return { demoLink: `/reset-password?token=${u.reset_token}` };
      }
      return {};
    },
    async updatePassword(password, token) {
      await wait();
      const d = db();
      const u = token ? d.users.find((x) => x.reset_token === token && x.reset_expires > Date.now()) : currentUser();
      if (!u) fail('This reset link is invalid or has expired.');
      u.password = password;
      delete u.reset_token;
      save();
      if (token) {
        localStorage.setItem(SESSION_KEY, u.id);
        emit();
      }
    },
    async updateProfile(patch) {
      await wait();
      const u = requireUser();
      Object.assign(u, { name: patch.name ?? u.name, phone: patch.phone ?? u.phone, city: patch.city ?? u.city });
      save();
      emit();
      return publicUser(u);
    },
  },

  movies: {
    async list() {
      await wait(150);
      const d = db();
      return clone(d.movies.map((m) => withRatings(d, m)));
    },
    async get(id) {
      await wait(150);
      const d = db();
      const m = d.movies.find((x) => x.id === id);
      if (!m) fail('Movie not found');
      return clone(withRatings(d, m));
    },
    async create(data) {
      await wait();
      requireAdmin();
      const d = db();
      const m = { ...data, id: uid(), created_at: now() };
      d.movies.push(m);
      save();
      return m;
    },
    async update(id, data) {
      await wait();
      requireAdmin();
      const d = db();
      const m = d.movies.find((x) => x.id === id) || fail('Movie not found');
      Object.assign(m, data);
      save();
      return m;
    },
    async remove(id) {
      await wait();
      requireAdmin();
      const d = db();
      const showIds = new Set(d.shows.filter((s) => s.movie_id === id).map((s) => s.id));
      if (d.booking_seats.some((b) => showIds.has(b.show_id) && b.active)) fail('This movie has active bookings. Cancel them or mark the movie as Coming Soon instead.');
      d.movies = d.movies.filter((m) => m.id !== id);
      d.shows = d.shows.filter((s) => s.movie_id !== id);
      d.favorites = d.favorites.filter((f) => f.movie_id !== id);
      d.reviews = d.reviews.filter((r) => r.movie_id !== id);
      save();
    },
    async uploadImage(file) {
      requireAdmin();
      if (file.size > 3 * 1024 * 1024) fail('Image must be under 3 MB in demo mode.');
      return await new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(r.result);
        r.onerror = rej;
        r.readAsDataURL(file);
      });
    },
  },

  cinemas: {
    async list() {
      await wait(150);
      const d = db();
      return clone(d.cinemas.map((c) => ({ ...c, screens: d.screens.filter((s) => s.cinema_id === c.id) })));
    },
    async create(data) {
      await wait();
      requireAdmin();
      const c = { ...data, id: uid(), created_at: now() };
      db().cinemas.push(c);
      save();
      return c;
    },
    async update(id, data) {
      await wait();
      requireAdmin();
      Object.assign(db().cinemas.find((c) => c.id === id) || fail('Cinema not found'), data);
      save();
    },
    async remove(id) {
      await wait();
      requireAdmin();
      const d = db();
      const screenIds = new Set(d.screens.filter((s) => s.cinema_id === id).map((s) => s.id));
      const showIds = new Set(d.shows.filter((s) => screenIds.has(s.screen_id)).map((s) => s.id));
      if (d.booking_seats.some((b) => showIds.has(b.show_id) && b.active)) fail('This cinema has active bookings and cannot be deleted.');
      d.cinemas = d.cinemas.filter((c) => c.id !== id);
      d.screens = d.screens.filter((s) => !screenIds.has(s.id));
      d.shows = d.shows.filter((s) => !showIds.has(s.id));
      save();
    },
    async saveScreen(screen) {
      await wait();
      requireAdmin();
      const d = db();
      if (screen.id) {
        const s = d.screens.find((x) => x.id === screen.id) || fail('Screen not found');
        const showIds = new Set(d.shows.filter((x) => x.screen_id === s.id).map((x) => x.id));
        const valid = new Set(buildSeats(screen.layout).map((x) => x.label));
        if (d.booking_seats.some((b) => showIds.has(b.show_id) && b.active && !valid.has(b.seat_label)))
          fail('The new layout removes seats that are already booked for upcoming shows.');
        Object.assign(s, screen);
        // keep box-office holds inside the layout
        d.shows.filter((x) => x.screen_id === s.id).forEach((x) => (x.blocked_seats = (x.blocked_seats || []).filter((l) => valid.has(l))));
        save();
        return s;
      }
      const s = { ...screen, id: uid() };
      d.screens.push(s);
      save();
      return s;
    },
    async removeScreen(id) {
      await wait();
      requireAdmin();
      const d = db();
      const showIds = new Set(d.shows.filter((s) => s.screen_id === id).map((s) => s.id));
      if (d.booking_seats.some((b) => showIds.has(b.show_id) && b.active)) fail('This screen has active bookings and cannot be deleted.');
      d.screens = d.screens.filter((s) => s.id !== id);
      d.shows = d.shows.filter((s) => !showIds.has(s.id));
      save();
    },
  },

  shows: {
    async list({ movieId, date, from } = {}) {
      await wait(150);
      const d = db();
      return clone(
        d.shows
          .filter((s) => (!movieId || s.movie_id === movieId) && (!date || s.show_date === date) && (!from || s.show_date >= from))
          .map((s) => ({ ...enrichShow(d, s), movie: d.movies.find((m) => m.id === s.movie_id) }))
          .sort((a, b) => (a.show_date + a.show_time).localeCompare(b.show_date + b.show_time)),
      );
    },
    async get(id) {
      await wait(150);
      const d = db();
      const s = d.shows.find((x) => x.id === id) || fail('Show not found');
      return clone({ ...enrichShow(d, s), movie: withRatings(d, d.movies.find((m) => m.id === s.movie_id)) });
    },
    async bookedSeats(id) {
      await wait(120);
      const d = db();
      const s = d.shows.find((x) => x.id === id) || fail('Show not found');
      return [...bookedLabels(d, s)];
    },
    async create(data) {
      await wait();
      requireAdmin();
      const d = db();
      if (d.shows.some((s) => s.screen_id === data.screen_id && s.show_date === data.show_date && s.show_time === data.show_time && s.status === 'active'))
        fail('This screen already has a show at that date and time.');
      const s = { blocked_seats: [], status: 'active', ...data, id: uid(), created_at: now() };
      d.shows.push(s);
      save();
      return s;
    },
    async update(id, data) {
      await wait();
      requireAdmin();
      Object.assign(db().shows.find((s) => s.id === id) || fail('Show not found'), data);
      save();
    },
    async remove(id) {
      await wait();
      requireAdmin();
      const d = db();
      if (d.booking_seats.some((b) => b.show_id === id && b.active)) fail('This show has active bookings. Cancel the show instead.');
      d.shows = d.shows.filter((s) => s.id !== id);
      save();
    },
    async autoSchedule(days = 7) {
      await wait(400);
      requireAdmin();
      const d = db();
      // allow re-scheduling dates that currently have no shows at all
      const has = new Set(d.shows.map((s) => s.show_date));
      d.meta.scheduled = d.meta.scheduled.filter((x) => has.has(x));
      const n = scheduleDays(d, days);
      save();
      return n;
    },
  },

  bookings: {
    async create({ showId, seats, method, paymentRef }) {
      await wait(500);
      const user = requireUser();
      const d = db();
      const show = d.shows.find((s) => s.id === showId) || fail('Show not found');
      if (show.status !== 'active') fail('This show is no longer available.');
      if (showDateTime(show.show_date, show.show_time).getTime() < Date.now() - 10 * 60 * 1000) fail('Booking for this show has closed.');
      if (!seats?.length) fail('Select at least one seat.');
      if (seats.length > MAX_SEATS_PER_BOOKING) fail(`You can book up to ${MAX_SEATS_PER_BOOKING} seats at a time.`);
      const screen = d.screens.find((s) => s.id === show.screen_id);
      const layoutSeats = new Map(buildSeats(screen.layout).map((s) => [s.label, s]));
      const taken = bookedLabels(d, show);
      const uniq = [...new Set(seats)];
      const clash = uniq.filter((l) => taken.has(l));
      if (clash.length) {
        const e = new Error(`Seat${clash.length > 1 ? 's' : ''} ${clash.join(', ')} just got booked by someone else.`);
        e.code = 'SEAT_TAKEN';
        e.seats = clash;
        throw e;
      }
      const chosen = uniq.map((l) => layoutSeats.get(l) || fail(`Seat ${l} does not exist.`));
      const totals = computeTotals(show, chosen);
      const booking = {
        id: uid(), booking_code: bookingCode(), user_id: user.id, show_id: show.id, ...totals,
        status: 'confirmed', payment_status: 'paid', payment_method: method, created_at: now(),
      };
      d.bookings.push(booking);
      chosen.forEach((s) =>
        d.booking_seats.push({ id: uid(), booking_id: booking.id, show_id: show.id, seat_label: s.label, category: s.category, price: show[`price_${s.category}`], active: true }),
      );
      d.payments.push({ id: uid(), booking_id: booking.id, user_id: user.id, amount: totals.total, method, status: 'success', transaction_ref: paymentRef, created_at: now() });
      const movie = d.movies.find((m) => m.id === show.movie_id);
      notify(d, user.id, 'Booking confirmed 🎟️', `${movie.title} • ${chosen.map((s) => s.label).join(', ')} • ${booking.booking_code}`, `/booking/${booking.id}`);
      save();
      return clone(enrichBooking(d, booking));
    },
    async get(id) {
      await wait(150);
      const u = requireUser();
      const d = db();
      const b = d.bookings.find((x) => x.id === id || x.booking_code === id) || fail('Booking not found');
      if (b.user_id !== u.id && u.role !== 'admin') fail('Booking not found');
      return clone(enrichBooking(d, b));
    },
    async mine() {
      await wait(150);
      const u = requireUser();
      const d = db();
      return clone(d.bookings.filter((b) => b.user_id === u.id).map((b) => enrichBooking(d, b)).sort((a, b) => b.created_at.localeCompare(a.created_at)));
    },
    async cancel(id) {
      await wait(400);
      const u = requireUser();
      const d = db();
      const b = d.bookings.find((x) => x.id === id) || fail('Booking not found');
      if (b.user_id !== u.id && u.role !== 'admin') fail('Booking not found');
      if (b.status !== 'confirmed') fail('Only confirmed bookings can be cancelled.');
      const show = d.shows.find((s) => s.id === b.show_id);
      if (u.role !== 'admin' && show && isPast(show.show_date, show.show_time)) fail('This show has already started.');
      b.status = 'cancelled';
      b.payment_status = 'refunded';
      b.cancelled_at = now();
      d.booking_seats.filter((x) => x.booking_id === id).forEach((x) => (x.active = false));
      const p = d.payments.find((x) => x.booking_id === id);
      if (p) p.status = 'refunded';
      notify(d, b.user_id, 'Booking cancelled', `Refund of ₹${b.total} for ${b.booking_code} has been initiated to your original payment method.`, `/booking/${b.id}`);
      save();
    },
    async all() {
      await wait(150);
      requireAdmin();
      const d = db();
      return clone(d.bookings.map((b) => enrichBooking(d, b)).sort((a, b) => b.created_at.localeCompare(a.created_at)));
    },
    async setStatus(id, status) {
      await wait();
      requireAdmin();
      if (status === 'cancelled') return localApi.bookings.cancel(id);
      const d = db();
      const b = d.bookings.find((x) => x.id === id) || fail('Booking not found');
      if (b.status === 'cancelled') fail('Cancelled bookings cannot be re-opened; the seats may have been resold.');
      b.status = status;
      save();
    },
  },

  favorites: {
    async list() {
      const u = currentUser();
      if (!u) return [];
      const d = db();
      return clone(d.favorites.filter((f) => f.user_id === u.id).map((f) => withRatings(d, d.movies.find((m) => m.id === f.movie_id))).filter(Boolean));
    },
    async ids() {
      const u = currentUser();
      return u ? db().favorites.filter((f) => f.user_id === u.id).map((f) => f.movie_id) : [];
    },
    async add(movieId) {
      const u = requireUser();
      const d = db();
      if (!d.favorites.some((f) => f.user_id === u.id && f.movie_id === movieId)) d.favorites.push({ id: uid(), user_id: u.id, movie_id: movieId, created_at: now() });
      save();
    },
    async remove(movieId) {
      const u = requireUser();
      const d = db();
      d.favorites = d.favorites.filter((f) => !(f.user_id === u.id && f.movie_id === movieId));
      save();
    },
  },

  reviews: {
    async list(movieId) {
      await wait(120);
      const d = db();
      return clone(
        d.reviews
          .filter((r) => r.movie_id === movieId)
          .map((r) => ({ ...r, user_name: d.users.find((u) => u.id === r.user_id)?.name || 'Moviegoer' }))
          .sort((a, b) => b.created_at.localeCompare(a.created_at)),
      );
    },
    async add({ movieId, rating, comment }) {
      await wait();
      const u = requireUser();
      const d = db();
      if (d.reviews.some((r) => r.user_id === u.id && r.movie_id === movieId)) fail('You have already reviewed this movie. Edit your existing review instead.');
      d.reviews.push({ id: uid(), user_id: u.id, movie_id: movieId, rating, comment, created_at: now() });
      save();
    },
    async update(id, { rating, comment }) {
      await wait();
      const u = requireUser();
      const r = db().reviews.find((x) => x.id === id && (x.user_id === u.id || u.role === 'admin')) || fail('Review not found');
      Object.assign(r, { rating, comment, updated_at: now() });
      save();
    },
    async remove(id) {
      await wait();
      const u = requireUser();
      const d = db();
      d.reviews = d.reviews.filter((r) => !(r.id === id && (r.user_id === u.id || u.role === 'admin')));
      save();
    },
  },

  notifications: {
    async list() {
      const u = currentUser();
      return u ? clone(db().notifications.filter((n) => n.user_id === u.id).slice(0, 30)) : [];
    },
    async markAllRead() {
      const u = currentUser();
      if (!u) return;
      db().notifications.forEach((n) => n.user_id === u.id && (n.read = true));
      save();
    },
    async clear() {
      const u = currentUser();
      if (!u) return;
      const d = db();
      d.notifications = d.notifications.filter((n) => n.user_id !== u.id);
      save();
    },
  },

  admin: {
    async customers() {
      await wait(150);
      requireAdmin();
      const d = db();
      return clone(
        d.users.map((u) => {
          const bs = d.bookings.filter((b) => b.user_id === u.id);
          return { ...publicUser(u), booking_count: bs.length, total_spent: bs.filter((b) => b.status === 'confirmed').reduce((s, b) => s + b.total, 0) };
        }),
      );
    },
    async updateCustomer(id, patch) {
      await wait();
      const me = requireAdmin();
      if (id === me.id && (patch.role === 'customer' || patch.blocked)) fail('You cannot demote or block your own admin account.');
      const u = db().users.find((x) => x.id === id) || fail('User not found');
      if ('role' in patch) u.role = patch.role;
      if ('blocked' in patch) u.blocked = patch.blocked;
      save();
    },
  },

  resetDemo() {
    localStorage.removeItem(DB_KEY);
    localStorage.removeItem(SESSION_KEY);
    cache = null;
    db();
    emit();
  },
};
