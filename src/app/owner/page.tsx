"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { AppHeader } from "@/components/AppHeader";
import { api } from "@/lib/client-api";
import type { Product, ShishaType } from "@/lib/types";

type Summary = {
  paid_total: number;
  paid_count: number;
  pending_total: number;
  pending_count: number;
  open_tickets: number;
};

export default function OwnerPage() {
  const [tab, setTab] = useState<"inventory" | "shisha" | "summary">("inventory");
  const [products, setProducts] = useState<Product[]>([]);
  const [shisha, setShisha] = useState<ShishaType[]>([]);
  const [shishaPrice, setShishaPrice] = useState(100);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const [pName, setPName] = useState("");
  const [pPrice, setPPrice] = useState("");
  const [pStock, setPStock] = useState("");
  const [pCategory, setPCategory] = useState("مشروبات");

  const [sName, setSName] = useState("");
  const [sKg, setSKg] = useState("");
  const [sGrams, setSGrams] = useState("20");
  const [priceInput, setPriceInput] = useState("100");

  const load = useCallback(async () => {
    const [productRows, shishaRes, summaryRes] = await Promise.all([
      api<Product[]>("/api/products?all=1"),
      api<{ types: ShishaType[]; price: number }>("/api/shisha?all=1"),
      api<Summary>("/api/summary"),
    ]);
    setProducts(productRows);
    setShisha(shishaRes.types);
    setShishaPrice(shishaRes.price);
    setPriceInput(String(shishaRes.price));
    setSummary(summaryRes);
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
          stock: Number(pStock || 0),
          category: pCategory,
        }),
      });
      setPName("");
      setPPrice("");
      setPStock("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطأ");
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
      setError(err instanceof Error ? err.message : "خطأ");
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
      setError(err instanceof Error ? err.message : "خطأ");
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
      setError(err instanceof Error ? err.message : "خطأ");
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
      <AppHeader backLabel="العودة للرئيسية" />

      <section className="mb-6">
        <h1 className="brand-mark mb-2 text-4xl font-bold">قائمة المالك</h1>
        <p className="text-[var(--ink-soft)]">المخزون مع التسعير، مخزون الشيشة بالكيلو، ومتابعة المبيعات.</p>
      </section>

      <div className="mb-5 flex flex-wrap gap-2">
        {(
          [
            ["inventory", "المخزون والتسعير"],
            ["shisha", "الشيشة"],
            ["summary", "الملخص"],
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

      {tab === "inventory" ? (
        <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
          <form onSubmit={addProduct} className="panel h-fit space-y-3 p-4">
            <h2 className="brand-mark text-2xl font-bold">إضافة منتج</h2>
            <input
              className="field"
              placeholder="اسم المنتج"
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              required
            />
            <input
              className="field"
              placeholder="السعر"
              type="number"
              min={0}
              step="0.01"
              value={pPrice}
              onChange={(e) => setPPrice(e.target.value)}
              required
            />
            <input
              className="field"
              placeholder="الكمية في المخزون"
              type="number"
              min={0}
              step="0.01"
              value={pStock}
              onChange={(e) => setPStock(e.target.value)}
            />
            <select
              className="field"
              value={pCategory}
              onChange={(e) => setPCategory(e.target.value)}
            >
              <option value="مشروبات">مشروبات</option>
              <option value="مطبخ">مطبخ</option>
              <option value="حلويات">حلويات</option>
              <option value="أخرى">أخرى</option>
            </select>
            <button className="btn btn-primary w-full" disabled={busy} type="submit">
              حفظ المنتج
            </button>
          </form>

          <div className="panel overflow-hidden">
            <div className="border-b border-[var(--line)] px-4 py-3">
              <h2 className="font-bold">قائمة المخزون</h2>
            </div>
            <div className="divide-y divide-[var(--line)]">
              {products.map((product) => (
                <div key={product.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                  <div className="flex-1">
                    <p className="font-bold">
                      {product.name}
                      {!product.active ? (
                        <span className="mr-2 text-xs text-[var(--danger)]"> (موقوف)</span>
                      ) : null}
                    </p>
                    <p className="text-sm text-[var(--ink-soft)]">{product.category}</p>
                  </div>
                  <label className="text-sm">
                    السعر
                    <input
                      className="field mt-1 !w-28"
                      type="number"
                      min={0}
                      defaultValue={product.price}
                      onBlur={(e) => {
                        const price = Number(e.target.value);
                        if (price !== product.price) updateProduct(product, { price });
                      }}
                    />
                  </label>
                  <label className="text-sm">
                    المخزون
                    <input
                      className="field mt-1 !w-28"
                      type="number"
                      min={0}
                      defaultValue={product.stock}
                      onBlur={(e) => {
                        const stock = Number(e.target.value);
                        if (stock !== product.stock) updateProduct(product, { stock });
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    className="btn btn-ghost !text-sm"
                    disabled={busy}
                    onClick={() => updateProduct(product, { active: !product.active })}
                  >
                    {product.active ? "إيقاف" : "تفعيل"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {tab === "shisha" ? (
        <div className="grid gap-5 lg:grid-cols-[340px_1fr]">
          <div className="space-y-4">
            <form onSubmit={addShisha} className="panel space-y-3 p-4">
              <h2 className="brand-mark text-2xl font-bold">إضافة تبغ</h2>
              <p className="text-sm text-[var(--ink-soft)]">
                سجّل الكيلوات التي تشتريها من كل نوع. البيع بسعر موحّد للشيشة.
              </p>
              <input
                className="field"
                placeholder="اسم النوع (تفاح، عنب...)"
                value={sName}
                onChange={(e) => setSName(e.target.value)}
                required
              />
              <input
                className="field"
                placeholder="الكمية بالكغ"
                type="number"
                min={0}
                step="0.001"
                value={sKg}
                onChange={(e) => setSKg(e.target.value)}
                required
              />
              <input
                className="field"
                placeholder="جرام لكل شيشة"
                type="number"
                min={1}
                step="1"
                value={sGrams}
                onChange={(e) => setSGrams(e.target.value)}
              />
              <button className="btn btn-primary w-full" disabled={busy} type="submit">
                إضافة / زيادة المخزون
              </button>
            </form>

            <form onSubmit={saveShishaPrice} className="panel space-y-3 p-4">
              <h2 className="font-bold">سعر الشيشة الموحّد</h2>
              <input
                className="field"
                type="number"
                min={0}
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
              />
              <button className="btn btn-primary w-full" disabled={busy} type="submit">
                حفظ السعر (حالياً {shishaPrice})
              </button>
            </form>
          </div>

          <div className="panel overflow-hidden">
            <div className="border-b border-[var(--line)] px-4 py-3">
              <h2 className="font-bold">مخزون أنواع الشيشة</h2>
            </div>
            <div className="divide-y divide-[var(--line)]">
              {shisha.map((type) => (
                <ShishaRow key={type.id} type={type} busy={busy} onAddKg={addKg} />
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {tab === "summary" && summary ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SummaryCard title="المبيعات المدفوعة" value={`${summary.paid_total.toFixed(0)}`} hint={`${summary.paid_count} طلب`} />
          <SummaryCard title="معلّق للدفع" value={`${summary.pending_total.toFixed(0)}`} hint={`${summary.pending_count} طلب`} />
          <SummaryCard title="بطاقات مفتوحة" value={`${summary.open_tickets}`} hint="نوادل + خارجي" />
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

function ShishaRow({
  type,
  busy,
  onAddKg,
}: {
  type: ShishaType;
  busy: boolean;
  onAddKg: (id: number, kg: number) => void;
}) {
  const [extra, setExtra] = useState("");
  const serves = Math.floor((type.kg_remaining * 1000) / type.grams_per_serve);

  return (
    <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
      <div className="flex-1">
        <p className="font-bold">{type.name}</p>
        <p className="text-sm text-[var(--ink-soft)]">
          {type.kg_remaining.toFixed(3)} كغ · حوالي {serves} شيشة · {type.grams_per_serve}غ/حصة
        </p>
      </div>
      <div className="flex items-center gap-2">
        <input
          className="field !w-28"
          type="number"
          min={0}
          step="0.001"
          placeholder="+ كغ"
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
          زيادة
        </button>
      </div>
    </div>
  );
}
