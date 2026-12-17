insert into public.platforms(slug,label) values ('steam','Steam') on conflict (slug) do nothing;
insert into public.regions(slug,label) values ('global','Global') on conflict (slug) do nothing;
insert into public.sellers(display_name,rating_demo) values ('Pixel Lantern',4.80),('Arcade Harbor',4.65) on conflict (display_name) do nothing;
insert into public.products(slug,title,description,kind,platform_id,region_id,reference_price_cents) select 'nebula-quest-demo','Nebula Quest','Fictional space adventure demonstration game','game_key',p.id,r.id,2499 from public.platforms p cross join public.regions r where p.slug='steam' and r.slug='global' on conflict (slug) do nothing;
insert into public.offers(product_id,seller_id,price_cents) select p.id,s.id,1799 from public.products p cross join public.sellers s where p.slug='nebula-quest-demo' and s.display_name='Pixel Lantern' on conflict (product_id,seller_id) do nothing;
insert into public.digital_keys(offer_id,demo_code) select o.id,'DEMO-NEBULA-'||lpad(n::text,4,'0') from public.offers o join public.products p on p.id=o.product_id cross join generate_series(1,5) n where p.slug='nebula-quest-demo' on conflict (demo_code) do nothing;
insert into public.home_banners(title,target_path,sort_order) select 'Discover Nebula Quest','/products/nebula-quest-demo',1 where not exists (select 1 from public.home_banners where title='Discover Nebula Quest');
insert into public.home_section_products(section,product_id,sort_order) select 'best_sellers',id,1 from public.products where slug='nebula-quest-demo' on conflict (section,product_id) do nothing;
insert into public.home_section_products(section,product_id,sort_order) select 'deals',id,1 from public.products where slug='nebula-quest-demo' on conflict (section,product_id) do nothing;
