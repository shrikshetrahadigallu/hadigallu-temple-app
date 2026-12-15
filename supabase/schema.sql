-- =====================================================================
--  ಶ್ರೀ ಅಭಯಲಕ್ಷ್ಮೀನೃಸಿಂಹ ದೇವಸ್ಥಾನ, ಹಾದಿಗಲ್ಲು — Temple App database
--  Phase 1: settings, sevas, events, bookings, receipts, devotees, staff
--  Paste this whole file in Supabase → SQL Editor → New query → Run.
--  Safe to run only once on a new, empty project.
-- =====================================================================

-- ---------- 1. Staff profiles (login users) ----------
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null default '',
  email       text,
  role        text not null default 'staff' check (role in ('admin','staff')),
  active      boolean not null default false,
  created_at  timestamptz not null default now()
);

-- The very first login user becomes the active admin. Everyone added later
-- starts as an inactive staff member until the admin switches them on.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare first_user boolean;
begin
  select not exists (select 1 from public.profiles) into first_user;
  insert into public.profiles (id, email, full_name, role, active)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name',''),
          case when first_user then 'admin' else 'staff' end, first_user);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function public.handle_new_user();

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active);
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active and role = 'admin');
$$;

-- ---------- 2. Temple settings (one row) ----------
create table public.settings (
  id          int primary key default 1 check (id = 1),
  temple_name text not null,
  address     text not null default '',
  upi_id      text not null default '',
  upi_payee   text not null default '',
  whatsapp    text not null default '',
  email       text not null default '',
  updated_at  timestamptz not null default now()
);

-- ---------- 3. Seva groups, sevas, events ----------
create table public.seva_groups (
  id       serial primary key,
  code     text unique not null,
  name_kn  text not null,
  name_en  text not null default '',
  sort     int not null default 0
);

create table public.sevas (
  id        serial primary key,
  group_id  int not null references public.seva_groups(id),
  name_kn   text not null,
  name_en   text not null default '',
  price     int not null default 0 check (price >= 0),  -- 0 = amount decided at the counter
  active    boolean not null default true,
  sort      int not null default 0
);

create table public.events (
  id           serial primary key,
  group_id     int not null references public.seva_groups(id),
  name_kn      text not null,
  event_date   date,             -- empty = devotee chooses the date (daily homa etc.)
  booking_open boolean not null default true,
  note         text not null default '',
  created_at   timestamptz not null default now()
);

