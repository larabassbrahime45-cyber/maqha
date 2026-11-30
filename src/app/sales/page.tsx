"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { api } from "@/lib/client-api";
import type { Product, ShishaType, TicketWithItems } from "@/lib/types";

type MenuData = {
  products: Product[];
  shisha: ShishaType[];
  shishaPrice: number;
};

export default function SalesPage() {
  const router = useRouter();
  const [workerName, setWorkerName] = useState("");
  const [tickets, setTickets] = useState<TicketWithItems[]>([]);
  const [menu, setMenu] = useState<MenuData>({ products: [], shisha: [], shishaPrice: 100 });
  const [waiterInput, setWaiterInput] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [activeTicket, setActiveTicket] = useState<number | null>(null);
  const [addKind, setAddKind] = useState<"product" | "shisha">("product");
  const [productId, setProductId] = useState<number | "">("");
  const [shishaId, setShishaId] = useState<number | "">("");
  const [qty, setQty] = useState(1);

  const load = useCallback(async () => {
    const [ticketRows, products, shishaRes] = await Promise.all([
      api<TicketWithItems[]>("/api/tickets"),
      api<Product[]>("/api/products"),
      api<{ types: ShishaType[]; price: number }>("/api/shisha"),
    ]);
    setTickets(ticketRows);
    setMenu({
      products,
      shisha: shishaRes.types,
      shishaPrice: shishaRes.price,
    });
    setProductId((prev) => (prev === "" && products[0] ? products[0].id : prev));
    setShishaId((prev) => (prev === "" && shishaRes.types[0] ? shishaRes.types[0].id : prev));
  }, []);

  useEffect(() => {
    const name = sessionStorage.getItem("workerName")?.trim() || "";
    if (!name) {
      router.replace("/");
      return;
    }
    setWorkerName(name);
    load()
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [router, load]);

  const externalTicket = useMemo(
    () => tickets.find((t) => t.ticket_type === "external"),
    [tickets],
  );
  const waiterTickets = useMemo(
    () => tickets.filter((t) => t.ticket_type === "waiter"),
    [tickets],
  );

  async function openWaiterCard(e: FormEvent) {
    e.preventDefault();
    const name = waiterInput.trim();
    if (!name) return;
    setBusy(true);
    setError("");
    try {
      await api("/api/tickets", {
        method: "POST",
        body: JSON.stringify({
          waiter_name: name,
          ticket_type: "waiter",
          worker_name: workerName,
        }),
      });
      setWaiterInput("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطأ");
    } finally {
      setBusy(false);
    }
  }

  async function ensureExternal() {
    setBusy(true);
    setError("");
    try {
      await api("/api/tickets", {
        method: "POST",
        body: JSON.stringify({
          ticket_type: "external",
          worker_name: workerName,
        }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطأ");
    } finally {
      setBusy(false);
    }
  }

  async function addItem(ticketId: number) {
    setBusy(true);
    setError("");
    try {
      if (addKind === "product") {
        if (!productId) throw new Error("اختر منتجاً");
        await api(`/api/tickets/${ticketId}/items`, {
          method: "POST",
          body: JSON.stringify({ kind: "product", product_id: productId, quantity: qty }),
        });
      } else {
        if (!shishaId) throw new Error("اختر نوع شيشة");
        await api(`/api/tickets/${ticketId}/items`, {
          method: "POST",
          body: JSON.stringify({ kind: "shisha", shisha_type_id: shishaId, quantity: qty }),
        });
      }
      setQty(1);
      setActiveTicket(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطأ");
    } finally {
      setBusy(false);
    }
  }

  async function itemAction(itemId: number, action: "pay" | "cancel") {
    setBusy(true);
    setError("");
    try {
      await api(`/api/tickets/items/${itemId}`, {
        method: "PATCH",
        body: JSON.stringify({ action }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطأ");
    } finally {
      setBusy(false);
    }
  }

  async function closeTicket(ticketId: number) {
    setBusy(true);
    setError("");
    try {
      await api(`/api/tickets/${ticketId}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "close" }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطأ");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <main className="page-shell">
        <p className="text-[var(--ink-soft)]">جاري التحميل...</p>
      </main>
    );
  }

  return (
    <main className="page-shell">
      <AppHeader workerName={workerName} />

      <section className="mb-6 panel p-4 sm:p-5">
        <h2 className="brand-mark mb-3 text-2xl font-bold">فتح بطاقة نادل</h2>
        <form onSubmit={openWaiterCard} className="flex flex-col gap-3 sm:flex-row">
          <input
            className="field"
            placeholder="اسم النادل"
            value={waiterInput}
            onChange={(e) => setWaiterInput(e.target.value)}
            required
          />
          <button className="btn btn-primary" disabled={busy} type="submit">
            فتح بطاقة
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={busy}
            onClick={ensureExternal}
          >
            بطاقة الطلبات الخارجية
          </button>
        </form>
        {error ? <p className="mt-3 text-sm text-[var(--danger)]">{error}</p> : null}
      </section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {externalTicket ? (
          <TicketCard
            key={externalTicket.id}
            ticket={externalTicket}
            busy={busy}
            active={activeTicket === externalTicket.id}
            onOpenAdd={() => setActiveTicket(externalTicket.id)}
            onCloseAdd={() => setActiveTicket(null)}
            onCloseTicket={() => closeTicket(externalTicket.id)}
            onPay={(id) => itemAction(id, "pay")}
            onCancel={(id) => itemAction(id, "cancel")}
            addPanel={
              activeTicket === externalTicket.id ? (
                <AddOrderPanel
                  addKind={addKind}
                  setAddKind={setAddKind}
                  productId={productId}
                  setProductId={setProductId}
                  shishaId={shishaId}
                  setShishaId={setShishaId}
                  qty={qty}
                  setQty={setQty}
                  menu={menu}
                  busy={busy}
                  onAdd={() => addItem(externalTicket.id)}
                />
              ) : null
            }
          />
        ) : null}

        {waiterTickets.map((ticket) => (
          <TicketCard
            key={ticket.id}
            ticket={ticket}
            busy={busy}
            active={activeTicket === ticket.id}
            onOpenAdd={() => setActiveTicket(ticket.id)}
            onCloseAdd={() => setActiveTicket(null)}
            onCloseTicket={() => closeTicket(ticket.id)}
            onPay={(id) => itemAction(id, "pay")}
            onCancel={(id) => itemAction(id, "cancel")}
            addPanel={
              activeTicket === ticket.id ? (
                <AddOrderPanel
                  addKind={addKind}
                  setAddKind={setAddKind}
                  productId={productId}
                  setProductId={setProductId}
                  shishaId={shishaId}
                  setShishaId={setShishaId}
                  qty={qty}
                  setQty={setQty}
                  menu={menu}
                  busy={busy}
                  onAdd={() => addItem(ticket.id)}
                />
              ) : null
            }
          />
        ))}
      </div>

      {tickets.length === 0 ? (
        <p className="mt-8 text-center text-[var(--ink-soft)]">
          لا توجد بطاقات مفتوحة. افتح بطاقة نادل أو الطلبات الخارجية للبدء.
        </p>
      ) : null}
    </main>
  );
}

function TicketCard({
  ticket,
  busy,
  active,
  onOpenAdd,
  onCloseAdd,
  onCloseTicket,
  onPay,
  onCancel,
  addPanel,
}: {
  ticket: TicketWithItems;
  busy: boolean;
  active: boolean;
  onOpenAdd: () => void;
  onCloseAdd: () => void;
  onCloseTicket: () => void;
  onPay: (id: number) => void;
  onCancel: (id: number) => void;
  addPanel: ReactNode;
}) {
  const pendingItems = ticket.items.filter((i) => i.status === "pending");
  const settledItems = ticket.items.filter((i) => i.status !== "pending");

  return (
    <article className="card-enter panel flex flex-col overflow-hidden">
      <div
        className="px-4 py-3"
        style={{
          background:
            ticket.ticket_type === "external"
              ? "linear-gradient(135deg, #5c4634, #8b4518)"
              : "linear-gradient(135deg, #3d2a1c, #6b4226)",
          color: "#fffaf2",
        }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="brand-mark text-xl font-bold">{ticket.waiter_name}</h3>
            <p className="text-xs opacity-80">
              {ticket.ticket_type === "external" ? "خارجي" : "نادل"} · المتبقي{" "}
              {ticket.pending_total.toFixed(0)}
            </p>
          </div>
          {ticket.pending_total === 0 && ticket.items.length > 0 ? (
            <button
              type="button"
              className="btn !bg-white/15 !px-3 !py-1.5 !text-sm !text-white"
              disabled={busy}
              onClick={onCloseTicket}
            >
              إغلاق
            </button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3">
        {pendingItems.length === 0 ? (
          <p className="rounded-xl bg-[#f3ebe0]/70 px-3 py-4 text-center text-sm text-[var(--ink-soft)]">
            لا طلبات معلّقة — أضف طلباً
          </p>
        ) : (
          pendingItems.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-[var(--line)] bg-[#fffdf8] px-3 py-2"
            >
              <div className="mb-2 flex items-center justify-between gap-2">
                <div>
                  <p className="font-bold">{item.item_name}</p>
                  <p className="text-xs text-[var(--ink-soft)]">
                    ×{item.quantity} · {(item.unit_price * item.quantity).toFixed(0)}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn btn-success !flex-1 !py-1.5 !text-sm"
                  disabled={busy}
                  onClick={() => onPay(item.id)}
                >
                  تم الدفع
                </button>
                <button
                  type="button"
                  className="btn btn-danger !flex-1 !py-1.5 !text-sm"
                  disabled={busy}
                  onClick={() => onCancel(item.id)}
                >
                  إلغاء الطلب
                </button>
              </div>
            </div>
          ))
        )}

        {settledItems.length > 0 ? (
          <div className="mt-1 space-y-1 border-t border-[var(--line)] pt-2">
            {settledItems.map((item) => (
              <p key={item.id} className="text-xs text-[var(--ink-soft)]">
                {item.status === "paid" ? "مدفوع" : "ملغى"}: {item.item_name} ×{item.quantity}
              </p>
            ))}
          </div>
        ) : null}

        <div className="mt-auto pt-2">
          {active ? (
            <div className="space-y-2">
              {addPanel}
              <button type="button" className="btn btn-ghost w-full" onClick={onCloseAdd}>
                إخفاء
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-primary w-full" onClick={onOpenAdd} disabled={busy}>
              إضافة طلب
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

function AddOrderPanel({
  addKind,
  setAddKind,
  productId,
  setProductId,
  shishaId,
  setShishaId,
  qty,
  setQty,
  menu,
  busy,
  onAdd,
}: {
  addKind: "product" | "shisha";
  setAddKind: (v: "product" | "shisha") => void;
  productId: number | "";
  setProductId: (v: number | "") => void;
  shishaId: number | "";
  setShishaId: (v: number | "") => void;
  qty: number;
  setQty: (v: number) => void;
  menu: MenuData;
  busy: boolean;
  onAdd: () => void;
}) {
  return (
    <div className="rounded-xl border border-[var(--line)] bg-[#f7f0e6] p-3">
      <div className="mb-2 flex gap-2">
        <button
          type="button"
          className={`btn !flex-1 !py-1.5 !text-sm ${addKind === "product" ? "btn-primary" : "btn-ghost"}`}
          onClick={() => setAddKind("product")}
        >
          مطبخ / مشروبات
        </button>
        <button
          type="button"
          className={`btn !flex-1 !py-1.5 !text-sm ${addKind === "shisha" ? "btn-primary" : "btn-ghost"}`}
          onClick={() => setAddKind("shisha")}
        >
          شيشة ({menu.shishaPrice})
        </button>
      </div>

      {addKind === "product" ? (
        <select
          className="field mb-2"
          value={productId}
          onChange={(e) => setProductId(Number(e.target.value))}
        >
          {menu.products.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} — {p.price} (المخزون {p.stock})
            </option>
          ))}
        </select>
      ) : (
        <select
          className="field mb-2"
          value={shishaId}
          onChange={(e) => setShishaId(Number(e.target.value))}
        >
          {menu.shisha.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name} — متبقي {s.kg_remaining.toFixed(3)} كغ
            </option>
          ))}
        </select>
      )}

      <div className="mb-2 flex items-center gap-2">
        <label className="text-sm text-[var(--ink-soft)]">الكمية</label>
        <input
          className="field !w-24"
          type="number"
          min={1}
          value={qty}
          onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
        />
      </div>

      <button type="button" className="btn btn-primary w-full" disabled={busy} onClick={onAdd}>
        إضافة إلى البطاقة
      </button>
    </div>
  );
}
