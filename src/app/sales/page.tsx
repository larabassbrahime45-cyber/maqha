"use client";

import {
  FormEvent,
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { api } from "@/lib/client-api";
import { useI18n } from "@/lib/i18n";
import type { DayClosePreview, DayCloseResult, Product, ShishaType, TicketWithItems } from "@/lib/types";

type MenuData = {
  products: Product[];
  shisha: ShishaType[];
  shishaPrice: number;
};

function downloadReport(text: string, id: number) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `day-close-${id}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

export default function SalesPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [workerName, setWorkerName] = useState("");
  const [tickets, setTickets] = useState<TicketWithItems[]>([]);
  const [menu, setMenu] = useState<MenuData>({ products: [], shisha: [], shishaPrice: 100 });
  const [waiterInput, setWaiterInput] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [pendingKeys, setPendingKeys] = useState<Set<string>>(new Set());
  const [activeTicket, setActiveTicket] = useState<number | null>(null);
  const [addKind, setAddKind] = useState<"product" | "shisha">("product");
  const [productId, setProductId] = useState<number | "">("");
  const [shishaId, setShishaId] = useState<number | "">("");
  const [qty, setQty] = useState(1);
  const [lockOpen, setLockOpen] = useState(false);
  const [lockPreview, setLockPreview] = useState<DayClosePreview | null>(null);
  const [cashInput, setCashInput] = useState("");

  const markPending = (key: string, on: boolean) => {
    setPendingKeys((prev) => {
      const next = new Set(prev);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  };
  const isPending = (key: string) => pendingKeys.has(key);

  const load = useCallback(async () => {
    const [ticketRows, products, shishaRes] = await Promise.all([
      api<TicketWithItems[]>("/api/tickets"),
      api<Product[]>("/api/products"),
      api<{ types: ShishaType[]; price: number }>("/api/shisha"),
    ]);
    startTransition(() => {
      setTickets(ticketRows);
      setMenu({
        products,
        shisha: shishaRes.types,
        shishaPrice: shishaRes.price,
      });
      setProductId((prev) => (prev === "" && products[0] ? products[0].id : prev));
      setShishaId((prev) => (prev === "" && shishaRes.types[0] ? shishaRes.types[0].id : prev));
    });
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
    markPending("open-waiter", true);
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
      setError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      markPending("open-waiter", false);
    }
  }

  async function ensureExternal() {
    markPending("external", true);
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
      setError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      markPending("external", false);
    }
  }

  async function addItem(ticketId: number) {
    const key = `add-${ticketId}`;
    markPending(key, true);
    setError("");
    try {
      if (addKind === "product") {
        if (!productId) throw new Error(t("pickProduct"));
        await api(`/api/tickets/${ticketId}/items`, {
          method: "POST",
          body: JSON.stringify({ kind: "product", product_id: productId, quantity: qty }),
        });
      } else {
        if (!shishaId) throw new Error(t("pickShisha"));
        await api(`/api/tickets/${ticketId}/items`, {
          method: "POST",
          body: JSON.stringify({ kind: "shisha", shisha_type_id: shishaId, quantity: qty }),
        });
      }
      setQty(1);
      setActiveTicket(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      markPending(key, false);
    }
  }

  async function itemAction(itemId: number, action: "pay" | "cancel") {
    const key = `item-${itemId}-${action}`;
    markPending(key, true);
    setError("");
    // Optimistic UI for snappy taps
    setTickets((prev) =>
      prev.map((ticket) => {
        const items = ticket.items.map((item) =>
          item.id === itemId && item.status === "pending"
            ? { ...item, status: action === "pay" ? ("paid" as const) : ("cancelled" as const) }
            : item,
        );
        const pending_total = items
          .filter((i) => i.status === "pending")
          .reduce((sum, i) => sum + i.unit_price * i.quantity, 0);
        const paid_total = items
          .filter((i) => i.status === "paid")
          .reduce((sum, i) => sum + i.unit_price * i.quantity, 0);
        return { ...ticket, items, pending_total, paid_total };
      }),
    );
    try {
      await api(`/api/tickets/items/${itemId}`, {
        method: "PATCH",
        body: JSON.stringify({ action }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errorGeneric"));
      await load();
    } finally {
      markPending(key, false);
    }
  }

  async function closeTicket(ticketId: number) {
    const key = `close-${ticketId}`;
    markPending(key, true);
    setError("");
    try {
      await api(`/api/tickets/${ticketId}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "close" }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      markPending(key, false);
    }
  }

  async function openLock() {
    markPending("lock-preview", true);
    setError("");
    try {
      const preview = await api<DayClosePreview>("/api/day-close");
      setLockPreview(preview);
      setCashInput(preview.paid_total ? String(preview.paid_total) : "");
      setLockOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      markPending("lock-preview", false);
    }
  }

  async function confirmLock() {
    if (!lockPreview) return;
    markPending("lock-confirm", true);
    setError("");
    try {
      const cash = cashInput.trim() === "" ? null : Number(cashInput);
      const result = await api<DayCloseResult>("/api/day-close", {
        method: "POST",
        body: JSON.stringify({ worker_name: workerName, cash_declared: cash }),
      });
      downloadReport(result.report_text, result.id);
      setLockOpen(false);
      setLockPreview(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      markPending("lock-confirm", false);
    }
  }

  if (loading) {
    return (
      <main className="page-shell">
        <p className="text-[var(--ink-soft)]">{t("loading")}</p>
      </main>
    );
  }

  const shortagePreview =
    lockPreview && cashInput.trim() !== "" && Number.isFinite(Number(cashInput))
      ? Math.max(0, lockPreview.paid_total - Number(cashInput))
      : 0;

  return (
    <main className="page-shell">
      <AppHeader workerName={workerName} />

      <section className="mb-6 panel p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="brand-mark text-2xl font-bold">{t("openWaiter")}</h2>
          <button
            type="button"
            className="btn btn-primary"
            disabled={isPending("lock-preview")}
            onClick={openLock}
          >
            {t("lockDay")}
          </button>
        </div>
        <form onSubmit={openWaiterCard} className="flex flex-col gap-3 sm:flex-row">
          <input
            className="field"
            placeholder={t("waiterName")}
            value={waiterInput}
            onChange={(e) => setWaiterInput(e.target.value)}
            required
          />
          <button className="btn btn-primary" disabled={isPending("open-waiter")} type="submit">
            {t("openCard")}
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            disabled={isPending("external")}
            onClick={ensureExternal}
          >
            {t("externalCard")}
          </button>
        </form>
        {error ? <p className="mt-3 text-sm text-[var(--danger)]">{error}</p> : null}
      </section>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {externalTicket ? (
          <TicketCard
            key={externalTicket.id}
            ticket={externalTicket}
            isPending={isPending}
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
                  busy={isPending(`add-${externalTicket.id}`)}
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
            isPending={isPending}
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
                  busy={isPending(`add-${ticket.id}`)}
                  onAdd={() => addItem(ticket.id)}
                />
              ) : null
            }
          />
        ))}
      </div>

      {tickets.length === 0 ? (
        <p className="mt-8 text-center text-[var(--ink-soft)]">{t("noTickets")}</p>
      ) : null}

      {lockOpen && lockPreview ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center">
          <div className="panel w-full max-w-md space-y-3 p-5">
            <h3 className="brand-mark text-2xl font-bold">{t("lockDayTitle")}</h3>
            <p className="text-sm text-[var(--ink-soft)]">{t("lockDayHint")}</p>
            <p className="font-bold">
              {t("paidTotal")}: {lockPreview.paid_total.toFixed(2)} ({lockPreview.paid_count})
            </p>
            <p className="text-sm">
              {t("pendingPay")}: {lockPreview.pending_total.toFixed(2)} ({lockPreview.pending_count})
            </p>
            <label className="block text-sm">
              {t("cashReceived")}
              <input
                className="field mt-1"
                type="number"
                min={0}
                step="0.01"
                value={cashInput}
                onChange={(e) => setCashInput(e.target.value)}
              />
            </label>
            {shortagePreview > 0 ? (
              <p className="text-sm font-bold text-[var(--danger)]">
                {t("shortage")}: {shortagePreview.toFixed(2)}
              </p>
            ) : null}
            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                className="btn btn-primary flex-1"
                disabled={isPending("lock-confirm") || lockPreview.paid_count === 0}
                onClick={confirmLock}
              >
                {t("confirmLock")}
              </button>
              <button
                type="button"
                className="btn btn-ghost flex-1"
                onClick={() => setLockOpen(false)}
              >
                {t("cancel")}
              </button>
            </div>
            {lockPreview.paid_count === 0 ? (
              <p className="text-xs text-[var(--ink-soft)]">{t("nothingToClose")}</p>
            ) : null}
          </div>
        </div>
      ) : null}
    </main>
  );
}

