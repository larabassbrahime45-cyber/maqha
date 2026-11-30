insert into products (name, price, stock, category)
select * from (values
  ('قهوة تركي'::text, 30::numeric, 100::numeric, 'مشروبات'::text),
  ('كابتشينو', 45, 100, 'مشروبات'),
  ('شاي', 20, 100, 'مشروبات'),
  ('عصير برتقال', 35, 50, 'مشروبات'),
  ('كرواسون', 40, 30, 'مطبخ'),
  ('ساندويتش جبن', 55, 25, 'مطبخ'),
  ('كعكة يوم', 50, 20, 'مطبخ')
) as v(name, price, stock, category)
where not exists (select 1 from products limit 1);

insert into shisha_types (name, kg_remaining, grams_per_serve)
select * from (values
  ('تفاح'::text, 2.000::numeric, 20::numeric),
  ('عنب', 1.500, 20),
  ('نعناع', 1.000, 20),
  ('بلو ميست', 0.800, 20)
) as v(name, kg_remaining, grams_per_serve)
where not exists (select 1 from shisha_types limit 1);
