import { NextResponse } from "next/server";
import { getProducts } from "@/lib/catalog";
import { clientIp, hit } from "@/lib/ratelimit";
import { isSupabaseConfigured, supabaseAdmin } from "@/lib/supabase";

const PHONE = /^[6-9][0-9]{9}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const clean = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

// Remembers a shopper's bag (one row per browser) so the shop can follow up if they don't check out.
// Prices come from the catalogue, never from the browser. Always replies 200 — tracking must never disturb shopping.
export async function POST(req) {
  const ok = () => NextResponse.json({ ok: true });
  if (!isSupabaseConfigured) return ok();
  if (!hit(`track:${clientIp(req)}`, { max: 120, windowMs: 10 * 60 * 1000 }).ok) return ok();
  let b;
  try { b = await req.json(); } catch { return ok(); }
  const sid = String(b.sessionId || "").replace(/[^\w-]/g, "").slice(0, 64);
  if (sid.length < 8) return ok();

  try {
    const db = supabaseAdmin();
    const { data: existing } = await db.from("abandoned_carts").select("id,status,customer_name,email,phone").eq("session_id", sid).maybeSingle();

    const products = await getProducts();
    const items = (Array.isArray(b.items) ? b.items : []).slice(0, 30).flatMap((i) => {
      const p = products.find((x) => x.slug === i?.slug);
      const qty = Number(i?.qty);
      if (!p || !p.sizes.includes(i.size) || !Number.isInteger(qty) || qty < 1 || qty > 10) return [];
      return [{ slug: p.slug, name: p.name, size: i.size, qty, price: p.price, image: p.images[0] }];
    });

    // emptied bag: forget a cart nobody has been in touch about
    if (!items.length) {
      if (existing && existing.status === "active") await db.from("abandoned_carts").delete().eq("id", existing.id);
      return ok();
    }

    const c = b.customer || {};
    const phone = clean(c.phone, 10).replace(/\D/g, "");
    const email = clean(c.email, 120).toLowerCase();
    const row = {
      items,
      cart_total: items.reduce((s, i) => s + i.price * i.qty, 0),
      last_active_at: new Date().toISOString(),
      customer_name: clean(c.name, 80) || existing?.customer_name || null,
      phone: PHONE.test(phone) ? phone : existing?.phone || null,
      email: EMAIL.test(email) ? email : existing?.email || null,
    };
    if (existing) {
      // a bag filled again after a finished order is a new abandoned cart
      await db.from("abandoned_carts").update({ ...row, ...(existing.status === "converted" ? { status: "active" } : {}) }).eq("id", existing.id);
    } else {
      await db.from("abandoned_carts").insert({ session_id: sid, ...row });
    }
  } catch (e) {
    console.error("[cart track]", e.message);
  }
  return ok();
}
