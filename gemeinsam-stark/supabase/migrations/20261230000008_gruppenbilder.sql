-- Mitgelieferte Gruppenbilder (vom Gründer bereitgestellt) für die ersten fünf Gruppen.
-- "app:…" verweist auf eine Bilddatei, die mit der App ausgeliefert wird (public/gruppenbilder).
-- Ein bereits hochgeladenes Logo wird nicht überschrieben.
update public.groups g set logo_path = v.pfad, updated_at = now()
from (values
  ('Rentenversicherung',                    'app:gruppenbilder/rentenversicherung.webp'),
  ('Myalgische Enzephalomyelitis – ME/CFS', 'app:gruppenbilder/me-cfs.webp'),
  ('Frauengesundheit',                      'app:gruppenbilder/frauengesundheit.webp'),
  ('Gemeinsam Stark Thüringen',             'app:gruppenbilder/thueringen.webp'),
  ('Psychische Begleitung',                 'app:gruppenbilder/psychische-begleitung.webp')
) as v(name, pfad)
where g.name = v.name and g.logo_path is null;
