-- Checkout can allocate an available key once. Subsequent row changes and
-- deletes are rejected, including changes by trusted application writers.
create function public.protect_allocated_demo_key() returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'Allocated demo keys are immutable' using errcode = '23514';
end;
$$;

revoke all on function public.protect_allocated_demo_key() from public, anon, authenticated;

create trigger protect_allocated_demo_key
before update or delete on public.digital_keys
for each row when (old.allocated_order_item_id is not null)
execute function public.protect_allocated_demo_key();