-- ---------- 4. Devotees ----------
create table public.devotees (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  phone       text unique,
  gotra       text not null default '',
  nakshatra   text not null default '',
  rashi       text not null default '',
  family      jsonb not null default '[]'::jsonb,
  address     text not null default '',
  pincode     text not null default '',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- ---------- 5. Bookings & receipts ----------
create sequence public.receipt_seq start 1;

create table public.bookings (
  id           uuid primary key default gen_random_uuid(),
  booking_no   text unique not null,
  event_id     int not null references public.events(id),
  seva_date    date,
  devotee_id   uuid references public.devotees(id),
  name         text not null,
  phone        text not null default '',
  gotra        text not null default '',
  nakshatra    text not null default '',
  rashi        text not null default '',
  family       jsonb not null default '[]'::jsonb,   -- [{name,nakshatra,rashi}]
  address      text not null default '',
  pincode      text not null default '',
  items        jsonb not null,                       -- [{seva_id,name_kn,name_en,price,qty}]
  seva_total   int not null default 0,
  extra        int not null default 0 check (extra >= 0),
  total        int not null default 0,
  source       text not null check (source in ('online','counter')),
  pay_mode     text not null default 'upi' check (pay_mode in ('upi','cash','bank')),
  utr          text not null default '',
  status       text not null default 'pending' check (status in ('pending','confirmed','cancelled')),
  receipt_no   int unique,
  receipt_at   timestamptz,
  prasada      text not null default 'post' check (prasada in ('post','sent','none')),
  note         text not null default '',
  cancel_note  text not null default '',
  created_at   timestamptz not null default now(),
  created_by   uuid references auth.users(id),
  confirmed_by uuid references auth.users(id)
);
create index bookings_event_idx  on public.bookings(event_id);
create index bookings_status_idx on public.bookings(status);
create index bookings_phone_idx  on public.bookings(phone);

-- ---------- 6. Helper: build booking items and save the devotee ----------
create or replace function public._booking_items(p_event int, p_items jsonb, p_office boolean)
returns table(items jsonb, seva_total int)
language plpgsql stable security definer set search_path = public as $$
declare g int;
begin
  select group_id into g from events where id = p_event;
  if g is null then raise exception 'ಉತ್ಸವ ಸಿಗಲಿಲ್ಲ'; end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'ಕನಿಷ್ಠ ಒಂದು ಸೇವೆ ಆಯ್ಕೆ ಮಾಡಿ';
  end if;
  return query
  with req as (
    select (x->>'seva_id')::int as seva_id,
           greatest(1, least(50, coalesce((x->>'qty')::int, 1))) as qty,
           nullif(x->>'price','')::int as custom_price
    from jsonb_array_elements(p_items) x
  ), joined as (
    select s.id, s.name_kn, s.name_en, r.qty,
           case when s.price > 0 then s.price
                when p_office then greatest(0, coalesce(r.custom_price, 0))
                else null end as price
    from req r join sevas s on s.id = r.seva_id and s.group_id = g and s.active
  )
  select jsonb_agg(jsonb_build_object('seva_id', id, 'name_kn', name_kn, 'name_en', name_en,
                                      'price', price, 'qty', qty) order by id),
         sum(price * qty)::int
  from joined
  having count(*) = (select count(*) from req) and bool_and(price is not null);
  if not found then raise exception 'ಆಯ್ಕೆ ಮಾಡಿದ ಸೇವೆ ಸರಿಯಿಲ್ಲ'; end if;
end $$;

create or replace function public._save_devotee(p jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare d uuid; ph text := nullif(trim(coalesce(p->>'phone','')), '');
begin
  if ph is null then return null; end if;
  insert into devotees (name, phone, gotra, nakshatra, rashi, family, address, pincode)
  values (trim(p->>'name'), ph, coalesce(p->>'gotra',''), coalesce(p->>'nakshatra',''),
          coalesce(p->>'rashi',''), coalesce(p->'family','[]'::jsonb),
          coalesce(p->>'address',''), coalesce(p->>'pincode',''))
  on conflict (phone) do update set
    name = excluded.name,
    gotra = case when excluded.gotra <> '' then excluded.gotra else devotees.gotra end,
    nakshatra = case when excluded.nakshatra <> '' then excluded.nakshatra else devotees.nakshatra end,
    rashi = case when excluded.rashi <> '' then excluded.rashi else devotees.rashi end,
    family = case when jsonb_array_length(excluded.family) > 0 then excluded.family else devotees.family end,
    address = case when excluded.address <> '' then excluded.address else devotees.address end,
    pincode = case when excluded.pincode <> '' then excluded.pincode else devotees.pincode end,
    updated_at = now()
  returning id into d;
  return d;
end $$;

create or replace function public._new_booking_no() returns text
language sql volatile as $$
  select 'HDG-' || to_char(now() at time zone 'Asia/Kolkata', 'YYMMDD') || '-' ||
         upper(substr(md5(random()::text || clock_timestamp()::text), 1, 5));
$$;

create or replace function public._clean_family(f jsonb) returns jsonb
language sql immutable as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'name', left(trim(x->>'name'), 100),
           'nakshatra', left(coalesce(x->>'nakshatra',''), 40),
           'rashi', left(coalesce(x->>'rashi',''), 40))), '[]'::jsonb)
  from jsonb_array_elements(case when jsonb_typeof(f) = 'array' then f else '[]'::jsonb end) x
  where trim(coalesce(x->>'name','')) <> '';
$$;

-- ---------- 7. Public booking (devotees, no login) ----------
create or replace function public.create_public_booking(p jsonb)
returns table(booking_no text, total int)
language plpgsql security definer set search_path = public as $$
declare
  ev events%rowtype; it jsonb; st int; ex int; sd date; bno text; dev uuid;
  nm text := left(trim(coalesce(p->>'name','')), 100);
  ph text := regexp_replace(coalesce(p->>'phone',''), '\D', '', 'g');
  ad text := left(trim(coalesce(p->>'address','')), 500);
