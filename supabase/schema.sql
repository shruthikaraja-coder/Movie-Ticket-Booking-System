-- =====================================================================
-- ShruthiFlix – Supabase PostgreSQL schema
-- Run this whole file once in the Supabase SQL editor, then run seed.sql.
-- =====================================================================

-- ---------- Tables ----------------------------------------------------

create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  name        text not null default '',
  phone       text default '',
  city        text default 'Chennai',
  role        text not null default 'customer' check (role in ('customer', 'admin')),
  blocked     boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists public.movies (
  id           text primary key default gen_random_uuid()::text,
  title        text not null,
  tagline      text default '',
  description  text default '',
  genres       text[] not null default '{}',
  language     text not null default 'English',
  duration     int  not null check (duration > 0),
  certificate  text not null default 'UA',
  rating       numeric(3,1) not null default 0 check (rating between 0 and 10),
  release_date date,
  status       text not null default 'now_showing' check (status in ('now_showing', 'coming_soon')),
  poster_url   text,
  backdrop_url text,
  trailer_url  text,
  director     text default '',
  "cast"       jsonb not null default '[]',
  popularity   int not null default 50,
  featured     boolean not null default false,
  created_at   timestamptz not null default now()
);

create table if not exists public.cinemas (
  id         text primary key default gen_random_uuid()::text,
  name       text not null,
  location   text not null,
  city       text not null default 'Chennai',
  amenities  text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.screens (
  id            text primary key default gen_random_uuid()::text,
  cinema_id     text not null references public.cinemas(id) on delete cascade,
  name          text not null,
  type          text not null default 'Standard',
  layout        jsonb not null,           -- {cols, aisles[], disabled[], sections:[{category, rows[]}]}
  price_silver  int not null default 150 check (price_silver >= 0),
  price_gold    int not null default 220 check (price_gold >= 0),
  price_premium int not null default 350 check (price_premium >= 0)
);

-- Physical seats, generated automatically from screens.layout (see trigger below)
create table if not exists public.seats (
  id          uuid primary key default gen_random_uuid(),
  screen_id   text not null references public.screens(id) on delete cascade,
  label       text not null,
  row_label   text not null,
  seat_number int  not null,
  category    text not null check (category in ('silver', 'gold', 'premium')),
  unique (screen_id, label)
);

create table if not exists public.shows (
  id            text primary key default gen_random_uuid()::text,
  movie_id      text not null references public.movies(id) on delete cascade,
  screen_id     text not null references public.screens(id) on delete cascade,
  show_date     date not null,
  show_time     time not null,
  price_silver  int not null check (price_silver >= 0),
  price_gold    int not null check (price_gold >= 0),
  price_premium int not null check (price_premium >= 0),
  status        text not null default 'active' check (status in ('active', 'cancelled')),
  blocked_seats text[] not null default '{}',   -- seats sold at the box office / held
  created_at    timestamptz not null default now(),
  unique (screen_id, show_date, show_time)
);
create index if not exists shows_movie_date_idx on public.shows (movie_id, show_date);

create table if not exists public.bookings (
  id              uuid primary key default gen_random_uuid(),
  booking_code    text not null unique,
  user_id         uuid not null references public.profiles(id) on delete cascade,
  show_id         text not null references public.shows(id) on delete restrict,
  quantity        int  not null check (quantity between 1 and 10),
  subtotal        int  not null,
  convenience_fee int  not null,
  total           int  not null,
  status          text not null default 'confirmed' check (status in ('confirmed', 'cancelled', 'completed')),
  payment_status  text not null default 'paid' check (payment_status in ('pending', 'paid', 'refunded', 'failed')),
  payment_method  text,
  cancelled_at    timestamptz,
  created_at      timestamptz not null default now()
);
create index if not exists bookings_user_idx on public.bookings (user_id);

create table if not exists public.booking_seats (
  id          uuid primary key default gen_random_uuid(),
  booking_id  uuid not null references public.bookings(id) on delete cascade,
  show_id     text not null references public.shows(id) on delete restrict,
  seat_id     uuid references public.seats(id) on delete set null,
  seat_label  text not null,
  category    text not null,
  price       int  not null,
  active      boolean not null default true
);
-- DATABASE-LEVEL GUARANTEE: a seat can only be held by one active booking per show.
create unique index if not exists booking_seats_unique_active on public.booking_seats (show_id, seat_label) where active;

create table if not exists public.payments (
  id              uuid primary key default gen_random_uuid(),
  booking_id      uuid not null references public.bookings(id) on delete cascade,
  user_id         uuid not null references public.profiles(id) on delete cascade,
  amount          int  not null,
  method          text not null,
  status          text not null default 'success' check (status in ('success', 'failed', 'refunded')),
  transaction_ref text,
  created_at      timestamptz not null default now()
);

create table if not exists public.favorites (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  movie_id   text not null references public.movies(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, movie_id)
);

create table if not exists public.reviews (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  movie_id   text not null references public.movies(id) on delete cascade,
  user_name  text not null default 'Moviegoer',
  rating     int  not null check (rating between 1 and 5),
  comment    text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  unique (user_id, movie_id)          -- one review per user per movie
);

create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references public.profiles(id) on delete cascade,
  title      text not null,
  body       text not null default '',
  link       text,
  read       boolean not null default false,
  created_at timestamptz not null default now()
);

