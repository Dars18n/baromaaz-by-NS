"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { formatPrice } from "@/lib/format";
import { api } from "./api";
import ProductForm from "./ProductForm";

const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "Free Size"];
const LOW = 2; // a size with this many or fewer left counts as "low stock"
const FILTERS = [["all", "All"], ["low", "Low stock"], ["out", "Sold out"], ["hidden", "Hidden"]];

const total = (p) => p.variants.reduce((s, v) => s + v.stock, 0);
const isOut = (p) => total(p) === 0;
const isLow = (p) => !isOut(p) && p.variants.some((v) => v.stock > 0 && v.stock <= LOW);

// Inventory: add products (with photos), change stock per size, prices and details, show/hide or delete.
// Every save shows on the shop within seconds.
export default function ProductsPanel({ notify }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [filter, setFilter] = useState("all");

  const load = useCallback(async () => {
    try { setData(await api("/api/admin/products")); setError(""); } catch (e) { setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const products = data?.products || [];
  const stats = useMemo(() => ({
    live: products.filter((p) => p.is_active).length,
    hidden: products.filter((p) => !p.is_active).length,
    units: products.reduce((s, p) => s + total(p), 0),
    low: products.filter(isLow).length,
    out: products.filter(isOut).length,
  }), [products]);

  if (error) return <p role="alert" className="text-sm text-[#b3261e]">{error}</p>;
  if (!data) return <p className="text-sm text-ink-muted">Loading inventory…</p>;

  const list = products.filter((p) => {
    if (cat && p.category !== cat) return false;
    if (filter === "low" && !isLow(p)) return false;
    if (filter === "out" && !isOut(p)) return false;
    if (filter === "hidden" && p.is_active) return false;
    return !q || `${p.name} ${p.category} ${p.color || ""}`.toLowerCase().includes(q.toLowerCase());
  });
  const catName = (slug) => data.categories.find((c) => c.slug === slug)?.name || slug;

  return (
    <div>
      {/* summary */}
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          ["Products on the shop", stats.live, stats.hidden ? `${stats.hidden} hidden` : "", "all"],
          ["Pieces in stock", stats.units, "all sizes", "all"],
          ["Low stock", stats.low, `${LOW} or fewer left in a size`, "low"],
          ["Sold out", stats.out, "no sizes left", "out"],
        ].map(([label, n, sub, f]) => (
          <button key={label} type="button" onClick={() => setFilter(f)} className={`border bg-white/70 p-4 text-left transition-colors hover:border-ink ${filter === f && f !== "all" ? "border-ink" : "border-ink/10"}`}>
            <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-ink-muted">{label}</dt>
            <dd className={`mt-1 font-serif text-3xl ${f === "out" && n ? "text-[#b3261e]" : f === "low" && n ? "text-[#a15c00]" : ""}`}>{n}</dd>
            {sub && <dd className="text-xs text-ink-muted">{sub}</dd>}
          </button>
        ))}
      </dl>

      {adding ? (
        <div className="mt-6">
          <ProductForm
            categories={data.categories}
            currentDrop={data.currentDrop}
            onCancel={() => setAdding(false)}
            onDone={async () => { setAdding(false); notify("Product added — it is live on the shop."); await load(); }}
          />
        </div>
      ) : (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button onClick={() => setAdding(true)} className="btn-dark">+ Add product</button>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" aria-label="Search products" className="input max-w-[220px]" />
          <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category" className="input max-w-[180px]">
            <option value="">All categories</option>
            {data.categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
          </select>
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map(([id, label]) => (
              <button key={id} onClick={() => setFilter(id)} aria-pressed={filter === id}
                className={`min-h-[40px] border px-3.5 text-xs font-medium uppercase tracking-[0.12em] ${filter === id ? "border-ink bg-ink text-ivory" : "border-ink/25 hover:border-ink"}`}>{label}</button>
            ))}
          </div>
        </div>
      )}

      <ul className="mt-6 space-y-3">
        {list.map((p) => <InventoryRow key={p.id} product={p} categories={data.categories} catName={catName} currentDrop={data.currentDrop} notify={notify} reload={load} />)}
        {!list.length && <li className="border border-ink/10 bg-beige p-10 text-center text-sm text-ink-muted">No products match.</li>}
      </ul>
    </div>
  );
}

export function InventoryRow({ product: p, categories, catName, currentDrop, notify, reload }) {
  const saved = Object.fromEntries(p.variants.map((v) => [v.size, v.stock]));
  const [stock, setStock] = useState(saved);
  const [price, setPrice] = useState(String(p.price));
  const [mrp, setMrp] = useState(String(p.mrp));
  const [details, setDetails] = useState(null); // open "edit details" form
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // when fresh numbers arrive from the server, start again from them
  const key = JSON.stringify([p.variants, p.price, p.mrp]);
  useEffect(() => {
    setStock(Object.fromEntries(p.variants.map((v) => [v.size, v.stock])));
    setPrice(String(p.price));
    setMrp(String(p.mrp));
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const added = Object.keys(stock).filter((s) => !(s in saved));
  const removed = Object.keys(saved).filter((s) => !(s in stock));
  const changed = Object.keys(saved).filter((s) => s in stock && Number(stock[s]) !== saved[s]);
  const priceChanged = Number(price) !== p.price || Number(mrp) !== p.mrp;
  const dirty = added.length || removed.length || changed.length || priceChanged;
  const units = Object.values(stock).reduce((s, n) => s + (Number(n) || 0), 0);
  const unused = SIZES.filter((s) => !(s in stock));

  const send = async (body, ok) => {
    setBusy(true);
    try {
      const r = await api(`/api/admin/products/${p.id}`, { method: "PATCH", body });
      notify(r.warning || ok, r.warning ? "error" : undefined);
      await reload();
      return true;
    } catch (e) {
      notify(e.message, "error");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const save = () => {
    const body = {
      stock: changed.map((s) => ({ size: s, from: saved[s], to: Number(stock[s]) || 0 })),
      addSizes: added.map((s) => ({ size: s, stock: Number(stock[s]) || 0 })),
      removeSizes: removed,
    };
    if (priceChanged) Object.assign(body, { price: Number(price), mrp: mrp === "" ? "" : Number(mrp) });
    send(body, "Saved — the shop is updated.");
  };
  const reset = () => { setStock(saved); setPrice(String(p.price)); setMrp(String(p.mrp)); };
  const setSize = (s, n) => setStock((st) => ({ ...st, [s]: Math.max(0, Math.min(9999, n)) }));

  return (
    <div className={`border bg-white/60 ${dirty ? "border-terracotta-dark" : "border-ink/10"}`}>
      <div className="flex flex-wrap gap-4 p-4">
        <div className="w-16 shrink-0 self-start bg-beige">
          {p.image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.image} alt="" loading="lazy" className="aspect-[4/5] w-full object-cover" />}
        </div>

        <div className="min-w-[200px] flex-1">
          <p className="font-medium leading-snug">
            {p.name}
            {!p.is_active && <span className="ml-2 inline-block whitespace-nowrap bg-ink/10 px-2 py-0.5 align-middle text-[10px] uppercase tracking-wider">Hidden</span>}
            {total(p) === 0 && <span className="ml-2 inline-block whitespace-nowrap bg-[#b3261e] px-2 py-0.5 align-middle text-[10px] uppercase tracking-wider text-white">Sold out</span>}
            {p.most_wanted && <span className="ml-2 inline-block whitespace-nowrap border border-ink/20 px-2 py-0.5 align-middle text-[10px] uppercase tracking-wider">Most wanted</span>}
            {p.inCurrentDrop && <span className="ml-2 inline-block whitespace-nowrap border border-terracotta-dark/40 px-2 py-0.5 align-middle text-[10px] uppercase tracking-wider text-terracotta-dark">{currentDrop?.name || "Current"} drop</span>}
          </p>
          <p className="mt-0.5 text-sm text-ink-muted">{catName(p.category)}{p.color ? ` · ${p.color}` : ""} · <a href={`/product/${p.slug}`} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">view on shop ↗</a></p>

          {/* stock per size */}
          <div className="mt-3 flex flex-wrap gap-2">
            {Object.keys(stock).sort((a, b) => SIZES.indexOf(a) - SIZES.indexOf(b)).map((s) => {
              const n = Number(stock[s]) || 0;
              const tone = n === 0 ? "border-[#b3261e]/50 bg-[#b3261e]/5" : n <= LOW ? "border-[#a15c00]/50 bg-[#a15c00]/5" : "border-ink/15 bg-white";
              return (
                <div key={s} className={`flex items-center border ${tone}`}>
                  <span className="w-11 px-1 text-center text-[11px] font-medium uppercase">{s === "Free Size" ? "Free" : s}</span>
                  <button type="button" onClick={() => setSize(s, n - 1)} aria-label={`One less in ${s}`} className="h-9 w-8 text-lg leading-none hover:bg-ink/5">−</button>
                  <input type="number" inputMode="numeric" min="0" max="9999" value={stock[s]} onChange={(e) => setStock((st) => ({ ...st, [s]: e.target.value === "" ? "" : Math.max(0, Math.min(9999, parseInt(e.target.value, 10) || 0)) }))} aria-label={`Stock in size ${s}`} className="h-9 w-12 border-x border-ink/10 bg-transparent text-center text-sm outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
                  <button type="button" onClick={() => setSize(s, n + 1)} aria-label={`One more in ${s}`} className="h-9 w-8 text-lg leading-none hover:bg-ink/5">+</button>
                  {Object.keys(stock).length > 1 && <button type="button" onClick={() => setStock((st) => { const x = { ...st }; delete x[s]; return x; })} aria-label={`Stop selling size ${s}`} title="Stop selling this size" className="h-9 w-7 text-ink-muted hover:text-[#b3261e]">×</button>}
                </div>
              );
            })}
            {unused.length > 0 && (
              <select value="" onChange={(e) => e.target.value && setStock((st) => ({ ...st, [e.target.value]: 5 }))} aria-label="Add a size" className="h-9 border border-dashed border-ink/30 bg-transparent px-2 text-xs uppercase tracking-wider">
                <option value="">+ Add size</option>
                {unused.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            )}
          </div>
          <p className="mt-1.5 text-xs text-ink-muted">{units} {units === 1 ? "piece" : "pieces"} in stock{removed.length ? ` · will stop selling ${removed.join(", ")}` : ""}</p>
        </div>

        {/* price */}
        <div className="flex gap-2 self-start">
          <label className="block">
            <span className="text-[11px] uppercase tracking-[0.12em] text-ink-muted">Price ₹</span>
            <input type="number" inputMode="numeric" min="1" value={price} onChange={(e) => setPrice(e.target.value)} className="input mt-0.5 h-10 w-24 px-2" />
          </label>
          <label className="block">
            <span className="text-[11px] uppercase tracking-[0.12em] text-ink-muted">MRP ₹</span>
            <input type="number" inputMode="numeric" min="1" value={mrp} onChange={(e) => setMrp(e.target.value)} className="input mt-0.5 h-10 w-24 px-2" />
          </label>
        </div>
      </div>

      {/* actions */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-ink/10 px-4 py-3 text-xs uppercase tracking-[0.12em]">
        {dirty ? (
          <>
            <button type="button" disabled={busy} onClick={save} className="bg-ink px-5 py-2.5 font-medium text-ivory disabled:opacity-50">{busy ? "Saving…" : "Save changes"}</button>
            <button type="button" disabled={busy} onClick={reset} className="underline underline-offset-4">Undo</button>
          </>
        ) : (
          <span className="text-ink-muted normal-case tracking-normal">{formatPrice(p.price)}{p.mrp > p.price ? ` (MRP ${formatPrice(p.mrp)})` : ""}</span>
        )}
        <span className="ml-auto" />
        <button type="button" onClick={() => setDetails(details ? null : { name: p.name, category: p.category, color: p.color || "", fabric: p.fabric || "", description: p.description || "", care: p.care || "", most_wanted: p.most_wanted, in_drop: p.inCurrentDrop })} className="underline underline-offset-4">{details ? "Close details" : "Edit details"}</button>
        <button type="button" disabled={busy} onClick={() => send({ is_active: !p.is_active }, p.is_active ? "Hidden from the shop" : "Now showing on the shop")} className="underline underline-offset-4">{p.is_active ? "Hide from shop" : "Show on shop"}</button>
        {confirmDelete ? (
          <span className="flex items-center gap-3 normal-case tracking-normal">
            Delete permanently?
            <button type="button" disabled={busy} onClick={async () => { setBusy(true); try { await api(`/api/admin/products/${p.id}`, { method: "DELETE" }); notify("Product deleted"); await reload(); } catch (e) { notify(e.message, "error"); setBusy(false); } }} className="bg-[#b3261e] px-3 py-1.5 text-xs font-medium uppercase tracking-wider text-white">Yes, delete</button>
            <button type="button" onClick={() => setConfirmDelete(false)} className="underline">Keep</button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirmDelete(true)} className="text-[#b3261e] underline underline-offset-4">Delete</button>
        )}
      </div>

      {/* edit details */}
      {details && (
        <form
          className="grid gap-4 border-t border-ink/10 bg-beige/60 p-4 sm:grid-cols-2"
          onSubmit={async (e) => { e.preventDefault(); const { in_drop, ...rest } = details; if (await send(currentDrop ? details : rest, "Details saved — the shop is updated.")) setDetails(null); }}
        >
          <label className="block sm:col-span-2"><span className="label">Product name</span><input required maxLength={120} value={details.name} onChange={(e) => setDetails({ ...details, name: e.target.value })} className="input" /></label>
          <label className="block"><span className="label">Category</span>
            <select value={details.category} onChange={(e) => setDetails({ ...details, category: e.target.value })} className="input">
              {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select>
          </label>
          <label className="block"><span className="label">Colour</span><input maxLength={60} value={details.color} onChange={(e) => setDetails({ ...details, color: e.target.value })} className="input" /></label>
          <label className="block"><span className="label">Fabric</span><input maxLength={80} value={details.fabric} onChange={(e) => setDetails({ ...details, fabric: e.target.value })} className="input" /></label>
          <label className="block"><span className="label">Care instructions</span><input maxLength={600} value={details.care} onChange={(e) => setDetails({ ...details, care: e.target.value })} className="input" /></label>
          <label className="block sm:col-span-2"><span className="label">Description</span><textarea rows={4} maxLength={2000} value={details.description} onChange={(e) => setDetails({ ...details, description: e.target.value })} className="input py-3" /></label>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm sm:col-span-2">
            <label className="flex min-h-[36px] items-center gap-2"><input type="checkbox" checked={details.most_wanted} onChange={(e) => setDetails({ ...details, most_wanted: e.target.checked })} className="accent-[#1f1a17]" /> Show in "Most Wanted"</label>
            {currentDrop && <label className="flex min-h-[36px] items-center gap-2"><input type="checkbox" checked={details.in_drop} onChange={(e) => setDetails({ ...details, in_drop: e.target.checked })} className="accent-[#1f1a17]" /> Part of the {currentDrop.name} drop</label>}
          </div>
          <div className="flex items-center gap-4 sm:col-span-2">
            <button type="submit" disabled={busy} className="btn-dark disabled:opacity-50">{busy ? "Saving…" : "Save details"}</button>
            <button type="button" onClick={() => setDetails(null)} className="text-xs uppercase tracking-[0.12em] underline underline-offset-4">Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}