begin
  select * into ev from events where id = (p->>'event_id')::int;
  if ev.id is null or not ev.booking_open then raise exception 'ಈ ಉತ್ಸವಕ್ಕೆ ಬುಕಿಂಗ್ ಮುಚ್ಚಿದೆ'; end if;
  sd := coalesce(ev.event_date, nullif(p->>'seva_date','')::date);
  if sd is null then raise exception 'ಸೇವೆಯ ದಿನಾಂಕ ಆಯ್ಕೆ ಮಾಡಿ'; end if;
  if sd < (now() at time zone 'Asia/Kolkata')::date then raise exception 'ಈ ದಿನಾಂಕ ಮುಗಿದಿದೆ'; end if;
  if nm = '' then raise exception 'ಹೆಸರು ಬೇಕು'; end if;
  if ph !~ '^[6-9][0-9]{9}$' then raise exception 'ಸರಿಯಾದ 10 ಅಂಕಿಯ ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಬೇಕು'; end if;
  if ad = '' then raise exception 'ವಿಳಾಸ ಬೇಕು'; end if;
  select x.items, x.seva_total into it, st from _booking_items(ev.id, p->'items', false) x;
  ex := greatest(0, least(1000000, coalesce(nullif(p->>'extra','')::int, 0)));
  dev := _save_devotee(jsonb_build_object('name', nm, 'phone', ph, 'gotra', p->>'gotra',
           'nakshatra', p->>'nakshatra', 'rashi', p->>'rashi', 'family', _clean_family(p->'family'),
           'address', ad, 'pincode', p->>'pincode'));
  loop
    bno := _new_booking_no();
    exit when not exists (select 1 from bookings b where b.booking_no = bno);
  end loop;
  insert into bookings (booking_no, event_id, seva_date, devotee_id, name, phone, gotra, nakshatra, rashi,
                        family, address, pincode, items, seva_total, extra, total, source, pay_mode, utr,
                        prasada, status)
  values (bno, ev.id, sd, dev, nm, ph, left(coalesce(p->>'gotra',''),60), left(coalesce(p->>'nakshatra',''),40),
          left(coalesce(p->>'rashi',''),40), _clean_family(p->'family'), ad,
          left(regexp_replace(coalesce(p->>'pincode',''), '\D', '', 'g'), 6), it, st, ex, st + ex,
          'online', 'upi', left(coalesce(p->>'utr',''), 40),
          case when coalesce((p->>'no_post')::boolean, false) then 'none' else 'post' end, 'pending');
  return query select bno, st + ex;
end $$;

-- ---------- 8. Office booking (counter) — staff only ----------
create or replace function public.create_office_booking(p jsonb)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  ev events%rowtype; it jsonb; st int; ex int; sd date; bno text; dev uuid; bid uuid;
  nm text := left(trim(coalesce(p->>'name','')), 100);
  ph text := regexp_replace(coalesce(p->>'phone',''), '\D', '', 'g');
  pm text := coalesce(p->>'pay_mode', 'cash');
