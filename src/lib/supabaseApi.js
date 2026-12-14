// Supabase backend. Same surface as localApi.js.
import { createClient } from '@supabase/supabase-js';
import { MAX_SEATS_PER_BOOKING } from './format';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
export const supabase = url && key ? createClient(url, key) : null;

const must = ({ data, error }) => {
  if (error) throw normalizeError(error);
  return data;
};
function normalizeError(error) {
  const msg = error?.message || String(error);
  if (msg.startsWith('SEAT_TAKEN:')) {
    const seats = msg.slice(11).split(',').filter(Boolean);
    const e = new Error(`Seat${seats.length > 1 ? 's' : ''} ${seats.join(', ')} just got booked by someone else.`);
    e.code = 'SEAT_TAKEN';
    e.seats = seats;
    return e;
  }
  return new Error(msg);
}

async function profileFor(user) {
  if (!user) return null;
  const { data } = await supabase.from('profiles').select('*').eq('id', user.id).maybeSingle();
  return data ? { ...data, email: user.email } : { id: user.id, email: user.email, name: user.user_metadata?.name || '', role: 'customer' };
}
async function uid() {
  const { data } = await supabase.auth.getUser();
  if (!data.user) throw new Error('Please sign in to continue.');
  return data.user.id;
}

const SHOW_SELECT = '*, screen:screens(*, cinema:cinemas(*)), movie:movies(*)';
function shapeShow(s, avail) {
  const a = avail?.get(s.id);
  const show_time = String(s.show_time).slice(0, 5);
  const { cinema, ...screen } = s.screen || {};
  return { ...s, show_time, screen, cinema, total_seats: a?.total_seats ?? 0, available_seats: a ? Math.max(0, a.total_seats - a.booked) : 0 };
}
async function availability(ids) {
  if (!ids.length) return new Map();
  const rows = must(await supabase.rpc('show_availability', { p_show_ids: ids }));
  return new Map(rows.map((r) => [r.show_id, r]));
}
async function withRatings(movies) {
  const rows = must(await supabase.from('movie_ratings').select('*'));
  const map = new Map(rows.map((r) => [r.movie_id, r]));
  return movies.map((m) => ({ ...m, avg_user_rating: Number(map.get(m.id)?.avg_user_rating || 0), review_count: map.get(m.id)?.review_count || 0 }));
}
const BOOKING_SELECT = '*, booking_seats(seat_label, category, price), payment:payments(*), show:shows(*, screen:screens(*, cinema:cinemas(*)), movie:movies(*))';
function shapeBooking(b, users) {
  const show = b.show ? shapeShow(b.show) : null;
  return {
    ...b,
    seats: (b.booking_seats || []).map((s) => ({ label: s.seat_label, category: s.category, price: s.price })).sort((x, y) => x.label.localeCompare(y.label, undefined, { numeric: true })),
    payment: Array.isArray(b.payment) ? b.payment[0] : b.payment,
    show,
    movie: show?.movie,
    cinema: show?.cinema,
    screen: show?.screen,
    user: users?.get(b.user_id),
  };
}

