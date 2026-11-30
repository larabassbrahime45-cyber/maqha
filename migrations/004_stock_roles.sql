alter table products
  add column if not exists product_role text not null default 'menu';

update products set product_role = 'menu' where product_role is null or product_role = '';

alter table products drop constraint if exists products_product_role_check;
alter table products
  add constraint products_product_role_check
  check (product_role in ('menu', 'ingredient'));

-- Allow shisha inventory to go negative so sales are never blocked by stock.
alter table shisha_types drop constraint if exists shisha_types_kg_remaining_check;
