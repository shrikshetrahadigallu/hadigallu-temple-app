-- Lekka Pustaka: allow daily income and expense entries in the same table.
alter table public.kelsa_docs drop constraint kelsa_docs_col_check, add constraint kelsa_docs_col_check check (col in ('people','attendance','payments','materials','trades','measures','machines','vehicles','daily'));
comment on table public.kelsa_docs is 'Lekka Pustaka: daily accounts, workers and construction work register (/lekka/). Admin only.';
