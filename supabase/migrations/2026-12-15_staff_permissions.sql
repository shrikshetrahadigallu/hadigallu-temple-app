-- Staff permissions: each staff login gets a list of allowed jobs.
-- Admins can do everything. Enforced in the database (RLS + RPC checks), not only in the app.
--   counter  : issue counter receipts (and see the receipts they issued; look up devotees for auto-fill)
--   register : see the booking register
--   confirm  : confirm online payments and issue receipts
--   edit     : edit booking details
--   cancel   : cancel bookings
--   devotees : see and edit the devotee list
--   prints   : sankalpa list, prasada labels, mark prasada sent

alter table public.profiles
  add column if not exists perms text[] not null default '{counter,register,confirm,prints,devotees}';

create or replace function public.has_perm(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles
                 where id = auth.uid() and active and (role = 'admin' or p = any(perms)));
$$;
revoke all on function public.has_perm(text) from public, anon;
grant execute on function public.has_perm(text) to authenticated;

-- admin may change perms (column-level grant, like role/active/full_name)
grant update (perms) on public.profiles to authenticated;

-- bookings
drop policy if exists "staff read bookings" on public.bookings;
create policy "staff read bookings" on public.bookings for select to authenticated using (
  has_perm('register') or has_perm('prints') or has_perm('confirm')
  or (has_perm('counter') and created_by = auth.uid()));
drop policy if exists "staff edit bookings" on public.bookings;
create policy "staff edit bookings" on public.bookings for update to authenticated
  using (has_perm('edit') or has_perm('prints')) with check (has_perm('edit') or has_perm('prints'));

-- devotees
drop policy if exists "staff read devotees" on public.devotees;
create policy "staff read devotees" on public.devotees for select to authenticated
  using (has_perm('devotees') or has_perm('counter'));
drop policy if exists "staff edit devotees" on public.devotees;
create policy "staff edit devotees" on public.devotees for update to authenticated
  using (has_perm('devotees')) with check (has_perm('devotees'));

-- RPC checks
do $$
declare f record; def text;
begin
  for f in select * from (values
      ('create_office_booking', 'counter'), ('confirm_booking', 'confirm'), ('cancel_booking', 'cancel')) v(fn, perm)
  loop
    select pg_get_functiondef(p.oid) into def from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.proname = f.fn;
    if position('if not is_staff() then' in def) = 0 then raise exception 'unexpected body in %', f.fn; end if;
    execute replace(def, 'if not is_staff() then', format('if not has_perm(%L) then', f.perm));
  end loop;
end $$;
