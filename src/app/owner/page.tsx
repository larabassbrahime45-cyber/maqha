"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { api } from "@/lib/client-api";
import { useI18n } from "@/lib/i18n";
import type { Product, RecipeLine, ShishaType, StockMode, TicketWithItems } from "@/lib/types";

type Summary = {
  paid_total: number;
  paid_count: number;
  pending_total: number;
  pending_count: number;
  open_tickets: number;
};

export default function OwnerPage() {
  const { t } = useI18n();
  const [tab, setTab] = useState<"menu" | "inventory" | "shisha" | "summary" | "tickets">("menu");
  const [products, setProducts] = useState<Product[]>([]);
  const [shisha, setShisha] = useState<ShishaType[]>([]);
  const [tickets, setTickets] = useState<TicketWithItems[]>([]);
  const [shishaPrice, setShishaPrice] = useState(100);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const [pName, setPName] = useState("");
  const [pPrice, setPPrice] = useState("");
  const [pCategory, setPCategory] = useState("مشروبات");
  const [pCoffee, setPCoffee] = useState(false);
  const [pWater, setPWater] = useState(false);

  const [iName, setIName] = useState("");
  const [iStock, setIStock] = useState("");
  const [iMode, setIMode] = useState<StockMode>("estimated");
  const [iYield, setIYield] = useState("40");

  const menuProducts = products.filter((p) => p.product_role !== "ingredient");
  const ingredients = products.filter((p) => p.product_role === "ingredient");

  const [sName, setSName] = useState("");
  const [sKg, setSKg] = useState("");
  const [sGrams, setSGrams] = useState("20");
  const [priceInput, setPriceInput] = useState("100");

  const load = useCallback(async () => {
    const [productRows, shishaRes, summaryRes, ticketRows] = await Promise.all([
      api<Product[]>("/api/products?all=1"),
      api<{ types: ShishaType[]; price: number }>("/api/shisha?all=1"),
      api<Summary>("/api/summary"),
      api<TicketWithItems[]>("/api/tickets"),
    ]);
    setProducts(productRows);
    setShisha(shishaRes.types);
    setShishaPrice(shishaRes.price);
    setPriceInput(String(shishaRes.price));
    setSummary(summaryRes);
    setTickets(ticketRows);
  }, []);

  useEffect(() => {
    load()
      .catch((e: Error) => setError(e.message))
      .finally(() => setLoading(false));
  }, [load]);

  async function addProduct(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/products", {
        method: "POST",
        body: JSON.stringify({
          name: pName,
          price: Number(pPrice),
          stock: 0,
          category: pCategory,
          stock_mode: "exact",
          is_coffee: pCoffee,
          is_water: pWater,
          product_role: "menu",
        }),
      });
      setPName("");
      setPPrice("");
      setPCoffee(false);
      setPWater(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  }

  async function addIngredient(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/products", {
        method: "POST",
        body: JSON.stringify({
          name: iName,
          price: 0,
          stock: Number(iStock || 0),
          category: "مواد أولية",
          stock_mode: iMode,
          yield_per_unit: iMode === "estimated" ? Number(iYield || 1) : 1,
          product_role: "ingredient",
        }),
      });
      setIName("");
      setIStock("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  }

  async function updateProduct(product: Product, patch: Partial<Product>) {
    setBusy(true);
    setError("");
    try {
      await api("/api/products", {
        method: "PATCH",
        body: JSON.stringify({ id: product.id, ...patch }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  }

  async function clearCatalog() {
    if (!confirm(t("clearConfirm"))) return;
    setBusy(true);
    setError("");
    try {
      await api("/api/products?scope=catalog", { method: "DELETE" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  }

  async function forceRemoveTicket(ticketId: number) {
    if (!confirm(t("deleteTicketConfirm"))) return;
    setBusy(true);
    setError("");
    try {
      await api(`/api/tickets/${ticketId}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "force_remove" }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  }

  async function addShisha(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/shisha", {
        method: "POST",
        body: JSON.stringify({
          name: sName,
          kg: Number(sKg),
          grams_per_serve: Number(sGrams || 20),
        }),
      });
      setSName("");
      setSKg("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  }

  async function addKg(id: number, kg: number) {
    if (!Number.isFinite(kg) || kg <= 0) return;
    setBusy(true);
    setError("");
    try {
      await api("/api/shisha", {
        method: "PATCH",
        body: JSON.stringify({ id, add_kg: kg }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  }

  async function saveShishaPrice(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/api/shisha", {
        method: "PATCH",
        body: JSON.stringify({ price: Number(priceInput) }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <main className="page-shell">
        <p className="text-[var(--ink-soft)]">{t("loading")}</p>
      </main>
    );
  }

  return (
    <main className="page-shell">
      <AppHeader backLabel={t("backHome")} />

      <section className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="brand-mark mb-2 text-4xl font-bold">{t("ownerTitle")}</h1>
          <p className="text-[var(--ink-soft)]">{t("ownerBlurb")}</p>
        </div>
        <button type="button" className="btn btn-danger" disabled={busy} onClick={clearCatalog}>
          {t("clearAll")}
        </button>
      </section>

      <div className="mb-5 flex flex-wrap gap-2">
        {(
          [
            ["menu", t("menuTab")],
            ["inventory", t("inventoryTab")],
            ["shisha", t("shishaTab")],
            ["tickets", t("ticketsTab")],
            ["summary", t("summaryTab")],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className={`btn ${tab === key ? "btn-primary" : "btn-ghost"}`}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {error ? <p className="mb-4 text-sm text-[var(--danger)]">{error}</p> : null}

      {tab === "menu" ? (
        <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
          <form onSubmit={addProduct} className="panel h-fit space-y-3 p-4">
            <h2 className="brand-mark text-2xl font-bold">{t("addProduct")}</h2>
            <p className="text-sm text-[var(--ink-soft)]">{t("menuBlurb")}</p>
            <input
              className="field"
              placeholder={t("productName")}
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              required
            />
            <input
              className="field"
              placeholder={t("price")}
              type="number"
              min={0}
              step="0.01"
              value={pPrice}
              onChange={(e) => setPPrice(e.target.value)}
              required
            />
            <select
              className="field"
              value={pCategory}
              onChange={(e) => setPCategory(e.target.value)}
            >
              <option value="مشروبات">{t("drinks")}</option>
              <option value="مطبخ">{t("kitchen")}</option>
              <option value="حلويات">{t("sweets")}</option>
              <option value="أخرى">{t("other")}</option>
            </select>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={pCoffee}
                onChange={(e) => {
                  setPCoffee(e.target.checked);
                  if (e.target.checked) setPWater(false);
                }}
              />
              {t("isCoffee")}
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={pWater}
                onChange={(e) => {
                  setPWater(e.target.checked);
                  if (e.target.checked) setPCoffee(false);
                }}
              />
              {t("isWater")}
            </label>
            <button className="btn btn-primary w-full" disabled={busy} type="submit">
              {t("saveProduct")}
            </button>
          </form>

          <div className="space-y-4">
            <div className="panel p-4">
              <h2 className="font-bold">{t("recipeTitle")}</h2>
              <p className="mt-1 text-sm text-[var(--ink-soft)]">{t("recipeBlurb")}</p>
            </div>
            <div className="panel overflow-hidden">
              <div className="border-b border-[var(--line)] px-4 py-3">
                <h2 className="font-bold">{t("menuTab")}</h2>
              </div>
              {menuProducts.length === 0 ? (
                <p className="p-6 text-sm text-[var(--ink-soft)]">{t("cleared")}</p>
              ) : (
                <div className="divide-y divide-[var(--line)]">
                  {menuProducts.map((product) => (
                    <MenuProductRow
                      key={product.id}
                      product={product}
                      ingredients={ingredients}
                      busy={busy}
                      onUpdate={updateProduct}
                      onError={setError}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {tab === "inventory" ? (
        <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
          <form onSubmit={addIngredient} className="panel h-fit space-y-3 p-4">
            <h2 className="brand-mark text-2xl font-bold">{t("addIngredient")}</h2>
            <p className="text-sm text-[var(--ink-soft)]">{t("inventoryBlurb")}</p>
            <input
              className="field"
              placeholder={t("ingredientName")}
              value={iName}
              onChange={(e) => setIName(e.target.value)}
              required
            />
            <input
              className="field"
              placeholder={t("stockQty")}
              type="number"
              step="0.01"
              value={iStock}
              onChange={(e) => setIStock(e.target.value)}
            />
            <label className="block text-sm font-bold">
              {t("stockMode")}
              <select
                className="field mt-1"
                value={iMode}
                onChange={(e) => setIMode(e.target.value as StockMode)}
              >
                <option value="exact">{t("exact")}</option>
                <option value="estimated">{t("estimated")}</option>
              </select>
            </label>
            {iMode === "estimated" ? (
              <label className="block text-sm">
                {t("yieldPerUnit")}
                <input
                  className="field mt-1"
                  type="number"
                  min={0.01}
                  step="0.01"
                  value={iYield}
                  onChange={(e) => setIYield(e.target.value)}
                  required
                />
                <span className="mt-1 block text-xs text-[var(--ink-soft)]">{t("yieldHint")}</span>
              </label>
            ) : null}
            <button className="btn btn-primary w-full" disabled={busy} type="submit">
              {t("saveProduct")}
            </button>
          </form>

          <div className="space-y-5">
            <div className="panel overflow-hidden">
              <div className="border-b border-[var(--line)] px-4 py-3">
                <h2 className="font-bold">{t("inventoryTab")} — {t("roleIngredient")}</h2>
                <p className="mt-1 text-xs text-[var(--ink-soft)]">{t("stockHint")}</p>
              </div>
              {ingredients.length === 0 ? (
                <p className="p-6 text-sm text-[var(--ink-soft)]">{t("cleared")}</p>
              ) : (
                <div className="divide-y divide-[var(--line)]">
                  {ingredients.map((product) => (
                    <StockRow
                      key={product.id}
                      product={product}
                      busy={busy}
                      onUpdate={updateProduct}
                    />
                  ))}
                </div>
              )}
            </div>

            <div className="panel overflow-hidden">
              <div className="border-b border-[var(--line)] px-4 py-3">
                <h2 className="font-bold">{t("menuTab")} — {t("stock")}</h2>
                <p className="mt-1 text-xs text-[var(--ink-soft)]">{t("stockHint")}</p>
              </div>
              <div className="divide-y divide-[var(--line)]">
                {menuProducts.map((product) => (
                  <StockRow
                    key={product.id}
                    product={product}
                    busy={busy}
                    onUpdate={updateProduct}
                    showMode
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {tab === "shisha" ? (
        <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
          <div className="space-y-4">
            <form onSubmit={addShisha} className="panel space-y-3 p-4">
              <h2 className="brand-mark text-2xl font-bold">{t("addTobacco")}</h2>
              <p className="text-sm text-[var(--ink-soft)]">{t("tobaccoHint")}</p>
              <input
                className="field"
                placeholder={t("typeName")}
                value={sName}
                onChange={(e) => setSName(e.target.value)}
                required
              />
              <input
                className="field"
                placeholder={t("kgQty")}
                type="number"
                min={0}
                step="0.001"
                value={sKg}
                onChange={(e) => setSKg(e.target.value)}
                required
              />
              <input
                className="field"
                placeholder={t("gramsPer")}
                type="number"
                min={1}
                step="1"
                value={sGrams}
                onChange={(e) => setSGrams(e.target.value)}
              />
              <button className="btn btn-primary w-full" disabled={busy} type="submit">
                {t("addStock")}
              </button>
            </form>

            <form onSubmit={saveShishaPrice} className="panel space-y-3 p-4">
              <h2 className="font-bold">{t("shishaPrice")}</h2>
              <input
                className="field"
                type="number"
                min={0}
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
              />
              <button className="btn btn-primary w-full" disabled={busy} type="submit">
                {t("savePrice")} ({t("current")} {shishaPrice})
              </button>
            </form>
          </div>

          <div className="panel overflow-hidden">
            <div className="border-b border-[var(--line)] px-4 py-3">
              <h2 className="font-bold">{t("shishaStock")}</h2>
            </div>
            <div className="divide-y divide-[var(--line)]">
              {shisha.map((type) => (
                <ShishaRow key={type.id} type={type} busy={busy} onAddKg={addKg} />
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {tab === "tickets" ? (
        <div className="panel overflow-hidden">
          <div className="border-b border-[var(--line)] px-4 py-3">
            <h2 className="font-bold">{t("openTicketsList")}</h2>
            <p className="mt-1 text-sm text-[var(--ink-soft)]">{t("unpaidOnlyOwner")}</p>
          </div>
          {tickets.length === 0 ? (
            <p className="p-6 text-sm text-[var(--ink-soft)]">{t("noOpenTickets")}</p>
          ) : (
            <div className="divide-y divide-[var(--line)]">
              {tickets.map((ticket) => {
                const pendingCount = ticket.items.filter((i) => i.status === "pending").length;
                return (
                  <div
                    key={ticket.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex-1">
                      <p className="font-bold">{ticket.waiter_name}</p>
                      <p className="text-sm text-[var(--ink-soft)]">
                        {ticket.ticket_type === "external" ? t("external") : t("waiter")} ·{" "}
                        {t("pendingAmount")} {ticket.pending_total.toFixed(0)} ({pendingCount}) ·{" "}
                        {t("paid")} {ticket.paid_total.toFixed(0)}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="btn btn-danger"
                      disabled={busy}
                      onClick={() => forceRemoveTicket(ticket.id)}
                    >
                      {t("deleteTicket")}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {tab === "summary" && summary ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SummaryCard
            title={t("paidSales")}
            value={`${summary.paid_total.toFixed(0)}`}
            hint={`${summary.paid_count} ${t("orders")}`}
          />
          <SummaryCard
            title={t("pendingOrders")}
            value={`${summary.pending_total.toFixed(0)}`}
            hint={`${summary.pending_count} ${t("orders")}`}
          />
          <SummaryCard
            title={t("openTickets")}
            value={`${summary.open_tickets}`}
            hint={t("waitersExternal")}
          />
        </div>
      ) : null}
    </main>
  );
}

function SummaryCard({ title, value, hint }: { title: string; value: string; hint: string }) {
  return (
    <div className="panel p-5">
      <p className="text-sm text-[var(--ink-soft)]">{title}</p>
      <p className="brand-mark mt-2 text-4xl font-bold">{value}</p>
      <p className="mt-1 text-sm text-[var(--ink-soft)]">{hint}</p>
    </div>
  );
}

function MenuProductRow({
  product,
  ingredients,
  busy,
  onUpdate,
  onError,
}: {
  product: Product;
  ingredients: Product[];
  busy: boolean;
  onUpdate: (product: Product, patch: Partial<Product>) => void;
  onError: (msg: string) => void;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [lines, setLines] = useState<RecipeLine[]>([]);
  const [loadingRecipe, setLoadingRecipe] = useState(false);
  const [ingredientId, setIngredientId] = useState<number | "">("");
  const [servings, setServings] = useState("1");
  const [saving, setSaving] = useState(false);

  async function loadRecipe() {
    setLoadingRecipe(true);
    try {
      const res = await api<{ lines: RecipeLine[] }>(`/api/recipes?menu_id=${product.id}`);
      setLines(res.lines);
      if (ingredients[0] && ingredientId === "") setIngredientId(ingredients[0].id);
    } catch (err) {
      onError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setLoadingRecipe(false);
    }
  }

  async function toggleRecipe() {
    if (!open) await loadRecipe();
    setOpen((v) => !v);
  }

  async function addLine(e: FormEvent) {
    e.preventDefault();
    if (!ingredientId) return;
    setSaving(true);
    try {
      const res = await api<{ lines: RecipeLine[] }>("/api/recipes", {
        method: "POST",
        body: JSON.stringify({
          menu_product_id: product.id,
          ingredient_id: ingredientId,
          servings: Number(servings || 1),
        }),
      });
      setLines(res.lines);
      setServings("1");
    } catch (err) {
      onError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setSaving(false);
    }
  }

  async function removeLine(id: number) {
    setSaving(true);
    try {
      const res = await api<{ lines: RecipeLine[] }>(`/api/recipes?id=${id}`, {
        method: "DELETE",
      });
      setLines(res.lines);
    } catch (err) {
      onError(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex-1">
          <p className="font-bold">
            {product.name}
            {!product.active ? (
              <span className="ms-2 text-xs text-[var(--danger)]">({t("stopped")})</span>
            ) : null}
          </p>
          <p className="text-sm text-[var(--ink-soft)]">
            {product.category}
            {product.is_coffee ? " · café" : ""}
            {product.is_water ? " · eau" : ""}
          </p>
        </div>
        <label className="text-sm">
          {t("price")}
          <input
            className="field mt-1 !w-28"
            type="number"
            min={0}
            defaultValue={product.price}
            onBlur={(e) => {
              const price = Number(e.target.value);
              if (price !== product.price) onUpdate(product, { price });
            }}
          />
        </label>
        <button
          type="button"
          className="btn btn-ghost !text-sm"
          disabled={busy}
          onClick={() => onUpdate(product, { active: !product.active })}
        >
          {product.active ? t("deactivate") : t("activate")}
        </button>
        {!product.is_water ? (
          <button type="button" className="btn btn-primary !text-sm" onClick={toggleRecipe}>
            {t("manageRecipe")}
          </button>
        ) : null}
      </div>

      {open && !product.is_water ? (
        <div className="mt-3 rounded-xl border border-[var(--line)] bg-[#fffdf8] p-3">
          <p className="mb-2 text-sm font-bold">
            {t("recipeFor")}: {product.name}
          </p>
          {loadingRecipe ? (
            <p className="text-sm text-[var(--ink-soft)]">{t("loading")}</p>
          ) : (
            <>
              {lines.length === 0 ? (
                <p className="mb-2 text-sm text-[var(--ink-soft)]">{t("noRecipe")}</p>
              ) : (
                <ul className="mb-3 space-y-2">
                  {lines.map((line) => (
                    <li
                      key={line.id}
                      className="flex flex-wrap items-center justify-between gap-2 text-sm"
                    >
                      <span>
                        {line.ingredient_name} · {t("amountPerSale")}{" "}
                        {line.amount_per_sale.toFixed(4)}
                        {line.ingredient_stock_mode === "estimated"
                          ? ` (≈${(line.amount_per_sale * line.ingredient_yield_per_unit).toFixed(1)} ${t("servingsPerSale")})`
                          : ""}
                      </span>
                      <button
                        type="button"
                        className="btn btn-danger !py-1 !text-xs"
                        disabled={saving}
                        onClick={() => removeLine(line.id)}
                      >
                        {t("removeLine")}
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {ingredients.length === 0 ? (
                <p className="text-sm text-[var(--ink-soft)]">{t("noIngredientsYet")}</p>
              ) : (
                <form onSubmit={addLine} className="flex flex-col gap-2 sm:flex-row sm:items-end">
                  <label className="flex-1 text-sm">
                    {t("addRecipeLine")}
                    <select
                      className="field mt-1"
                      value={ingredientId}
                      onChange={(e) => setIngredientId(Number(e.target.value))}
                    >
                      {ingredients.map((ing) => (
                        <option key={ing.id} value={ing.id}>
                          {ing.name} (
                          {ing.stock_mode === "estimated" ? t("estimatedLabel") : t("exactLabel")})
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="text-sm sm:w-36">
                    {t("servingsPerSale")}
                    <input
                      className="field mt-1"
                      type="number"
                      min={0.01}
                      step="0.01"
                      value={servings}
                      onChange={(e) => setServings(e.target.value)}
                      required
                    />
                  </label>
                  <button className="btn btn-primary" disabled={saving} type="submit">
                    {t("addRecipeLine")}
                  </button>
                </form>
              )}
              <p className="mt-2 text-xs text-[var(--ink-soft)]">{t("servingsHint")}</p>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

function StockRow({
  product,
  busy,
  onUpdate,
  showMode = true,
}: {
  product: Product;
  busy: boolean;
  onUpdate: (product: Product, patch: Partial<Product>) => void;
  showMode?: boolean;
}) {
  const { t } = useI18n();
  const negative = product.stock < 0;
  return (
    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <div className="flex-1">
        <p className="font-bold">
          {product.name}
          {negative ? (
            <span className="ms-2 text-xs text-[var(--danger)]">({t("negativeStock")})</span>
          ) : null}
        </p>
        <p className="text-sm text-[var(--ink-soft)]">
          {product.category}
          {showMode
            ? ` · ${product.stock_mode === "estimated" ? t("estimatedLabel") : t("exactLabel")}`
            : ""}
          {product.stock_mode === "estimated"
            ? ` · ${t("servingsLeft")} ${(product.stock * product.yield_per_unit).toFixed(0)}`
            : null}
        </p>
      </div>
      <label className="text-sm">
        {t("stock")}
        <input
          className={`field mt-1 !w-28 ${negative ? "!border-[var(--danger)]" : ""}`}
          type="number"
          step="0.01"
          defaultValue={product.stock}
          key={`${product.id}-${product.stock}`}
          onBlur={(e) => {
            const stock = Number(e.target.value);
            if (stock !== product.stock) onUpdate(product, { stock });
          }}
        />
      </label>
      {product.stock_mode === "estimated" ? (
        <label className="text-sm">
          {t("yieldPerUnit")}
          <input
            className="field mt-1 !w-28"
            type="number"
            min={0.01}
            defaultValue={product.yield_per_unit}
            key={`${product.id}-y-${product.yield_per_unit}`}
            onBlur={(e) => {
              const yield_per_unit = Number(e.target.value);
              if (yield_per_unit !== product.yield_per_unit) {
                onUpdate(product, { yield_per_unit });
              }
            }}
          />
        </label>
      ) : null}
      {showMode ? (
        <select
          className="field !w-auto"
          value={product.stock_mode}
          disabled={busy}
          onChange={(e) =>
            onUpdate(product, { stock_mode: e.target.value as StockMode })
          }
        >
          <option value="exact">{t("exact")}</option>
          <option value="estimated">{t("estimated")}</option>
        </select>
      ) : null}
    </div>
  );
}

function ShishaRow({
  type,
  busy,
  onAddKg,
}: {
  type: ShishaType;
  busy: boolean;
  onAddKg: (id: number, kg: number) => void;
}) {
  const { t } = useI18n();
  const [extra, setExtra] = useState("");
  const serves = Math.floor((type.kg_remaining * 1000) / type.grams_per_serve);

  return (
    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <div className="flex-1">
        <p className="font-bold">{type.name}</p>
        <p
          className={`text-sm ${type.kg_remaining < 0 ? "text-[var(--danger)]" : "text-[var(--ink-soft)]"}`}
        >
          {type.kg_remaining.toFixed(3)} kg · {t("aboutServes")} {serves} {t("shishaUnit")} ·{" "}
          {type.grams_per_serve}g
          {type.kg_remaining < 0 ? ` · ${t("negativeStock")}` : ""}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <input
          className="field !w-28"
          type="number"
          min={0}
          step="0.001"
          placeholder="+ kg"
          value={extra}
          onChange={(e) => setExtra(e.target.value)}
        />
        <button
          type="button"
          className="btn btn-primary !text-sm"
          disabled={busy}
          onClick={() => {
            onAddKg(type.id, Number(extra));
            setExtra("");
          }}
        >
          {t("addKg")}
        </button>
      </div>
    </div>
  );
}
