create extension if not exists pg_trgm with schema public;
create index if not exists products_title_trgm_idx on public.products using gin (title public.gin_trgm_ops);