function TicketCard({
  ticket,
  isPending,
  active,
  onOpenAdd,
  onCloseAdd,
  onCloseTicket,
  onPay,
  onCancel,
  addPanel,
}: {
  ticket: TicketWithItems;
  isPending: (key: string) => boolean;
  active: boolean;
  onOpenAdd: () => void;
  onCloseAdd: () => void;
  onCloseTicket: () => void;
  onPay: (id: number) => void;
  onCancel: (id: number) => void;
  addPanel: ReactNode;
}) {
  const { t } = useI18n();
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
              {ticket.ticket_type === "external" ? t("external") : t("waiter")} · {t("remaining")}{" "}
              {ticket.pending_total.toFixed(0)}
            </p>
          </div>
          {ticket.pending_total === 0 && ticket.items.length > 0 ? (
            <button
              type="button"
              className="btn !bg-white/15 !px-3 !py-1.5 !text-sm !text-white"
              disabled={isPending(`close-${ticket.id}`)}
              onClick={onCloseTicket}
            >
              {t("close")}
            </button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3">
        {pendingItems.length === 0 ? (
          <p className="rounded-xl bg-[#f3ebe0]/70 px-3 py-4 text-center text-sm text-[var(--ink-soft)]">
            {t("noPending")}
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
                  disabled={isPending(`item-${item.id}-pay`) || isPending(`item-${item.id}-cancel`)}
                  onClick={() => onPay(item.id)}
                >
                  {t("markPaid")}
                </button>
                <button
                  type="button"
                  className="btn btn-danger !flex-1 !py-1.5 !text-sm"
                  disabled={isPending(`item-${item.id}-pay`) || isPending(`item-${item.id}-cancel`)}
                  onClick={() => onCancel(item.id)}
                >
                  {t("cancelOrder")}
                </button>
              </div>
            </div>
          ))
        )}

        {settledItems.length > 0 ? (
          <div className="mt-1 space-y-1 border-t border-[var(--line)] pt-2">
            {settledItems.map((item) => (
              <p key={item.id} className="text-xs text-[var(--ink-soft)]">
                {item.status === "paid" ? t("paid") : t("cancelled")}: {item.item_name} ×
                {item.quantity}
              </p>
            ))}
          </div>
        ) : null}

        <div className="mt-auto pt-2">
          {active ? (
            <div className="space-y-2">
              {addPanel}
              <button type="button" className="btn btn-ghost w-full" onClick={onCloseAdd}>
                {t("hide")}
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-primary w-full" onClick={onOpenAdd}>
              {t("addOrder")}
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
  const { t } = useI18n();
  return (
    <div className="rounded-xl border border-[var(--line)] bg-[#f7f0e6] p-3">
      <div className="mb-2 flex gap-2">
        <button
          type="button"
          className={`btn !flex-1 !py-1.5 !text-sm ${addKind === "product" ? "btn-primary" : "btn-ghost"}`}
          onClick={() => setAddKind("product")}
        >
          {t("kitchenDrinks")}
        </button>
        <button
          type="button"
          className={`btn !flex-1 !py-1.5 !text-sm ${addKind === "shisha" ? "btn-primary" : "btn-ghost"}`}
          onClick={() => setAddKind("shisha")}
        >
          {t("shisha")} ({menu.shishaPrice})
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
              {p.name} — {p.price} (
              {p.stock_mode === "estimated"
                ? `≈${(p.stock * p.yield_per_unit).toFixed(0)}`
                : p.stock}
              )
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
              {s.name} — {s.kg_remaining.toFixed(3)} kg
            </option>
          ))}
        </select>
      )}

      <div className="mb-3 rounded-xl border border-[var(--line)] bg-[#fffdf8] p-3">
        <p className="mb-2 text-sm font-bold">{t("qty")}</p>
        <div className="mb-2 flex items-center gap-2">
          <button
            type="button"
            className="btn btn-ghost !min-h-12 !min-w-12 !px-0 !text-xl"
            aria-label="-"
            onClick={() => setQty(Math.max(1, qty - 1))}
          >
            −
          </button>
          <input
            className="field !min-h-12 flex-1 text-center text-xl font-bold"
            type="number"
            inputMode="numeric"
            min={1}
            value={qty}
            onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
          />
          <button
            type="button"
            className="btn btn-ghost !min-h-12 !min-w-12 !px-0 !text-xl"
            aria-label="+"
            onClick={() => setQty(qty + 1)}
          >
            +
          </button>
        </div>
        <div className="flex flex-wrap gap-2">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <button
              key={n}
              type="button"
              className={`btn !min-h-10 !min-w-10 !px-0 !text-sm ${
                qty === n ? "btn-primary" : "btn-ghost"
              }`}
              onClick={() => setQty(n)}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      <button type="button" className="btn btn-primary w-full !min-h-12" disabled={busy} onClick={onAdd}>
        {t("addToCard")} ×{qty}
      </button>
    </div>
  );
}