begin
  if not is_staff() then raise exception 'ಅನುಮತಿ ಇಲ್ಲ'; end if;
  select * into ev from events where id = (p->>'event_id')::int;
  if ev.id is null then raise exception 'ಉತ್ಸವ ಸಿಗಲಿಲ್ಲ'; end if;
  sd := coalesce(nullif(p->>'seva_date','')::date, ev.event_date);
  if nm = '' then raise exception 'ಹೆಸರು ಬೇಕು'; end if;
  if ph <> '' and ph !~ '^[6-9][0-9]{9}$' then raise exception 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ ಸರಿಯಿಲ್ಲ'; end if;
  if pm not in ('upi','cash','bank') then raise exception 'ಪಾವತಿ ವಿಧಾನ ಸರಿಯಿಲ್ಲ'; end if;
  select x.items, x.seva_total into it, st from _booking_items(ev.id, p->'items', true) x;
  ex := greatest(0, least(10000000, coalesce(nullif(p->>'extra','')::int, 0)));
  if st + ex <= 0 then raise exception 'ಮೊತ್ತ ಸೊನ್ನೆ ಆಗಬಾರದು'; end if;
  dev := _save_devotee(jsonb_build_object('name', nm, 'phone', ph, 'gotra', p->>'gotra',
           'nakshatra', p->>'nakshatra', 'rashi', p->>'rashi', 'family', _clean_family(p->'family'),
           'address', p->>'address', 'pincode', p->>'pincode'));
  loop
    bno := _new_booking_no();
    exit when not exists (select 1 from bookings b where b.booking_no = bno);
  end loop;
  insert into bookings (booking_no, event_id, seva_date, devotee_id, name, phone, gotra, nakshatra, rashi,
                        family, address, pincode, items, seva_total, extra, total, source, pay_mode, utr,
                        prasada, note, status, receipt_no, receipt_at, created_by, confirmed_by)
  values (bno, ev.id, sd, dev, nm, ph, coalesce(p->>'gotra',''), coalesce(p->>'nakshatra',''),
          coalesce(p->>'rashi',''), _clean_family(p->'family'), coalesce(p->>'address',''),
          regexp_replace(coalesce(p->>'pincode',''), '\D', '', 'g'), it, st, ex, st + ex,
          'counter', pm, coalesce(p->>'utr',''),
          case when coalesce((p->>'no_post')::boolean, true) then 'none' else 'post' end,
          coalesce(p->>'note',''), 'confirmed', nextval('receipt_seq'), now(), auth.uid(), auth.uid())
  returning id into bid;
  return bid;
end $$;

-- ---------- 9. Confirm an online booking → official receipt number ----------
create or replace function public.confirm_booking(p_id uuid, p_pay_mode text default null, p_utr text default null)
returns int
language plpgsql security definer set search_path = public as $$
declare b bookings%rowtype; n int;
begin
  if not is_staff() then raise exception 'ಅನುಮತಿ ಇಲ್ಲ'; end if;
  select * into b from bookings where id = p_id for update;
  if b.id is null then raise exception 'ಬುಕಿಂಗ್ ಸಿಗಲಿಲ್ಲ'; end if;
  if b.status = 'cancelled' then raise exception 'ರದ್ದಾದ ಬುಕಿಂಗ್'; end if;
  if b.receipt_no is not null then return b.receipt_no; end if;
  n := nextval('receipt_seq');
  update bookings set status = 'confirmed', receipt_no = n, receipt_at = now(), confirmed_by = auth.uid(),
         pay_mode = coalesce(nullif(p_pay_mode,''), pay_mode), utr = coalesce(p_utr, utr)
   where id = p_id;
  return n;
end $$;

create or replace function public.cancel_booking(p_id uuid, p_note text default '')
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_staff() then raise exception 'ಅನುಮತಿ ಇಲ್ಲ'; end if;
  update bookings set status = 'cancelled', cancel_note = coalesce(p_note,'') where id = p_id;
end $$;

-- Continue numbering from the old receipt book: next receipt gets this number.
create or replace function public.set_next_receipt_no(p_next int)
returns void
language plpgsql security definer set search_path = public as $$
declare used int;
begin
  if not is_admin() then raise exception 'ಅನುಮತಿ ಇಲ್ಲ'; end if;
  select coalesce(max(receipt_no), 0) into used from bookings;
  if p_next <= used then raise exception 'ಈ ಸಂಖ್ಯೆ ಈಗಾಗಲೇ ಬಳಕೆಯಾಗಿದೆ (ಕೊನೆಯ ರಸೀದಿ %)', used; end if;
  perform setval('receipt_seq', p_next, false);
end $$;

create or replace function public.next_receipt_no()
returns int language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if not is_staff() then return null; end if;
  select last_value, is_called into r from receipt_seq;
  return case when r.is_called then r.last_value + 1 else r.last_value end;
end $$;

-- ---------- 10. Security (Row Level Security) ----------
alter table public.profiles    enable row level security;
alter table public.settings    enable row level security;
alter table public.seva_groups enable row level security;
alter table public.sevas       enable row level security;
alter table public.events      enable row level security;
alter table public.devotees    enable row level security;
alter table public.bookings    enable row level security;

