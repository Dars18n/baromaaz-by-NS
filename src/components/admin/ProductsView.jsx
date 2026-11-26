"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { formatPrice } from "@/lib/format";
import { api } from "./api";
import { prepareImage } from "./imageTools";
import ProductForm from "./ProductForm";
import { Card, CardHead, ConfirmModal, Loading, Modal, PAGE, Pill, ShowMore, EmptyRow, btn, field, fieldSm, matches, td, th } from "./ui";
import { Icon } from "./AdminIcons";

const SIZES = ["XS", "S", "M", "L", "XL", "XXL", "Free Size"];
const LOW = 2;
export const BADGE_OPTIONS = [["", "No Tag"], ["new", "New"], ["bestseller", "Bestseller"], ["trending", "Trending"], ["sale", "Sale"], ["limited", "Limited"]];

const total = (p) => p.variants.reduce((s, v) => s + v.stock, 0);
const isOut = (p) => total(p) === 0;
const isLow = (p) => !isOut(p) && p.variants.some((v) => v.stock > 0 && v.stock <= LOW);
const stockState = (p) => (isOut(p) ? "out" : isLow(p) ? "low" : "in");
const discountText = (p) => (p.mrp > p.price ? `${Math.round(((p.mrp - p.price) / p.mrp) * 100)}% off` : "-");

