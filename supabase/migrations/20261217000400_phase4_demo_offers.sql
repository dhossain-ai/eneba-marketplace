-- Additional fictional competing offer and inventory; safe to rerun.
insert into public.offers(product_id,seller_id,price_cents)
select p.id,s.id,1999 from public.products p cross join public.sellers s
where p.slug='nebula-quest-demo' and s.display_name='Arcade Harbor'
on conflict(product_id,seller_id) do nothing;
insert into public.digital_keys(offer_id,demo_code)
select o.id,'DEMO-PHASE4-NEBULA-'||n from public.offers o join public.products p on p.id=o.product_id join public.sellers s on s.id=o.seller_id cross join generate_series(1,2) n
where p.slug='nebula-quest-demo' and s.display_name='Arcade Harbor'
on conflict(demo_code) do nothing;
insert into public.offers(product_id,seller_id,price_cents)
select p.id,s.id,2199 from public.products p cross join public.sellers s
where p.slug='ember-vault' and s.display_name='Pixel Lantern'
on conflict(product_id,seller_id) do nothing;