create or replace view public.movie_ratings as
  select movie_id, avg(rating)::numeric(3,2) as avg_user_rating, count(*)::int as review_count
  from public.reviews group by movie_id;

-- ---------- Helpers & triggers ---------------------------------------

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- create a profile for every new auth user
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name, phone)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)), coalesce(new.raw_user_meta_data->>'phone', ''));
  insert into public.notifications (user_id, title, body, link)
  values (new.id, 'Welcome to ShruthiFlix! 🍿', 'Your account is ready. Grab your favourite seats before they are gone.', '/movies');
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- customers cannot promote themselves or unblock themselves
create or replace function public.protect_profile_fields() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.role := old.role;
    new.blocked := old.blocked;
    new.email := old.email;
  end if;
  return new;
end $$;
drop trigger if exists trg_protect_profile on public.profiles;
create trigger trg_protect_profile before update on public.profiles for each row execute function public.protect_profile_fields();

-- keep the seats table in sync with each screen's layout
create or replace function public.sync_screen_seats() returns trigger
language plpgsql security definer set search_path = public as $$
declare sec jsonb; r text; n int; dis text[];
begin
  select coalesce(array_agg(x), '{}') into dis from jsonb_array_elements_text(coalesce(new.layout->'disabled', '[]'::jsonb)) x;
  delete from public.seats where screen_id = new.id;
  for sec in select * from jsonb_array_elements(new.layout->'sections') loop
    for r in select * from jsonb_array_elements_text(sec->'rows') loop
      for n in 1..(new.layout->>'cols')::int loop
        if not ((r || n) = any(dis)) then
          insert into public.seats (screen_id, label, row_label, seat_number, category) values (new.id, r || n, r, n, sec->>'category');
        end if;
      end loop;
    end loop;
  end loop;
  return new;
end $$;
drop trigger if exists trg_screen_seats on public.screens;
create trigger trg_screen_seats after insert or update of layout on public.screens for each row execute function public.sync_screen_seats();

-- stamp reviewer name & owner
create or replace function public.stamp_review() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.user_id := coalesce(auth.uid(), new.user_id);
  end if;
  select coalesce(nullif(name, ''), 'Moviegoer') into new.user_name from public.profiles where id = new.user_id;
  return new;
end $$;
drop trigger if exists trg_stamp_review on public.reviews;
create trigger trg_stamp_review before insert or update on public.reviews for each row execute function public.stamp_review();

-- ---------- Booking logic (security definer RPCs) ---------------------