-- Public (anyone) can read settings, seva list and events — needed for the booking page.
create policy "read settings"    on public.settings    for select using (true);
create policy "read groups"      on public.seva_groups for select using (true);
create policy "read sevas"       on public.sevas       for select using (true);
create policy "read events"      on public.events      for select using (true);
-- Only admin changes them.
create policy "admin settings"   on public.settings    for update using (is_admin()) with check (is_admin());
create policy "admin groups"     on public.seva_groups for all using (is_admin()) with check (is_admin());
create policy "admin sevas"      on public.sevas       for all using (is_admin()) with check (is_admin());
create policy "admin events"     on public.events      for all using (is_admin()) with check (is_admin());

-- Profiles: everyone sees their own; admin sees and manages all.
create policy "own profile"      on public.profiles for select using (id = auth.uid() or is_admin());
create policy "admin profiles"   on public.profiles for update using (is_admin()) with check (is_admin());

-- Bookings & devotees: active staff only. No deletes — cancel instead.
create policy "staff read bookings"   on public.bookings for select using (is_staff());
create policy "staff edit bookings"   on public.bookings for update using (is_staff()) with check (is_staff());
create policy "staff read devotees"   on public.devotees for select using (is_staff());
create policy "staff edit devotees"   on public.devotees for update using (is_staff()) with check (is_staff());

-- Staff may edit only these booking fields directly (money and receipt numbers stay locked).
revoke update on public.bookings from anon, authenticated;
grant update (name, phone, gotra, nakshatra, rashi, family, address, pincode, prasada, note, utr, seva_date)
  on public.bookings to authenticated;
revoke insert, delete on public.bookings, public.devotees from anon, authenticated;
revoke update on public.profiles from anon, authenticated;
revoke insert, delete on public.profiles from anon, authenticated;
grant  update (role, active, full_name) on public.profiles to authenticated;

-- Functions: who may call what.
revoke execute on function public._booking_items(int, jsonb, boolean) from public, anon, authenticated;
revoke execute on function public._save_devotee(jsonb) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
grant  execute on function public.create_public_booking(jsonb) to anon, authenticated;
revoke execute on function public.create_office_booking(jsonb) from public, anon;
grant  execute on function public.create_office_booking(jsonb) to authenticated;
revoke execute on function public.confirm_booking(uuid, text, text) from public, anon;
grant  execute on function public.confirm_booking(uuid, text, text) to authenticated;
revoke execute on function public.cancel_booking(uuid, text) from public, anon;
grant  execute on function public.cancel_booking(uuid, text) to authenticated;
revoke execute on function public.set_next_receipt_no(int) from public, anon;
grant  execute on function public.set_next_receipt_no(int) to authenticated;
revoke execute on function public.next_receipt_no() from public, anon;
grant  execute on function public.next_receipt_no() to authenticated;

-- ---------- 11. Starting data ----------
insert into public.settings (temple_name, address, upi_id, upi_payee, whatsapp, email) values (
  'ಶ್ರೀ ಅಭಯಲಕ್ಷ್ಮೀನೃಸಿಂಹ ದೇವಸ್ಥಾನ, ಹಾದಿಗಲ್ಲು',
  'ಹಾದಿಗಲ್ಲು, ತೀರ್ಥಹಳ್ಳಿ ತಾಲೂಕು, ಶಿವಮೊಗ್ಗ ಜಿಲ್ಲೆ - 577 422',
  '68901911017875@cnrb', 'SHRI ABHAYA LAKSHMINARASIMHA DEVASTHANA',
  '919663702615', 'shrikshetrahadigallu@gmail.com');

insert into public.seva_groups (code, name_kn, name_en, sort) values
  ('sank',  'ಸಂಕ್ರಮಣ ಸೇವೆ', 'Sankramana', 1),
  ('nav',   'ನವರಾತ್ರಿ ಸೇವೆ', 'Navaratri', 2),
  ('daily', 'ಹೋಮ · ದೀಪ ನಮಸ್ಕಾರ', 'Homa & Deepa Namaskara', 3);

