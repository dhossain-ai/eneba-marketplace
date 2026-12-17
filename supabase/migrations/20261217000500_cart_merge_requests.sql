create table public.cart_merge_requests (
 user_id uuid not null references public.profiles(id),
 operation_id uuid not null,
 request_hash text not null,
 result jsonb not null,
 created_at timestamptz not null default now(),
 primary key(user_id, operation_id)
);
revoke all on public.cart_merge_requests from anon, authenticated;
alter table public.cart_merge_requests enable row level security;
