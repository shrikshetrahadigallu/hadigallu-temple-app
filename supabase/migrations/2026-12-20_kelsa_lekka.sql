-- Kelsa lekka: construction work register (public/kelsa). Admin only, enforced by RLS.
create table public.kelsa_docs (
  col        text not null check (col in ('people','attendance','payments','materials','trades','measures','machines','vehicles')),
  id         text not null check (length(id) between 1 and 400),
  data       jsonb not null check (jsonb_typeof(data) = 'object'),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid(),
  primary key (col, id)
);
comment on table public.kelsa_docs is 'Kelsa lekka: construction work register (kelsa.shrikshetrahadigallu.com). Admin only.';
alter table public.kelsa_docs enable row level security;
revoke all on public.kelsa_docs from public, anon, authenticated;
grant select, insert, update, delete on public.kelsa_docs to authenticated;
create policy "admin kelsa" on public.kelsa_docs for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
