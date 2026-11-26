"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { formatPrice } from "@/lib/format";
import { api } from "./api";
import ProductForm from "./ProductForm";
import { InventoryRow } from "./ProductsPanel";
import { Card, Empty, Icon, PageHead, Pill, PrimaryBtn, field } from "./ui";

const LOW = 2;
const BADGES = [["", "No Tag"], ["new", "New"], ["bestseller", "Bestseller"], ["trending", "Trending"], ["sale", "Sale"], ["limited", "Limited"]];
const total = (p) => p.variants.reduce((s, v) => s + v.stock, 0);
const stockState = (p) => (!p.is_active ? "hidden" : total(p) === 0 ? "out" : p.variants.some((v) => v.stock > 0 && v.stock <= LOW) ? "low" : "in");

export default function ProductsTable({ notify }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState(null); // product id being managed
  const [f, setF] = useState({ q: "", cat: "", stock: "", tag: "" });

  const load = useCallback(async () => { try { setData(await api("/api/admin/products")); setErr(""); } catch (e) { setErr(e.message); } }, []);
  useEffect(() => { load(); }, [load]);

  const list = useMemo(() => (data?.products || []).filter((p) => {
    if (f.cat && p.category !== f.cat) return false;
    if (f.stock && stockState(p) !== f.stock) return false;
    if (f.tag === "none" && (p.badge || p.most_wanted)) return false;
    if (f.tag === "mostwanted" && !p.most_wanted) return false;
    if (f.tag && !["none", "mostwanted"].includes(f.tag) && p.badge !== f.tag) return false;
    return !f.q || `${p.name} ${p.id} ${p.slug}`.toLowerCase().includes(f.q.toLowerCase());
  }), [data, f]);

  const setBadge = async (p, badge) => {
    try { await api(`/api/admin/products/${p.id}`, { method: "PATCH", body: { badge } }); notify("Badge updated"); await load(); } catch (e) { notify(e.message, "error"); }
  };
  const remove = async (p) => {
    if (!window.confirm(`Delete "${p.name}" permanently? Its photos are removed too. Past orders keep the item name and price.`)) return;
    try { await api(`/api/admin/products/${p.id}`, { method: "DELETE" }); notify("Product deleted"); await load(); } catch (e) { notify(e.message, "error"); }
  };
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const th = "px-4 py-4 text-left text-[13px] font-semibold uppercase tracking-wide text-[#4a423c]";
  const catName = (slug) => data?.categories.find((c) => c.slug === slug)?.name || slug;

  if (err) return <p role="alert" className="text-[#b3261e]">{err}</p>;
  if (!data) return <p className="text-[#7a7168]">Loading products…</p>;

  return (
    <>
      <PageHead title="Products" sub="Upload products and manage their images from one place." />
      {adding ? (
        <ProductForm categories={data.categories} currentDrop={data.currentDrop} onCancel={() => setAdding(false)} onDone={async () => { setAdding(false); notify("Product added — it is live on the shop."); await load(); }} />
      ) : (
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between p-6">
            <h2 className="font-serif text-[22px]">Product Inventory ({data.products.length})</h2>
            <PrimaryBtn onClick={() => setAdding(true)}>+ Add Product</PrimaryBtn>
          </div>
          <div className="flex flex-wrap items-center gap-3 border-t border-black/[0.06] px-6 py-4">
            <div className="relative"><Icon name="search" size={16} className="absolute left-3 top-3.5 text-[#7a7168]" /><input value={f.q} onChange={set("q")} placeholder="Search product name or ID…" aria-label="Search products" className={`${field} w-[260px] pl-9`} /></div>
            <select value={f.cat} onChange={set("cat")} aria-label="Category" className={field}><option value="">All Categories</option>{data.categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select>
            <select value={f.stock} onChange={set("stock")} aria-label="Stock status" className={field}><option value="">All Stock Status</option><option value="in">In Stock</option><option value="low">Low Stock</option><option value="out">Sold Out</option><option value="hidden">Hidden</option></select>
            <select value={f.tag} onChange={set("tag")} aria-label="Tags and badges" className={field}><option value="">All Tags &amp; Badges</option><option value="none">No Tag</option>{BADGES.slice(1).map(([v, l]) => <option key={v} value={v}>{l}</option>)}<option value="mostwanted">Most Wanted</option></select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] text-[15px]">
              <thead className="bg-[#fafafa]"><tr><th className={th}>Product</th><th className={th}>Category</th><th className={th}>Price</th><th className={th}>Discount</th><th className={th}>Stock</th><th className={th}>Status</th><th className={th}>Badge / New</th><th className={th}>Actions</th></tr></thead>
              <tbody>
                {list.map((p) => {
                  const st = stockState(p);
                  const disc = p.mrp > p.price ? `${Math.round(((p.mrp - p.price) / p.mrp) * 100)}% off` : "-";
                  return (
                    <Fragment key={p.id}>
                      <tr className="border-t border-black/[0.06]">
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-3">
                            <div className="h-[58px] w-11 shrink-0 overflow-hidden rounded-md bg-[#efe6d8]">{p.image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.image} alt="" loading="lazy" className="h-full w-full object-cover" />}</div>
                            <div className="max-w-[210px]"><p className="font-semibold leading-snug">{p.name}</p><p className="break-all text-[12px] text-[#7a7168]">{p.id}</p></div>
                          </div>
                        </td>
                        <td className="px-4 py-4">{catName(p.category)}</td>
                        <td className="px-4 py-4 font-semibold">{formatPrice(p.price)}</td>
                        <td className="px-4 py-4 text-[#5d5650]">{disc}</td>
                        <td className="px-4 py-4">{total(p)}</td>
                        <td className="px-4 py-4"><Pill tone={{ in: "green", low: "amber", out: "red", hidden: "gray" }[st]}>{{ in: "In Stock", low: "Low Stock", out: "Sold Out", hidden: "Hidden" }[st]}</Pill></td>
                        <td className="px-4 py-4">
                          <select value={p.badge || ""} onChange={(e) => setBadge(p, e.target.value)} aria-label={`Badge for ${p.name}`} className="h-10 rounded-lg border border-black/10 bg-white px-2 text-[14px] font-medium">{BADGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
                        </td>
                        <td className="px-4 py-4">
                          <div className="flex items-center gap-2">
                            <button onClick={() => setOpen(open === p.id ? null : p.id)} aria-expanded={open === p.id} className="rounded-lg border border-black/10 px-3 py-2 text-center text-[14px] leading-tight hover:bg-black/[0.03]">{open === p.id ? "Close" : "Manage"}<br />({p.variants.length})</button>
                            <button onClick={() => remove(p)} className="rounded-lg bg-[#fde7e7] px-3 py-2.5 text-[14px] font-medium text-[#b3261e] hover:bg-[#fbd5d5]">Delete</button>
                          </div>
                        </td>
                      </tr>
                      {open === p.id && (
                        <tr className="bg-[#faf7f3]"><td colSpan={8} className="p-4"><InventoryRow product={p} categories={data.categories} catName={catName} currentDrop={data.currentDrop} notify={notify} reload={load} /></td></tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
            {!list.length && <Empty>No products match.</Empty>}
          </div>
        </Card>
      )}
    </>
  );
}
