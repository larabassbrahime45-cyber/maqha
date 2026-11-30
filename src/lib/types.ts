export type StockMode = "exact" | "estimated";
export type ProductRole = "menu" | "ingredient";

export type Product = {
  id: number;
  name: string;
  price: number;
  stock: number;
  category: string;
  active: boolean;
  stock_mode: StockMode;
  yield_per_unit: number;
  is_coffee: boolean;
  is_water: boolean;
  product_role: ProductRole;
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
  day_close_id?: number | null;
};

export type TicketWithItems = Ticket & {
  items: TicketItem[];
  pending_total: number;
  paid_total: number;
};

export type DayClosePreview = {
  paid_total: number;
  paid_count: number;
  pending_total: number;
  pending_count: number;
  open_tickets: number;
  items: Array<{
    id: number;
    item_name: string;
    quantity: number;
    unit_price: number;
    total: number;
    worker_name: string;
    waiter_name: string;
  }>;
};

export type DayCloseResult = DayClosePreview & {
  id: number;
  shortage: number;
  cash_declared: number | null;
  report_text: string;
  closed_at: string;
};

export type RecipeLine = {
  id: number;
  menu_product_id: number;
  ingredient_id: number;
  amount_per_sale: number;
  ingredient_name: string;
  ingredient_stock_mode: StockMode;
  ingredient_yield_per_unit: number;
  ingredient_stock: number;
};
