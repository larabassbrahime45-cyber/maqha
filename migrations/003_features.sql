alter table products
  add column if not exists stock_mode text not null default 'exact',
  add column if not exists yield_per_unit numeric(12, 2) not null default 1,
  add column if not exists is_coffee boolean not null default false,
  add column if not exists is_water boolean not null default false;

create table if not exists day_closes (
  id serial primary key,
  worker_name text not null,
  closed_at timestamptz not null default now(),
  paid_total numeric(12, 2) not null default 0,
  paid_count integer not null default 0,
  pending_total numeric(12, 2) not null default 0,
  pending_count integer not null default 0,
  cash_declared numeric(12, 2),
  shortage numeric(12, 2) not null default 0,
  report_text text not null default ''
);

alter table ticket_items
  add column if not exists day_close_id integer references day_closes(id);

create index if not exists idx_ticket_items_day_close
  on ticket_items(day_close_id);

-- Clear demo catalog so the owner starts empty (idempotent for fresh DBs too).
delete from ticket_items;
delete from tickets;
delete from products;
delete from shisha_types;
