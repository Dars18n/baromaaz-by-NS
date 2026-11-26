import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/admin-auth";
import { BUCKET, refreshShop, sniffImage, storagePathFromUrl } from "@/lib/admin-products";
import { supabaseAdmin } from "@/lib/supabase";

export const maxDuration = 30;
const MAX_IMAGES = 8;
const MAX_IMAGE_BYTES = 900 * 1024;

// "Manage (n)" → photos of one product.
//   POST   multipart "images" (already resized by the browser) → adds photos at the end
//   PATCH  { urls: [...] }  → new order; the first one becomes the main photo
//   DELETE { url }          → removes one photo (a product always keeps at least one)
async function load(db, id) {
  const { data } = await db.from("products").select("id,slug,name,product_images(id,url,position)").eq("id", id).maybeSingle();
  if (data) data.product_images = (data.product_images || []).sort((a, b) => a.position - b.position);
  return data;
}

export async function POST(req, { params }) {
  const denied = await guardAdmin(req, { mutating: true });
  if (denied) return denied;
  const { id } = await params;
  const fail = (error, status = 400) => NextResponse.json({ error }, { status });
  const db = supabaseAdmin();
  const p = await load(db, id);
  if (!p) return fail("Product not found", 404);

  let form;
  try { form = await req.formData(); } catch { return fail("Invalid form"); }
  const files = form.getAll("images").filter((f) => typeof f !== "string" && f.size);
  if (!files.length) return fail("Please choose a photo.");
  if (p.product_images.length + files.length > MAX_IMAGES) return fail(`A product can have up to ${MAX_IMAGES} photos.`);

  const uploaded = [];
  try {
    const rows = [];
    let position = p.product_images.reduce((m, i) => Math.max(m, i.position), -1) + 1;
    for (const f of files) {
      if (f.size > MAX_IMAGE_BYTES) return fail("Each photo must be under 900 KB (the form shrinks them automatically — try again).");
      const buf = Buffer.from(await f.arrayBuffer());
      const kind = sniffImage(buf);
      if (!kind) return fail("Photos must be JPG, PNG or WebP.");
      const path = `products/${p.slug}/${Date.now().toString(36)}-${position}.${kind.ext}`;
      const { error } = await db.storage.from(BUCKET).upload(path, buf, { contentType: kind.type, upsert: false, cacheControl: "31536000" });
      if (error) throw new Error(`Photo upload failed: ${error.message}`);
      uploaded.push(path);
      rows.push({ product_id: id, url: db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl, position, alt: `${p.name} — view ${position + 1}` });
      position += 1;
    }
    const { error } = await db.from("product_images").insert(rows);
    if (error) throw new Error(error.message);
  } catch (e) {
    if (uploaded.length) await db.storage.from(BUCKET).remove(uploaded);
    return fail(e.message, 500);
  }
  refreshShop();
  return NextResponse.json({ ok: true });
}

export async function PATCH(req, { params }) {
  const denied = await guardAdmin(req, { mutating: true });
  if (denied) return denied;
  const { id } = await params;
  const db = supabaseAdmin();
  const p = await load(db, id);
  if (!p) return NextResponse.json({ error: "Product not found" }, { status: 404 });
  let b;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
  const urls = Array.isArray(b.urls) ? b.urls : [];
  const byUrl = new Map(p.product_images.map((i) => [i.url, i]));
  const order = urls.filter((u) => byUrl.has(u));
  const rest = p.product_images.map((i) => i.url).filter((u) => !order.includes(u));
  const final = [...order, ...rest];
  for (const [position, url] of final.entries()) {
    const { error } = await db.from("product_images").update({ position }).eq("id", byUrl.get(url).id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  }
  refreshShop();
  return NextResponse.json({ ok: true });
}

export async function DELETE(req, { params }) {
  const denied = await guardAdmin(req, { mutating: true });
  if (denied) return denied;
  const { id } = await params;
  const db = supabaseAdmin();
  const p = await load(db, id);
  if (!p) return NextResponse.json({ error: "Product not found" }, { status: 404 });
  let b;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
  const img = p.product_images.find((i) => i.url === b.url);
  if (!img) return NextResponse.json({ error: "Photo not found" }, { status: 404 });
  if (p.product_images.length <= 1) return NextResponse.json({ error: "A product needs at least one photo." }, { status: 409 });
  const { error } = await db.from("product_images").delete().eq("id", img.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const path = storagePathFromUrl(img.url);
  if (path) await db.storage.from(BUCKET).remove([path]).catch((e) => console.error("[admin delete photo]", e.message));
  refreshShop();
  return NextResponse.json({ ok: true });
}