create or replace function public.get_booked_seats(p_show_id text) returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct x), '{}') from (
    select unnest(blocked_seats) as x from public.shows where id = p_show_id
    union all
    select seat_label from public.booking_seats where show_id = p_show_id and active
  ) t;
$$;

create or replace function public.show_availability(p_show_ids text[])
returns table (show_id text, total_seats int, booked int)
language sql stable security definer set search_path = public as $$
  select s.id,
         (select count(*)::int from public.seats st where st.screen_id = s.screen_id),
         (select count(distinct x)::int from (
            select unnest(s.blocked_seats) as x
            union all
            select bs.seat_label from public.booking_seats bs where bs.show_id = s.id and bs.active) t)
  from public.shows s where s.id = any(p_show_ids);
$$;

create or replace function public.create_booking(p_show_id text, p_seats text[], p_method text, p_payment_ref text default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_show public.shows%rowtype;
  v_booking uuid;
  v_sub int;
  v_qty int;
  v_bad text[];
  v_taken text[];
  v_code text;
  v_title text;
  v_fee constant int := 30;  -- ₹ per ticket, keep in sync with src/lib/format.js
begin
  if v_user is null then raise exception 'Please sign in to continue.'; end if;
  if exists (select 1 from public.profiles where id = v_user and blocked) then raise exception 'This account has been suspended.'; end if;
  if p_method not in ('upi', 'debit_card', 'credit_card', 'netbanking') then raise exception 'Unsupported payment method.'; end if;

  -- lock the show row: concurrent bookings for the same show are serialised
  select * into v_show from public.shows where id = p_show_id for update;
  if not found or v_show.status <> 'active' then raise exception 'This show is no longer available.'; end if;
  if (v_show.show_date + v_show.show_time) < (now() at time zone 'Asia/Kolkata') - interval '10 minutes' then
    raise exception 'Booking for this show has closed.';
  end if;

  select array_agg(distinct s) into p_seats from unnest(p_seats) s;
  v_qty := coalesce(array_length(p_seats, 1), 0);
  if v_qty = 0 then raise exception 'Select at least one seat.'; end if;
  if v_qty > 10 then raise exception 'You can book up to 10 seats at a time.'; end if;

  select array_agg(s) into v_bad from unnest(p_seats) s
   where not exists (select 1 from public.seats st where st.screen_id = v_show.screen_id and st.label = s);
  if v_bad is not null then raise exception 'Seat % does not exist.', array_to_string(v_bad, ', '); end if;

  select array_agg(s) into v_taken from unnest(p_seats) s
   where s = any(v_show.blocked_seats)
      or exists (select 1 from public.booking_seats b where b.show_id = p_show_id and b.seat_label = s and b.active);
  if v_taken is not null then raise exception 'SEAT_TAKEN:%', array_to_string(v_taken, ','); end if;

  -- prices are always computed on the server
  select sum(case st.category when 'silver' then v_show.price_silver when 'gold' then v_show.price_gold else v_show.price_premium end)
    into v_sub from public.seats st where st.screen_id = v_show.screen_id and st.label = any(p_seats);

  v_code := 'SF' || to_char(now() at time zone 'Asia/Kolkata', 'YYMMDD') || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));

  insert into public.bookings (booking_code, user_id, show_id, quantity, subtotal, convenience_fee, total, status, payment_status, payment_method)
  values (v_code, v_user, p_show_id, v_qty, v_sub, v_qty * v_fee, v_sub + v_qty * v_fee, 'confirmed', 'paid', p_method)
  returning id into v_booking;

  insert into public.booking_seats (booking_id, show_id, seat_id, seat_label, category, price, active)
  select v_booking, p_show_id, st.id, st.label, st.category,
         case st.category when 'silver' then v_show.price_silver when 'gold' then v_show.price_gold else v_show.price_premium end, true
    from public.seats st where st.screen_id = v_show.screen_id and st.label = any(p_seats);

  insert into public.payments (booking_id, user_id, amount, method, status, transaction_ref)
  values (v_booking, v_user, v_sub + v_qty * v_fee, p_method, 'success', p_payment_ref);

  select title into v_title from public.movies where id = v_show.movie_id;
  insert into public.notifications (user_id, title, body, link)
  values (v_user, 'Booking confirmed 🎟️', v_title || ' • ' || array_to_string(p_seats, ', ') || ' • ' || v_code, '/booking/' || v_booking);

  return v_booking;
