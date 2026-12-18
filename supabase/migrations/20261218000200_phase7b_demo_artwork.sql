-- Upgrade only unchanged fictional demo artwork. Deploy frontend files first.
update public.products as p
set artwork_url = '/covers/' || demo.slug || '.webp'
from (values
  ('nebula-quest-demo', 'Nebula Quest', 'Fictional space adventure demonstration game', '/covers/nebula-quest-demo.svg'),
  ('ember-vault', 'Ember Vault', 'A fictional dungeon exploration game', '/covers/ember-vault.svg'),
  ('orbit-fall', 'Orbit Fall', 'A fictional zero gravity adventure', '/covers/orbit-fall.svg'),
  ('chrome-horizon', 'Chrome Horizon', 'A fictional racing game', '/covers/chrome-horizon.svg'),
  ('echoes-of-aster', 'Echoes of Aster', 'A fictional starbound strategy game', '/covers/echoes-of-aster.svg'),
  ('lantern-isle', 'Lantern Isle', 'A fictional island mystery game', '/covers/lantern-isle.svg'),
  ('rift-runner', 'Rift Runner', 'A fictional arcade platformer', '/covers/rift-runner.svg'),
  ('solar-drift', 'Solar Drift', 'A fictional space racing game', '/covers/solar-drift.svg'),
  ('arcade-credit-10', 'Arcade Credit 10', 'Fictional demonstration product', '/covers/catalog-demo.svg'),
  ('arcade-credit-25', 'Arcade Credit 25', 'Fictional demonstration product', '/covers/catalog-demo.svg'),
  ('starlight-pass', 'Starlight Pass', 'Fictional demonstration product', '/covers/catalog-demo.svg'),
  ('quiet-frontier', 'Quiet Frontier', 'Fictional demonstration product', '/covers/catalog-demo.svg'),
  ('lost-circuit', 'Lost Circuit', 'Fictional demonstration product', '/covers/catalog-demo.svg')
) as demo(slug, title, description, previous_artwork)
where p.slug = demo.slug and p.title = demo.title
  and p.description = demo.description and p.artwork_url = demo.previous_artwork;

update public.home_banners as b
set image_url = demo.new_image
from (values
  ('Discover Nebula Quest', '/products/nebula-quest-demo', '/banners/nebula.svg', '/banners/nebula.webp'),
  ('Enter the Ember Vault', '/products/ember-vault', '/banners/ember.svg', '/banners/ember.webp')
) as demo(title, target_path, previous_image, new_image)
where b.title = demo.title and b.target_path = demo.target_path
  and b.image_url = demo.previous_image;