// ───────── Manage dialog: stock & price · details · photos ─────────
function ManageModal({ product: p, categories, currentDrop, onClose, reload, notify }) {
  const [tab, setTab] = useState("stock");
  const saved = useMemo(() => Object.fromEntries(p.variants.map((v) => [v.size, v.stock])), [p.variants]);
  const [stock, setStock] = useState(saved);
  const [price, setPrice] = useState(String(p.price));
  const [mrp, setMrp] = useState(String(p.mrp));
  const [details, setDetails] = useState({ name: p.name, category: p.category, color: p.color || "", fabric: p.fabric || "", description: p.description || "", care: p.care || "", most_wanted: p.most_wanted, in_drop: p.inCurrentDrop, is_active: p.is_active });
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState("");
  const [removing, setRemoving] = useState(null);

  // fresh numbers from the server → start again from them
  const key = JSON.stringify([p.variants, p.price, p.mrp]);
  useEffect(() => { setStock(Object.fromEntries(p.variants.map((v) => [v.size, v.stock]))); setPrice(String(p.price)); setMrp(String(p.mrp)); }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const added = Object.keys(stock).filter((s) => !(s in saved));
  const removed = Object.keys(saved).filter((s) => !(s in stock));
  const changed = Object.keys(saved).filter((s) => s in stock && Number(stock[s]) !== saved[s]);
  const priceChanged = Number(price) !== p.price || Number(mrp) !== p.mrp;
  const dirty = added.length || removed.length || changed.length || priceChanged;
  const unused = SIZES.filter((s) => !(s in stock));
  const setSize = (s, n) => setStock((st) => ({ ...st, [s]: Math.max(0, Math.min(9999, n)) }));

  const send = async (body, ok) => {
    setBusy(true);
    try {
      const r = await api(`/api/admin/products/${p.id}`, { method: "PATCH", body });
      notify(r.warning || ok, r.warning ? "error" : undefined);
      await reload();
      return true;
    } catch (e) { notify(e.message, "error"); return false; } finally { setBusy(false); }
  };
  const saveStock = () => {
    const body = {
      stock: changed.map((s) => ({ size: s, from: saved[s], to: Number(stock[s]) || 0 })),
      addSizes: added.map((s) => ({ size: s, stock: Number(stock[s]) || 0 })),
      removeSizes: removed,
    };
    if (priceChanged) Object.assign(body, { price: Number(price), mrp: mrp === "" ? "" : Number(mrp) });
    send(body, "Saved — the shop is updated.");
  };
  const saveDetails = async (e) => {
    e.preventDefault();
    const { in_drop, ...rest } = details;
    await send(currentDrop ? details : rest, "Details saved — the shop is updated.");
  };

  const addPhotos = async (e) => {
    const files = [...e.target.files];
    e.target.value = "";
    if (!files.length) return;
    const room = 8 - p.images.length;
    if (room <= 0) return notify("A product can have up to 8 photos.", "error");
    setPhotoBusy("Preparing photos…");
    try {
      const fd = new FormData();
      for (const [i, file] of files.slice(0, room).entries()) {
        const img = await prepareImage(file);
        fd.append("images", img.blob, `${i + 1}.${img.ext}`);
        URL.revokeObjectURL(img.preview);
      }
      setPhotoBusy("Uploading…");
      const res = await fetch(`/api/admin/products/${p.id}/images`, { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) { window.location.href = "/admin/login"; return; }
      if (!res.ok) throw new Error(data.error || "Could not upload.");
      notify(files.length > room ? `Added ${room} photos (the limit is 8).` : "Photos added");
      await reload();
    } catch (err) { notify(err.message, "error"); }
    setPhotoBusy("");
  };
  const makeMain = async (url) => {
    setPhotoBusy("Saving…");
    try { await api(`/api/admin/products/${p.id}/images`, { method: "PATCH", body: { urls: [url, ...p.images.filter((u) => u !== url)] } }); notify("Main photo changed"); await reload(); }
    catch (err) { notify(err.message, "error"); }
    setPhotoBusy("");
  };
  const removePhoto = async () => {
    setPhotoBusy("Removing…");
    try { await api(`/api/admin/products/${p.id}/images`, { method: "DELETE", body: { url: removing } }); notify("Photo removed"); setRemoving(null); await reload(); }
    catch (err) { notify(err.message, "error"); setRemoving(null); }
    setPhotoBusy("");
  };

  const tabs = [["stock", "Stock & price"], ["details", "Details"], ["images", `Photos (${p.images.length})`]];
  return (
    <Modal wide title={p.name} onClose={onClose}>
      <div className="mb-5 flex gap-1 border-b border-bz-line">
        {tabs.map(([id, label]) => (
          <button key={id} type="button" onClick={() => setTab(id)} aria-pressed={tab === id} className={`-mb-px border-b-2 px-4 py-2.5 text-[14.5px] font-medium ${tab === id ? "border-bz-brown text-bz-brown" : "border-transparent text-ink-muted hover:text-ink"}`}>{label}</button>
        ))}
        <a href={`/product/${p.slug}`} target="_blank" rel="noopener noreferrer" className="ml-auto self-center text-[13.5px] text-bz-brown underline underline-offset-4">View on shop ↗</a>
      </div>

      {tab === "stock" && (
        <div>
          <div className="flex flex-wrap gap-2.5">
            {Object.keys(stock).sort((a, b) => SIZES.indexOf(a) - SIZES.indexOf(b)).map((s) => {
              const n = Number(stock[s]) || 0;
              const tone = n === 0 ? "border-[#f4c5c5] bg-[#fff1f1]" : n <= LOW ? "border-[#f0d9a6] bg-[#fff8e6]" : "border-[#e4ddd5] bg-white";
              return (
                <div key={s} className={`flex items-center rounded-lg border ${tone}`}>
                  <span className="w-12 px-1 text-center text-[12px] font-semibold uppercase">{s === "Free Size" ? "Free" : s}</span>
                  <button type="button" onClick={() => setSize(s, n - 1)} aria-label={`One less in ${s}`} className="h-10 w-8 text-lg hover:bg-black/5">−</button>
                  <input type="number" inputMode="numeric" min="0" max="9999" value={stock[s]} onChange={(e) => setStock((st) => ({ ...st, [s]: e.target.value === "" ? "" : Math.max(0, Math.min(9999, parseInt(e.target.value, 10) || 0)) }))} aria-label={`Stock in size ${s}`} className="h-10 w-14 border-x border-black/10 bg-transparent text-center text-[14px] outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
                  <button type="button" onClick={() => setSize(s, n + 1)} aria-label={`One more in ${s}`} className="h-10 w-8 text-lg hover:bg-black/5">+</button>
                  {Object.keys(stock).length > 1 && <button type="button" onClick={() => setStock((st) => { const x = { ...st }; delete x[s]; return x; })} aria-label={`Stop selling size ${s}`} title="Stop selling this size" className="h-10 w-8 text-ink-muted hover:text-[#c0262d]">×</button>}
                </div>
              );
            })}
            {unused.length > 0 && (
              <select value="" onChange={(e) => e.target.value && setStock((st) => ({ ...st, [e.target.value]: 5 }))} aria-label="Add a size" className="h-10 rounded-lg border border-dashed border-[#cfc6bc] bg-transparent px-3 text-[13px]">
                <option value="">+ Add size</option>{unused.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            )}
          </div>
          {removed.length > 0 && <p className="mt-2 text-[13px] text-ink-muted">Will stop selling {removed.join(", ")}.</p>}
          <div className="mt-6 flex flex-wrap gap-4">
            <label className="block"><span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft">Price ₹</span><input type="number" inputMode="numeric" min="1" value={price} onChange={(e) => setPrice(e.target.value)} className={`${field} mt-1.5 w-32`} /></label>
            <label className="block"><span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft">MRP ₹</span><input type="number" inputMode="numeric" min="1" value={mrp} onChange={(e) => setMrp(e.target.value)} className={`${field} mt-1.5 w-32`} /></label>
          </div>
          <div className="mt-6 flex items-center gap-3">
            <button type="button" disabled={!dirty || busy} onClick={saveStock} className={btn.brown}>{busy ? "Saving…" : "Save changes"}</button>
            {dirty ? <button type="button" disabled={busy} onClick={() => { setStock(saved); setPrice(String(p.price)); setMrp(String(p.mrp)); }} className="text-[13.5px] underline underline-offset-4">Undo</button> : null}
          </div>
        </div>
      )}

      {tab === "details" && (
        <form onSubmit={saveDetails} className="grid gap-4 sm:grid-cols-2">
          <label className="block sm:col-span-2"><span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft">Product name</span><input required maxLength={120} value={details.name} onChange={(e) => setDetails({ ...details, name: e.target.value })} className={`${field} mt-1.5`} /></label>
          <label className="block"><span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft">Category</span>
            <select value={details.category} onChange={(e) => setDetails({ ...details, category: e.target.value })} className={`${field} mt-1.5`}>{categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select></label>
          <label className="block"><span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft">Colour</span><input maxLength={60} value={details.color} onChange={(e) => setDetails({ ...details, color: e.target.value })} className={`${field} mt-1.5`} /></label>
          <label className="block"><span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft">Fabric</span><input maxLength={80} value={details.fabric} onChange={(e) => setDetails({ ...details, fabric: e.target.value })} className={`${field} mt-1.5`} /></label>
          <label className="block"><span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft">Care instructions</span><input maxLength={600} value={details.care} onChange={(e) => setDetails({ ...details, care: e.target.value })} className={`${field} mt-1.5`} /></label>
          <label className="block sm:col-span-2"><span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft">Description</span><textarea rows={4} maxLength={2000} value={details.description} onChange={(e) => setDetails({ ...details, description: e.target.value })} className={`${field} mt-1.5 h-auto py-3`} /></label>
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-[14.5px] sm:col-span-2">
            <label className="flex min-h-[36px] items-center gap-2"><input type="checkbox" checked={details.is_active} onChange={(e) => setDetails({ ...details, is_active: e.target.checked })} className="accent-[#b5774b]" /> Show on the shop</label>
            <label className="flex min-h-[36px] items-center gap-2"><input type="checkbox" checked={details.most_wanted} onChange={(e) => setDetails({ ...details, most_wanted: e.target.checked })} className="accent-[#b5774b]" /> Most Wanted</label>
            {currentDrop && <label className="flex min-h-[36px] items-center gap-2"><input type="checkbox" checked={details.in_drop} onChange={(e) => setDetails({ ...details, in_drop: e.target.checked })} className="accent-[#b5774b]" /> Part of the {currentDrop.name} drop</label>}
          </div>
          <div className="sm:col-span-2"><button type="submit" disabled={busy} className={btn.brown}>{busy ? "Saving…" : "Save details"}</button></div>
        </form>
      )}

      {tab === "images" && (
        <div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
            {p.images.map((url, i) => (
              <div key={url} className="rounded-xl border border-bz-line p-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={url} alt={`${p.name} photo ${i + 1}`} loading="lazy" className="aspect-[4/5] w-full rounded-lg bg-bz-mist object-cover" />
                <div className="mt-2 flex items-center justify-between text-[12.5px]">
                  {i === 0 ? <span className="font-semibold text-bz-brown">Main</span> : <button type="button" disabled={Boolean(photoBusy)} onClick={() => makeMain(url)} className="underline underline-offset-2">Make main</button>}
                  <button type="button" disabled={Boolean(photoBusy) || p.images.length <= 1} onClick={() => setRemoving(url)} className="text-[#c0262d] underline underline-offset-2 disabled:opacity-40">Remove</button>
                </div>
              </div>
            ))}
            {p.images.length < 8 && (
              <label className="flex aspect-[4/5] cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-[#cfc6bc] bg-bz-mist px-2 text-center text-[13px] text-ink-soft hover:border-bz-brown">
                <Icon name="plus" size={22} /> {photoBusy || "Add photos"}
                <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={Boolean(photoBusy)} onChange={addPhotos} className="sr-only" />
              </label>
            )}
          </div>
          <p className="mt-4 text-[13px] text-ink-muted">Up to 8 photos. They are resized automatically. The first photo is the one shown on shop cards.</p>
        </div>
      )}
      {removing && <ConfirmModal title="Remove this photo?" message="The photo is deleted from the shop for good." confirmLabel="Remove photo" busy={Boolean(photoBusy)} onConfirm={removePhoto} onClose={() => setRemoving(null)} />}
    </Modal>
  );
}

// ───────── Products page ─────────
export default function ProductsView({ notify }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [f, setF] = useState({ q: "", cat: "", stock: "all", tag: "all" });
  const [shown, setShown] = useState(PAGE);
  const [adding, setAdding] = useState(false);
  const [managing, setManaging] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [busy, setBusy] = useState("");
  const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); setShown(PAGE); };

  const load = useCallback(async () => {
    try { setData(await api("/api/admin/products")); setError(""); } catch (e) { if (e.message !== "Signed out") setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const products = data?.products || [];
  const list = useMemo(() => products.filter((p) => {
    if (f.cat && p.category !== f.cat) return false;
    if (f.stock === "hidden" ? p.is_active : f.stock !== "all" && (!p.is_active || stockState(p) !== f.stock)) return false;
    if (f.tag !== "all" && (p.badge || "none") !== f.tag) return false;
    return matches(f.q, p.name, p.id, p.slug, p.category);
  }), [products, f]);
  const catName = (slug) => data?.categories.find((c) => c.slug === slug)?.name || slug;

  const tag = async (p, badge) => {
    setBusy(p.id);
    try { await api(`/api/admin/products/${p.id}`, { method: "PATCH", body: { badge } }); notify("Tag updated"); await load(); }
    catch (e) { notify(e.message, "error"); }
    setBusy("");
  };
  const remove = async () => {
    setBusy(deleting.id);
    try { await api(`/api/admin/products/${deleting.id}`, { method: "DELETE" }); notify("Product deleted"); setDeleting(null); await load(); }
    catch (e) { notify(e.message, "error"); setDeleting(null); }
    setBusy("");
  };

  if (error && !data) return <p role="alert" className="text-[15px] text-[#c0262d]">{error}</p>;
  const managed = products.find((p) => p.id === managing);

  return (
    <Card>
      <CardHead title="Product Inventory" count={products.length}>
        <button type="button" onClick={() => setAdding(true)} className={btn.brown}>+ Add Product</button>
      </CardHead>

      <div className="mx-6 mt-6 flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1 sm:max-w-[300px]">
          <Icon name="search" size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#d6336c]" />
          <input value={f.q} onChange={set("q")} placeholder="Search product name or ID…" aria-label="Search products" className={`${fieldSm} w-full pl-10`} />
        </div>
        <select value={f.cat} onChange={set("cat")} aria-label="Filter by category" className={fieldSm}><option value="">All Categories</option>{(data?.categories || []).map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</select>
        <select value={f.stock} onChange={set("stock")} aria-label="Filter by stock" className={fieldSm}><option value="all">All Stock Status</option><option value="in">In Stock</option><option value="low">Low Stock</option><option value="out">Out of Stock</option><option value="hidden">Hidden from shop</option></select>
        <select value={f.tag} onChange={set("tag")} aria-label="Filter by tag" className={fieldSm}><option value="all">All Tags &amp; Badges</option><option value="none">No Tag</option>{BADGE_OPTIONS.slice(1).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </div>

      <div className="mt-6 overflow-x-auto border-t border-bz-line">
        {!data ? <Loading>Loading inventory…</Loading> : (
          <table className="w-full min-w-[980px] border-collapse">
            <thead className="bg-bz-mist"><tr>
              <th className={th}>Product</th><th className={th}>Category</th><th className={th}>Price</th><th className={th}>Discount</th><th className={th}>Stock</th><th className={th}>Status</th><th className={th}>Badge / New</th><th className={th}>Actions</th>
            </tr></thead>
            <tbody>
              {list.slice(0, shown).map((p) => {
                const st = stockState(p);
                return (
                  <tr key={p.id} className="border-t border-bz-line">
                    <td className={td}>
                      <div className="flex items-center gap-4">
                        <div className="h-[58px] w-[44px] shrink-0 overflow-hidden rounded-md bg-bz-mist">{p.image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={p.image} alt="" loading="lazy" className="h-full w-full object-cover" />}</div>
                        <div className="min-w-0 max-w-[220px]"><p className="font-semibold leading-snug">{p.name}</p><p className="mt-0.5 break-all text-[12px] leading-snug text-ink-muted">{p.id}</p></div>
                      </div>
                    </td>
                    <td className={td}>{catName(p.category)}</td>
                    <td className={`${td} font-bold`}>{formatPrice(p.price)}</td>
                    <td className={`${td} text-ink-soft`}>{discountText(p)}</td>
                    <td className={td}>{total(p)}</td>
                    <td className={td}>
                      <div className="flex flex-col items-start gap-1">
                        <Pill tone={st === "in" ? "green" : st === "low" ? "amber" : "red"} className="!whitespace-normal !rounded-xl text-center">{st === "in" ? "In Stock" : st === "low" ? "Low Stock" : "Out of Stock"}</Pill>
                        {!p.is_active && <Pill tone="gray">Hidden</Pill>}
                      </div>
                    </td>
                    <td className={td}>
                      <select value={p.badge || ""} disabled={busy === p.id} onChange={(e) => tag(p, e.target.value)} aria-label={`Tag for ${p.name}`} className="h-10 w-[140px] rounded-lg border border-[#d9d1c8] bg-white px-3 text-[14px] focus:border-bz-brown focus:outline-none">
                        {BADGE_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </td>
                    <td className={td}>
                      <div className="flex items-center gap-2.5">
                        <button type="button" onClick={() => setManaging(p.id)} className="rounded-lg border border-[#d9d1c8] bg-white px-3.5 py-2 text-center text-[13.5px] font-medium leading-tight transition hover:border-bz-brown hover:text-bz-brown">Manage<br />({p.images.length})</button>
                        <button type="button" onClick={() => setDeleting(p)} className="rounded-lg border border-[#f4c5c5] bg-[#fff1f1] px-3.5 py-2 text-[13.5px] font-medium text-[#c0262d] transition hover:bg-[#fde3e3]">Delete</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {!list.length && <EmptyRow colSpan={8}>No products match.</EmptyRow>}
            </tbody>
          </table>
        )}
        <ShowMore shown={shown} total={list.length} onMore={() => setShown((n) => n + PAGE)} />
      </div>

      {adding && data && (
        <Modal wide title="Add a product" onClose={() => setAdding(false)}>
          <ProductForm categories={data.categories} currentDrop={data.currentDrop} onCancel={() => setAdding(false)} onDone={async () => { setAdding(false); notify("Product added — it is live on the shop."); await load(); }} />
        </Modal>
      )}
      {managed && <ManageModal product={managed} categories={data.categories} currentDrop={data.currentDrop} onClose={() => setManaging(null)} reload={load} notify={notify} />}
      {deleting && <ConfirmModal title={`Delete ${deleting.name}?`} message="This removes the product, its stock and its photos for good. Past orders keep the item name and price." busy={busy === deleting.id} onConfirm={remove} onClose={() => setDeleting(null)} />}
    </Card>
  );
}