exception
  when unique_violation then
    raise exception 'SEAT_TAKEN:%', array_to_string(p_seats, ',');
end $$;

create or replace function public.cancel_booking(p_booking_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare b public.bookings%rowtype; s public.shows%rowtype;
begin
  select * into b from public.bookings where id = p_booking_id for update;
  if not found or (b.user_id <> auth.uid() and not public.is_admin()) then raise exception 'Booking not found'; end if;
  if b.status <> 'confirmed' then raise exception 'Only confirmed bookings can be cancelled.'; end if;
  select * into s from public.shows where id = b.show_id;
  if not public.is_admin() and (s.show_date + s.show_time) < (now() at time zone 'Asia/Kolkata') then
    raise exception 'This show has already started.';
  end if;
  update public.bookings set status = 'cancelled', payment_status = 'refunded', cancelled_at = now() where id = b.id;
  update public.booking_seats set active = false where booking_id = b.id;
  update public.payments set status = 'refunded' where booking_id = b.id;
  insert into public.notifications (user_id, title, body, link)
  values (b.user_id, 'Booking cancelled', 'Refund of ₹' || b.total || ' for ' || b.booking_code || ' has been initiated to your original payment method.', '/booking/' || b.id);
end $$;

-- Rolling schedule generator (4 shows per screen per day) with simulated box-office occupancy.
create or replace function public._generate_schedule(p_days int) returns int
language plpgsql security definer set search_path = public as $$
declare
  v_slots time[] := array['09:30', '13:15', '17:00', '21:15']::time[];
  v_movies text[];
  v_n int; v_created int := 0; d int; k int; si int := 0;
  scr record; v_date date; v_movie text; v_id text;
begin
  select array_agg(id order by popularity desc, id) into v_movies from public.movies where status = 'now_showing';
  v_n := coalesce(array_length(v_movies, 1), 0);
  if v_n = 0 then return 0; end if;
  for scr in select * from public.screens order by cinema_id, id loop
    for d in 0..(p_days - 1) loop
      v_date := (now() at time zone 'Asia/Kolkata')::date + d;
      for k in 1..4 loop
        v_movie := v_movies[1 + ((si * 3 + (k - 1) * 5 + (v_date - date '1970-01-01')) % v_n)];
        insert into public.shows (movie_id, screen_id, show_date, show_time, price_silver, price_gold, price_premium, blocked_seats)
        values (v_movie, scr.id, v_date, v_slots[k], scr.price_silver, scr.price_gold, scr.price_premium,
                coalesce((select array_agg(label) from public.seats st where st.screen_id = scr.id
                          and random() < least(0.75, 0.12 + k * 0.07 + random() * 0.15 - d * 0.03)), '{}'))
        on conflict (screen_id, show_date, show_time) do nothing
        returning id into v_id;
        if v_id is not null then v_created := v_created + 1; end if;
        v_id := null;
      end loop;
    end loop;
    si := si + 1;
  end loop;
  return v_created;
end $$;
revoke all on function public._generate_schedule(int) from public, anon, authenticated;

create or replace function public.generate_schedule(p_days int default 7) returns int
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'Admin access required.'; end if;
  return public._generate_schedule(least(greatest(p_days, 1), 14));
end $$;

-- ---------- Row Level Security --------------------------------------

alter table public.profiles      enable row level security;
alter table public.movies        enable row level security;
alter table public.cinemas       enable row level security;
alter table public.screens       enable row level security;
alter table public.seats         enable row level security;
alter table public.shows         enable row level security;
alter table public.bookings      enable row level security;
alter table public.booking_seats enable row level security;
alter table public.payments      enable row level security;
alter table public.favorites     enable row level security;
alter table public.reviews       enable row level security;
alter table public.notifications enable row level security;

-- profiles
drop policy if exists "profiles self read" on public.profiles;
create policy "profiles self read" on public.profiles for select using (id = auth.uid() or public.is_admin());
drop policy if exists "profiles self update" on public.profiles;
create policy "profiles self update" on public.profiles for update using (id = auth.uid() or public.is_admin());

-- catalogue: public read, admin write
do $$
declare t text;
begin
  foreach t in array array['movies', 'cinemas', 'screens', 'seats', 'shows'] loop
    execute format('drop policy if exists "%1$s public read" on public.%1$s', t);
    execute format('create policy "%1$s public read" on public.%1$s for select using (true)', t);
    execute format('drop policy if exists "%1$s admin write" on public.%1$s', t);
    execute format('create policy "%1$s admin write" on public.%1$s for all using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

-- bookings: owners read; inserts only through create_booking(); admins manage
drop policy if exists "bookings owner read" on public.bookings;
create policy "bookings owner read" on public.bookings for select using (user_id = auth.uid() or public.is_admin());
drop policy if exists "bookings admin update" on public.bookings;
create policy "bookings admin update" on public.bookings for update using (public.is_admin()) with check (public.is_admin());

drop policy if exists "booking seats owner read" on public.booking_seats;
create policy "booking seats owner read" on public.booking_seats for select
  using (public.is_admin() or exists (select 1 from public.bookings b where b.id = booking_id and b.user_id = auth.uid()));

drop policy if exists "payments owner read" on public.payments;
create policy "payments owner read" on public.payments for select using (user_id = auth.uid() or public.is_admin());

-- favorites: fully private per user
drop policy if exists "favorites own" on public.favorites;
create policy "favorites own" on public.favorites for all using (user_id = auth.uid()) with check (user_id = auth.uid());

-- reviews: public read, owner write
drop policy if exists "reviews public read" on public.reviews;
create policy "reviews public read" on public.reviews for select using (true);
drop policy if exists "reviews owner insert" on public.reviews;
create policy "reviews owner insert" on public.reviews for insert with check (auth.uid() is not null and user_id = auth.uid());
drop policy if exists "reviews owner update" on public.reviews;
create policy "reviews owner update" on public.reviews for update using (user_id = auth.uid() or public.is_admin());
drop policy if exists "reviews owner delete" on public.reviews;
create policy "reviews owner delete" on public.reviews for delete using (user_id = auth.uid() or public.is_admin());

-- notifications
drop policy if exists "notifications own" on public.notifications;
create policy "notifications own" on public.notifications for select using (user_id = auth.uid());
drop policy if exists "notifications own update" on public.notifications;
create policy "notifications own update" on public.notifications for update using (user_id = auth.uid());
drop policy if exists "notifications own delete" on public.notifications;
create policy "notifications own delete" on public.notifications for delete using (user_id = auth.uid());

grant select on public.movie_ratings to anon, authenticated;
grant execute on function public.get_booked_seats(text), public.show_availability(text[]) to anon, authenticated;
grant execute on function public.create_booking(text, text[], text, text), public.cancel_booking(uuid), public.generate_schedule(int) to authenticated;

-- ---------- Storage bucket for posters --------------------------------
insert into storage.buckets (id, name, public) values ('posters', 'posters', true) on conflict (id) do nothing;
drop policy if exists "posters public read" on storage.objects;
create policy "posters public read" on storage.objects for select using (bucket_id = 'posters');
drop policy if exists "posters admin write" on storage.objects;
create policy "posters admin write" on storage.objects for insert with check (bucket_id = 'posters' and public.is_admin());
drop policy if exists "posters admin delete" on storage.objects;
create policy "posters admin delete" on storage.objects for delete using (bucket_id = 'posters' and public.is_admin());
