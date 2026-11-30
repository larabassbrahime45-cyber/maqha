export type Product = {
  id: number;
  name: string;
  price: number;
  stock: number;
  category: string;
  active: boolean;
};

export type ShishaType = {
  id: number;
  name: string;
  kg_remaining: number;
  grams_per_serve: number;
  active: boolean;
};

export type Ticket = {
  id: number;
  waiter_name: string;
  ticket_type: "waiter" | "external";
  worker_name: string;
  status: "open" | "closed";
  created_at: string;
};

export type TicketItem = {
  id: number;
  ticket_id: number;
  item_kind: "product" | "shisha";
  product_id: number | null;
  shisha_type_id: number | null;
  item_name: string;
  unit_price: number;
  quantity: number;
  status: "pending" | "paid" | "cancelled";
  created_at: string;
};

export type TicketWithItems = Ticket & {
  items: TicketItem[];
  pending_total: number;
  paid_total: number;
};
