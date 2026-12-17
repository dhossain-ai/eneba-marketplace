-- Correct only unchanged artwork paths on the five fictional Phase 3 seed records.
update public.products as p
set artwork_url = '/covers/catalog-demo.svg'
from (values
  ('arcade-credit-10', '/covers/ember-vault.svg'),
  ('arcade-credit-25', '/covers/orbit-fall.svg'),
  ('starlight-pass', '/covers/solar-drift.svg'),
  ('quiet-frontier', '/covers/lantern-isle.svg'),
  ('lost-circuit', '/covers/chrome-horizon.svg')
) as demo(slug, previous_artwork)
where p.slug = demo.slug
  and p.description = 'Fictional demonstration product'
  and p.artwork_url = demo.previous_artwork;
