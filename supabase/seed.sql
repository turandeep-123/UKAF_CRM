-- Starter property types (initial security). Edit freely in the app later.
-- Development type lists are still to be confirmed.
with t1 as (
  insert into property_type (category, level, name) values
    ('initial', 1, 'Residential'),
    ('initial', 1, 'Commercial'),
    ('initial', 1, 'Mixed use'),
    ('initial', 1, 'Agricultural'),
    ('initial', 1, 'Land')
  returning id, name
)
insert into property_type (category, level, name, parent_type_id)
select 'initial', 2, child, t1.id
  from t1
  join (values
    ('Residential', 'House'), ('Residential', 'Flat'), ('Residential', 'HMO'), ('Residential', 'Block of flats'),
    ('Commercial', 'Office'), ('Commercial', 'Retail'), ('Commercial', 'Industrial'), ('Commercial', 'Hotel'),
    ('Mixed use', 'Retail with residential above'),
    ('Agricultural', 'Arable'), ('Agricultural', 'Dairy'), ('Agricultural', 'Livestock'),
    ('Land', 'With planning'), ('Land', 'Without planning')
  ) as c (parent, child) on c.parent = t1.name;
