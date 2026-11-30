create table if not exists product_recipes (
  id serial primary key,
  menu_product_id integer not null references products(id) on delete cascade,
  ingredient_id integer not null references products(id) on delete cascade,
  -- Stock units deducted from the ingredient per 1 sold menu item.
  -- For estimated ingredients, typically 1 / yield_per_unit (one approximate serving).
  amount_per_sale numeric(14, 6) not null check (amount_per_sale > 0),
  unique (menu_product_id, ingredient_id)
);

create index if not exists idx_product_recipes_menu on product_recipes(menu_product_id);

create table if not exists ticket_item_consumptions (
  id serial primary key,
  ticket_item_id integer not null references ticket_items(id) on delete cascade,
  ingredient_id integer not null references products(id),
  amount numeric(14, 6) not null
);

create index if not exists idx_ticket_item_consumptions_item
  on ticket_item_consumptions(ticket_item_id);
