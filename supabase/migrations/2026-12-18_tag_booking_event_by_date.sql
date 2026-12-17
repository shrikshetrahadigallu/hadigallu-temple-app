-- Bookings made by date (no utsava chosen) are tagged with the utsava on that date,
-- so ಸಂಕ್ರಮಣ registers / sankalpa lists / dashboard still count them.
create or replace function public._tag_event_by_date() returns trigger language plpgsql security definer set search_path to 'public' as $$
begin
  if new.event_id is null and new.seva_date is not null then
    select e.id into new.event_id from events e
     where e.event_date = new.seva_date
     order by (e.name_kn like '%ಸಂಕ್ರಮಣ%') desc, e.id limit 1;
  end if;
  return new;
end $$;
drop trigger if exists bookings_tag_event on public.bookings;
create trigger bookings_tag_event before insert on public.bookings for each row execute function public._tag_event_by_date();
