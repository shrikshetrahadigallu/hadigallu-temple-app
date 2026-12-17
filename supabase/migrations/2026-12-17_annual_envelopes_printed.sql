alter table public.bookings add column if not exists env_printed jsonb not null default '{}'::jsonb;

-- Mark / unmark the 12 annual-pooja envelopes of one seva in a booking as printed.
create or replace function public.set_env_printed(p_id uuid, p_seva_ids int[], p_printed boolean)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare r jsonb; s int;
begin
  if not (has_perm('prints') or has_perm('counter')) then raise exception 'ಅನುಮತಿ ಇಲ್ಲ'; end if;
  select env_printed into r from bookings where id = p_id and status <> 'cancelled' for update;
  if not found then raise exception 'ಬುಕಿಂಗ್ ಸಿಗಲಿಲ್ಲ'; end if;
  foreach s in array p_seva_ids loop
    if p_printed then
      r := r || jsonb_build_object(s::text, coalesce(r -> s::text, jsonb_build_object('at', now(), 'by', auth.uid())));
    else
      r := r - s::text;
    end if;
  end loop;
  update bookings set env_printed = r where id = p_id;
  return r;
end $$;
revoke all on function public.set_env_printed(uuid, int[], boolean) from public, anon;
grant execute on function public.set_env_printed(uuid, int[], boolean) to authenticated;