export const supabaseApi = {
  mode: 'supabase',

  auth: {
    async getUser() {
      const { data } = await supabase.auth.getSession();
      return profileFor(data.session?.user);
    },
    onChange(cb) {
      const { data } = supabase.auth.onAuthStateChange((_e, session) => {
        setTimeout(async () => cb(await profileFor(session?.user)), 0);
      });
      return () => data.subscription.unsubscribe();
    },
    async signUp({ name, email, password, phone }) {
      const data = must(await supabase.auth.signUp({ email, password, options: { data: { name, phone }, emailRedirectTo: `${location.origin}/` } }));
      return { user: await profileFor(data.user), needsConfirmation: !data.session };
    },
    async signIn({ email, password }) {
      const data = must(await supabase.auth.signInWithPassword({ email, password }));
      const p = await profileFor(data.user);
      if (p?.blocked) {
        await supabase.auth.signOut();
        throw new Error('This account has been suspended. Please contact support.');
      }
      return p;
    },
    async signOut() {
      await supabase.auth.signOut();
    },
    async resetPassword(email) {
      must(await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/reset-password` }));
      return {};
    },
    async updatePassword(password) {
      must(await supabase.auth.updateUser({ password }));
    },
    async updateProfile(patch) {
      const id = await uid();
      must(await supabase.from('profiles').update({ name: patch.name, phone: patch.phone, city: patch.city }).eq('id', id));
      const { data } = await supabase.auth.getUser();
      return profileFor(data.user);
    },
  },

  movies: {
    async list() {
      return withRatings(must(await supabase.from('movies').select('*').order('popularity', { ascending: false })));
    },
    async get(id) {
      const m = must(await supabase.from('movies').select('*').eq('id', id).maybeSingle());
      if (!m) throw new Error('Movie not found');
      return (await withRatings([m]))[0];
    },
    async create(data) {
      return must(await supabase.from('movies').insert(data).select().single());
    },
    async update(id, data) {
      return must(await supabase.from('movies').update(data).eq('id', id).select().single());
    },
    async remove(id) {
      const { error } = await supabase.from('movies').delete().eq('id', id);
      if (error) throw new Error(error.code === '23503' ? 'This movie has bookings. Mark it as Coming Soon instead of deleting.' : error.message);
    },
    async uploadImage(file) {
      const path = `${Date.now()}-${file.name.replace(/[^\w.-]/g, '_')}`;
      must(await supabase.storage.from('posters').upload(path, file, { upsert: false, contentType: file.type }));
      return supabase.storage.from('posters').getPublicUrl(path).data.publicUrl;
    },
  },

  cinemas: {
    async list() {
      return must(await supabase.from('cinemas').select('*, screens(*)').order('name'));
    },
    async create(data) {
      return must(await supabase.from('cinemas').insert(data).select().single());
    },
    async update(id, data) {
      must(await supabase.from('cinemas').update(data).eq('id', id));
    },
    async remove(id) {
      const { error } = await supabase.from('cinemas').delete().eq('id', id);
      if (error) throw new Error(error.code === '23503' ? 'This cinema has bookings and cannot be deleted.' : error.message);
    },
    async saveScreen({ id, ...screen }) {
      delete screen.cinema;
      if (id) return must(await supabase.from('screens').update(screen).eq('id', id).select().single());
      return must(await supabase.from('screens').insert(screen).select().single());
    },
    async removeScreen(id) {
      const { error } = await supabase.from('screens').delete().eq('id', id);
      if (error) throw new Error(error.code === '23503' ? 'This screen has bookings and cannot be deleted.' : error.message);
    },
  },

  shows: {
    async list({ movieId, date, from } = {}) {
      let q = supabase.from('shows').select(SHOW_SELECT).order('show_date').order('show_time');
      if (movieId) q = q.eq('movie_id', movieId);
      if (date) q = q.eq('show_date', date);
      if (from) q = q.gte('show_date', from);
      const rows = must(await q);
      const avail = await availability(rows.map((r) => r.id));
      return rows.map((r) => shapeShow(r, avail));
    },
    async get(id) {
      const s = must(await supabase.from('shows').select(SHOW_SELECT).eq('id', id).maybeSingle());
      if (!s) throw new Error('Show not found');
      return shapeShow(s, await availability([id]));
    },
    async bookedSeats(id) {
      return must(await supabase.rpc('get_booked_seats', { p_show_id: id })) || [];
    },
    async create(data) {
      const { error, data: row } = await supabase.from('shows').insert(data).select().single();
      if (error) throw new Error(error.code === '23505' ? 'This screen already has a show at that date and time.' : error.message);
      return row;
    },
    async update(id, data) {
      must(await supabase.from('shows').update(data).eq('id', id));
    },
    async remove(id) {
      const { error } = await supabase.from('shows').delete().eq('id', id);
      if (error) throw new Error(error.code === '23503' ? 'This show has bookings. Cancel the show instead.' : error.message);
    },
    async autoSchedule(days = 7) {
      return must(await supabase.rpc('generate_schedule', { p_days: days }));
    },
  },

  bookings: {
    async create({ showId, seats, method, paymentRef }) {
      if (seats.length > MAX_SEATS_PER_BOOKING) throw new Error(`You can book up to ${MAX_SEATS_PER_BOOKING} seats at a time.`);
      const id = must(await supabase.rpc('create_booking', { p_show_id: showId, p_seats: seats, p_method: method, p_payment_ref: paymentRef }));
      return supabaseApi.bookings.get(id);
    },
    async get(id) {
      const col = /^SF/i.test(id) ? 'booking_code' : 'id';
      const b = must(await supabase.from('bookings').select(BOOKING_SELECT).eq(col, id).maybeSingle());
      if (!b) throw new Error('Booking not found');
      return shapeBooking(b);
    },
    async mine() {
      const me = await uid();
      const rows = must(await supabase.from('bookings').select(BOOKING_SELECT).eq('user_id', me).order('created_at', { ascending: false }));
      return rows.map((b) => shapeBooking(b));
    },
    async cancel(id) {
      must(await supabase.rpc('cancel_booking', { p_booking_id: id }));
    },
    async all() {
      const rows = must(await supabase.from('bookings').select(BOOKING_SELECT).order('created_at', { ascending: false }).limit(1000));
      const users = must(await supabase.from('profiles').select('id, name, email, phone'));
      const map = new Map(users.map((u) => [u.id, u]));
      return rows.map((b) => shapeBooking(b, map));
    },
    async setStatus(id, status) {
      if (status === 'cancelled') return supabaseApi.bookings.cancel(id);
      must(await supabase.from('bookings').update({ status }).eq('id', id));
    },
  },

  favorites: {
    async list() {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return [];
      const rows = must(await supabase.from('favorites').select('movie:movies(*)').order('created_at', { ascending: false }));
      return withRatings(rows.map((r) => r.movie).filter(Boolean));
    },
    async ids() {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return [];
      return must(await supabase.from('favorites').select('movie_id')).map((r) => r.movie_id);
    },
    async add(movieId) {
      const user_id = await uid();
      const { error } = await supabase.from('favorites').insert({ user_id, movie_id: movieId });
      if (error && error.code !== '23505') throw new Error(error.message);
    },
    async remove(movieId) {
      const user_id = await uid();
      must(await supabase.from('favorites').delete().eq('user_id', user_id).eq('movie_id', movieId));
    },
  },

  reviews: {
    async list(movieId) {
      return must(await supabase.from('reviews').select('*').eq('movie_id', movieId).order('created_at', { ascending: false }));
    },
    async add({ movieId, rating, comment }) {
      const user_id = await uid();
      const { error } = await supabase.from('reviews').insert({ user_id, movie_id: movieId, rating, comment });
      if (error) throw new Error(error.code === '23505' ? 'You have already reviewed this movie. Edit your existing review instead.' : error.message);
    },
    async update(id, { rating, comment }) {
      must(await supabase.from('reviews').update({ rating, comment, updated_at: new Date().toISOString() }).eq('id', id));
    },
    async remove(id) {
      must(await supabase.from('reviews').delete().eq('id', id));
    },
  },

  notifications: {
    async list() {
      const { data: s } = await supabase.auth.getSession();
      if (!s.session) return [];
      return must(await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(30));
    },
    async markAllRead() {
      const me = await uid();
      must(await supabase.from('notifications').update({ read: true }).eq('user_id', me).eq('read', false));
    },
    async clear() {
      const me = await uid();
      must(await supabase.from('notifications').delete().eq('user_id', me));
    },
  },

  admin: {
    async customers() {
      const users = must(await supabase.from('profiles').select('*').order('created_at', { ascending: false }));
      const bookings = must(await supabase.from('bookings').select('user_id, total, status'));
      return users.map((u) => {
        const bs = bookings.filter((b) => b.user_id === u.id);
        return { ...u, booking_count: bs.length, total_spent: bs.filter((b) => b.status !== 'cancelled').reduce((s, b) => s + b.total, 0) };
      });
    },
    async updateCustomer(id, patch) {
      const me = await uid();
      if (id === me && (patch.role === 'customer' || patch.blocked)) throw new Error('You cannot demote or block your own admin account.');
      must(await supabase.from('profiles').update(patch).eq('id', id));
    },
  },
};
