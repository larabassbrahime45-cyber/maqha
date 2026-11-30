create table if not exists products (
  id serial primary key,
  name text not null,
  price numeric(12, 2) not null check (price >= 0),
  stock numeric(12, 2) not null default 0,
  category text not null default 'مطبخ',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists shisha_types (
  id serial primary key,
  name text not null unique,
  kg_remaining numeric(12, 3) not null default 0 check (kg_remaining >= 0),
  grams_per_serve numeric(12, 2) not null default 20,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists tickets (
  id serial primary key,
  waiter_name text not null,
  ticket_type text not null check (ticket_type in ('waiter', 'external')),
  worker_name text not null default '',
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  closed_at timestamptz
);

create table if not exists ticket_items (
  id serial primary key,
  ticket_id integer not null references tickets(id) on delete cascade,
  item_kind text not null check (item_kind in ('product', 'shisha')),
  product_id integer references products(id),
  shisha_type_id integer references shisha_types(id),
  item_name text not null,
  unit_price numeric(12, 2) not null,
  quantity integer not null default 1 check (quantity > 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_tickets_status on tickets(status);
create index if not exists idx_ticket_items_ticket on ticket_items(ticket_id);
create index if not exists idx_ticket_items_status on ticket_items(status);

create table if not exists settings (
  key text primary key,
  value text not null
);

insert into settings (key, value) values ('shisha_price', '100')
on conflict (key) do nothing;
