import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/admin-auth";
import { ALL_SIZES, BADGES, BUCKET, refreshShop, storagePathFromUrl } from "@/lib/admin-products";
import { supabaseAdmin } from "@/lib/supabase";

const text = (v, max) => String(v ?? "").replace(/\r/g, "").trim().slice(0, max);
const units = (v) => Math.max(0, Math.min(9999, parseInt(v, 10) || 0));

// Inventory edits for one product. Every field is optional:
//  is_active, most_wanted, in_drop (booleans) · badge (tag, "" clears it) · name, category, color, fabric, description, care · price, mrp
//  stock:       [{ size, from, to }]  — "from" is the number the admin saw; if an order changed it meanwhile, nothing is overwritten
//  addSizes:    [{ size, stock }]
//  removeSizes: [size]
export async function PATCH(req, { params }) {
  const denied = await guardAdmin(req, { mutating: true });
  if (denied) return denied;
  const { id } = await params;
  const fail = (error, status = 400) => NextResponse.json({ error }, { status });
  let b;
  try { b = await req.json(); } catch { return fail("Invalid request"); }

  const db = supabaseAdmin();
  const { data: current } = await db.from("products").select("id,slug,price,mrp,product_variants(size,stock)").eq("id", id).maybeSingle();
  if (!current) return fail("Product not found", 404);

  // ── product fields ──
  const patch = {};
  for (const k of ["is_active", "most_wanted"]) if (typeof b[k] === "boolean") patch[k] = b[k];
  if (b.badge !== undefined) {
    if (b.badge !== null && b.badge !== "" && !BADGES.includes(b.badge)) return fail("Unknown tag.");
    patch.badge = b.badge || null;
  }
  if (typeof b.in_drop === "boolean") {
    if (b.in_drop) {
      const { data: drop } = await db.from("drops").select("id").eq("is_current", true).maybeSingle();
      if (!drop) return fail("There is no current drop set up in the database yet.");
      patch.drop_id = drop.id;
    } else patch.drop_id = null;
  }
  if (b.name !== undefined) {
    const name = text(b.name, 120);
    if (name.length < 2) return fail("Please enter the product name.");
    patch.name = name;
  }
  if (b.category !== undefined) {
    const category = text(b.category, 60);
    if (!category) return fail("Please choose a category.");
    patch.category = category;
  }
  for (const [k, max] of [["color", 60], ["fabric", 80], ["description", 2000], ["care", 600]]) {
    if (b[k] !== undefined) patch[k] = text(b[k], max) || null;
  }
  if (b.price !== undefined || b.mrp !== undefined) {
    const price = b.price !== undefined ? Number(b.price) : current.price;
    const mrp = b.mrp !== undefined && b.mrp !== "" ? Number(b.mrp) : b.price !== undefined && current.mrp < price ? price : current.mrp;
    if (!Number.isInteger(price) || price < 1) return fail("Selling price must be a whole number of rupees.");
    if (!Number.isInteger(mrp) || mrp < price) return fail("MRP can't be lower than the selling price.");
    patch.price = price;
    patch.mrp = mrp;
  }

  // ── sizes & stock ──
  const have = new Set((current.product_variants || []).map((v) => v.size));
  const stock = Array.isArray(b.stock) ? b.stock.filter((r) => have.has(r?.size)) : [];
  const addSizes = Array.isArray(b.addSizes) ? b.addSizes.filter((r) => ALL_SIZES.includes(r?.size) && !have.has(r.size)) : [];
  const removeSizes = Array.isArray(b.removeSizes) ? b.removeSizes.filter((s) => have.has(s)) : [];
  if (have.size + addSizes.length - removeSizes.length < 1) return fail("A product needs at least one size.");
  if (!Object.keys(patch).length && !stock.length && !addSizes.length && !removeSizes.length) return fail("Nothing to change");

  if (patch.category) {
    const { data: cat } = await db.from("categories").select("slug").eq("slug", patch.category).maybeSingle();
    if (!cat) return fail("That category doesn't exist.");
  }
  if (Object.keys(patch).length) {
    const { error } = await db.from("products").update(patch).eq("id", id);
    if (error) return fail(error.message, 500);
  }

  const conflicts = [];
  for (const r of stock) {
    const to = units(r.to);
    // only change it if it is still what the admin saw — a new order may have just taken one
    const { data, error } = await db.from("product_variants").update({ stock: to }).eq("product_id", id).eq("size", r.size).eq("stock", units(r.from)).select("size");
    if (error) return fail(error.message, 500);
    if (!data?.length) conflicts.push(r.size);
  }
  if (addSizes.length) {
    const { error } = await db.from("product_variants").insert(addSizes.map((r) => ({ product_id: id, size: r.size, stock: units(r.stock), sku: `${current.slug}-${r.size}`.toUpperCase().replace(/\s+/g, "") })));
    if (error) return fail(error.message, 500);
  }
  if (removeSizes.length) {
    const { error } = await db.from("product_variants").delete().eq("product_id", id).in("size", removeSizes);
    if (error) return fail(error.message, 500);
  }

  refreshShop();
  if (conflicts.length) {
    return NextResponse.json({ ok: true, warning: `Size ${conflicts.join(", ")} sold while you were editing, so its stock wasn't changed. Check the new number and save again.` });
  }
  return NextResponse.json({ ok: true });
}

// Deletes the product, its stock rows and its photos. Past orders keep the item name and price.
export async function DELETE(req, { params }) {
  const denied = await guardAdmin(req, { mutating: true });
  if (denied) return denied;
  const { id } = await params;
  const db = supabaseAdmin();
  const { data: p } = await db.from("products").select("slug,product_images(url)").eq("id", id).maybeSingle();
  if (!p) return NextResponse.json({ error: "Product not found" }, { status: 404 });

  const { error } = await db.from("products").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const files = [...(p.product_images || []).map((i) => storagePathFromUrl(i.url)).filter(Boolean), `og/${p.slug}.jpg`];
  await db.storage.from(BUCKET).remove(files).catch((e) => console.error("[admin delete photos]", e.message));
  refreshShop();
  return NextResponse.json({ ok: true });
}