insert into public.sevas (group_id, name_kn, name_en, price, sort)
select g.id, s.kn, s.en, s.price, s.sort from public.seva_groups g join (values
  ('sank','ಶ್ರೀ ಭೂತರಾಜರ ಪೂಜೆ','Bhootarajara Pooje',251,1),
  ('sank','ಸಂಕಲ್ಪ ಸಹಿತ ಶ್ರೀ ಭೂತರಾಜರ ಪೂಜೆ','Bhootarajara Pooje Sankalpa Sahita',501,2),
  ('sank','ಅನ್ನ ಸಂತರ್ಪಣೆ ಕಾಣಿಕೆ','Annasantarpane',1001,3),
  ('sank','ಸರ್ವ ಸೇವೆ','Sarvaseve',501,4),
  ('sank','ಮಹಾಸರ್ವ ಸೇವೆ','Mahasarva Seve',1001,5),
  ('nav','ಚಂಡಿಕಾ ಹೋಮ ಸಂಕಲ್ಪ','Chandika Homa Sankalpa',3001,1),
  ('nav','ಚಂಡಿಕಾ ಪಾರಾಯಣ ಕಾಣಿಕೆ','Chandika Parayana Kanike',1001,2),
  ('nav','ಲಕ್ಷ್ಮೀನಾರಾಯಣ ಹೃದಯ ಪಾರಾಯಣ ಕಾಣಿಕೆ','Lakshminarayana Hrudaya Parayana Kanike',501,3),
  ('nav','ದೀಪ ನಮಸ್ಕಾರ ಕಾಣಿಕೆ','Deepa Namaskara Kanike',2001,4),
  ('nav','ಅಲಂಕಾರ ಸೇವೆ','Alankara Seve',1001,5),
  ('daily','ಚಂಡಿಕಾ ಹೋಮ','Chandika Homa',0,1),
  ('daily','ದೀಪ ನಮಸ್ಕಾರ','Deepa Namaskara',0,2),
  ('daily','ದುರ್ಗಾ ಹೋಮ','Durga Homa',0,3),
  ('daily','ಲಕ್ಷ್ಮೀನಾರಾಯಣ ಹೃದಯ ಹೋಮ','Lakshminarayana Hrudaya Homa',0,4)
) as s(code, kn, en, price, sort) on s.code = g.code;

-- Sankramana dates 2027 (from the seva register — check against the temple panchanga in Settings).
insert into public.events (group_id, name_kn, event_date, booking_open)
select g.id, e.kn, e.d::date, true from public.seva_groups g join (values
  ('ಮಕರ ಸಂಕ್ರಮಣ','2027-01-15'),('ಕುಂಭ ಸಂಕ್ರಮಣ','2027-02-13'),('ಮೀನ ಸಂಕ್ರಮಣ','2027-03-15'),
  ('ಮೇಷ ಸಂಕ್ರಮಣ','2027-04-14'),('ವೃಷಭ ಸಂಕ್ರಮಣ','2027-05-15'),('ಮಿಥುನ ಸಂಕ್ರಮಣ','2027-06-15'),
  ('ಕರ್ಕಾಟಕ ಸಂಕ್ರಮಣ','2027-07-17'),('ಸಿಂಹ ಸಂಕ್ರಮಣ','2027-08-17'),('ಕನ್ಯಾ ಸಂಕ್ರಮಣ','2027-09-17'),
  ('ತುಲಾ ಸಂಕ್ರಮಣ','2027-10-18'),('ವೃಶ್ಚಿಕ ಸಂಕ್ರಮಣ','2027-11-17')
) as e(kn, d) on g.code = 'sank';

insert into public.events (group_id, name_kn, event_date, booking_open)
select id, 'ಹೋಮ · ದೀಪ ನಮಸ್ಕಾರ (ದಿನಾಂಕ ಆಯ್ಕೆ)', null, false from public.seva_groups where code = 'daily';

-- ---------- 12. Hardening (applied after Supabase security check) ----------
alter function public._new_booking_no() set search_path = public;
alter function public._clean_family(jsonb) set search_path = public;
revoke execute on function public._new_booking_no() from public, anon, authenticated;
revoke execute on function public._clean_family(jsonb) from public, anon, authenticated;

-- ---------- 13. Optional events (Settings → ಉತ್ಸವ ಆಯ್ಕೆ) ----------
-- Applied as migration "optional_events": settings.use_events (default off), bookings.event_id nullable,
-- _booking_items / create_public_booking / create_office_booking accept bookings without an event.
-- The updated function bodies live in the Supabase project (Database → Functions).
