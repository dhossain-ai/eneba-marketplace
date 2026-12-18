insert into public.platforms(slug,label) values ('steam','Steam') on conflict (slug) do nothing;
insert into public.regions(slug,label) values ('global','Global') on conflict (slug) do nothing;
insert into public.sellers(display_name,rating_demo) values ('Pixel Lantern',4.80),('Arcade Harbor',4.65) on conflict (display_name) do nothing;
insert into public.products(slug,title,description,kind,platform_id,region_id,reference_price_cents) select 'nebula-quest-demo','Nebula Quest','Fictional space adventure demonstration game','game_key',p.id,r.id,2499 from public.platforms p cross join public.regions r where p.slug='steam' and r.slug='global' on conflict (slug) do nothing;
insert into public.offers(product_id,seller_id,price_cents) select p.id,s.id,1799 from public.products p cross join public.sellers s where p.slug='nebula-quest-demo' and s.display_name='Pixel Lantern' on conflict (product_id,seller_id) do nothing;
insert into public.digital_keys(offer_id,demo_code) select o.id,'DEMO-NEBULA-'||lpad(n::text,4,'0') from public.offers o join public.products p on p.id=o.product_id cross join generate_series(1,5) n where p.slug='nebula-quest-demo' on conflict (demo_code) do nothing;
insert into public.home_banners(title,target_path,sort_order) select 'Discover Nebula Quest','/products/nebula-quest-demo',1 where not exists (select 1 from public.home_banners where title='Discover Nebula Quest');
insert into public.home_section_products(section,product_id,sort_order) select 'best_sellers',id,1 from public.products where slug='nebula-quest-demo' on conflict (section,product_id) do nothing;
insert into public.home_section_products(section,product_id,sort_order) select 'deals',id,1 from public.products where slug='nebula-quest-demo' on conflict (section,product_id) do nothing;

insert into public.platforms(slug,label) values ('epic','Epic Games'),('gog','GOG'),('xbox','Xbox') on conflict(slug) do nothing;
insert into public.regions(slug,label) values ('europe','Europe') on conflict(slug) do nothing;
insert into public.products(slug,title,description,kind,platform_id,region_id,artwork_url,reference_price_cents)
select v.slug,v.title,v.description,'game_key',pl.id,rg.id,'/covers/'||v.slug||case when v.slug='moss-and-moon' then '.svg' else '.webp' end,v.reference_price
from (values
 ('ember-vault','Ember Vault','A fictional dungeon exploration game','steam','global',2999),
 ('orbit-fall','Orbit Fall','A fictional zero gravity adventure','epic','global',3499),
 ('moss-and-moon','Moss & Moon','A fictional woodland puzzle game','gog','global',2199),
 ('chrome-horizon','Chrome Horizon','A fictional racing game','steam','europe',3999),
 ('echoes-of-aster','Echoes of Aster','A fictional starbound strategy game','xbox','global',4499),
 ('lantern-isle','Lantern Isle','A fictional island mystery game','steam','global',2599),
 ('rift-runner','Rift Runner','A fictional arcade platformer','epic','europe',1999),
 ('solar-drift','Solar Drift','A fictional space racing game','steam','global',3299)
) as v(slug,title,description,platform_slug,region_slug,reference_price)
join public.platforms pl on pl.slug=v.platform_slug join public.regions rg on rg.slug=v.region_slug
on conflict(slug) do update set artwork_url=excluded.artwork_url;
update public.products set artwork_url='/covers/nebula-quest-demo.webp' where slug='nebula-quest-demo';
insert into public.offers(product_id,seller_id,price_cents)
select p.id,s.id,v.price from (values
 ('ember-vault',1899),('orbit-fall',2799),('moss-and-moon',1599),('chrome-horizon',2999),
 ('echoes-of-aster',3699),('lantern-isle',1999),('rift-runner',1299),('solar-drift',2499)
) v(slug,price) join public.products p on p.slug=v.slug join public.sellers s on s.display_name='Arcade Harbor'
on conflict(product_id,seller_id) do nothing;
insert into public.digital_keys(offer_id,demo_code)
select o.id,'DEMO-'||upper(replace(p.slug,'-',''))||'-'||lpad(n::text,4,'0')
from public.offers o join public.products p on p.id=o.product_id cross join generate_series(1,5) n
where p.slug in ('ember-vault','orbit-fall','moss-and-moon','chrome-horizon','echoes-of-aster','lantern-isle','rift-runner','solar-drift') and o.seller_id=(select id from public.sellers where display_name='Arcade Harbor') on conflict(demo_code) do nothing;
insert into public.home_section_products(section,product_id,sort_order)
select v.section,p.id,v.sort_order from (values
 ('best_sellers','ember-vault',2),('best_sellers','orbit-fall',3),('best_sellers','moss-and-moon',4),('best_sellers','chrome-horizon',5),('best_sellers','echoes-of-aster',6),('best_sellers','lantern-isle',7),
 ('deals','rift-runner',2),('deals','solar-drift',3),('deals','ember-vault',4),('deals','moss-and-moon',5),('deals','orbit-fall',6),('deals','chrome-horizon',7)
) v(section,slug,sort_order) join public.products p on p.slug=v.slug
on conflict(section,product_id) do nothing;
update public.home_banners set image_url='/banners/nebula.webp' where title='Discover Nebula Quest';
insert into public.home_banners(title,image_url,target_path,sort_order)
select 'Enter the Ember Vault','/banners/ember.webp','/products/ember-vault',2
where not exists(select 1 from public.home_banners where title='Enter the Ember Vault');

-- Fictional catalog additions; no existing product, offer or key is overwritten.
insert into public.products(slug,title,description,kind,platform_id,region_id,artwork_url,reference_price_cents)
select v.slug,v.title,'Fictional demonstration product',v.kind,pl.id,rg.id,'/covers/'||v.slug||'.webp',v.ref
from (values ('arcade-credit-10','Arcade Credit 10','gift_card','xbox','global','ember-vault',1200),('arcade-credit-25','Arcade Credit 25','gift_card','xbox','europe','orbit-fall',2800),('starlight-pass','Starlight Pass','game_key','gog','europe','solar-drift',4999),('quiet-frontier','Quiet Frontier','game_key','steam','global','lantern-isle',1499),('lost-circuit','Lost Circuit','game_key','epic','global','chrome-horizon',1999)) v(slug,title,kind,platform,region,art,ref)
join public.platforms pl on pl.slug=v.platform join public.regions rg on rg.slug=v.region on conflict(slug) do nothing;
insert into public.offers(product_id,seller_id,price_cents)
select p.id,s.id,v.price from (values ('arcade-credit-10',999),('arcade-credit-25',2399),('starlight-pass',3999),('quiet-frontier',899),('lost-circuit',1499)) v(slug,price) join public.products p on p.slug=v.slug join public.sellers s on s.display_name='Arcade Harbor' on conflict(product_id,seller_id) do nothing;
insert into public.digital_keys(offer_id,demo_code)
select o.id,'DEMO-CATALOG-'||upper(replace(p.slug,'-',''))||'-'||n from public.offers o join public.products p on p.id=o.product_id join public.sellers s on s.id=o.seller_id cross join generate_series(1,3) n where p.slug in ('arcade-credit-10','arcade-credit-25','starlight-pass','quiet-frontier') and s.display_name='Arcade Harbor' on conflict(demo_code) do nothing;
