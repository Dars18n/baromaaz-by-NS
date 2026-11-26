import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/admin-auth";
import { ORDER_COLS } from "@/lib/admin-orders";
import { cancelOrder } from "@/lib/cancel";
import { shiprocketConfigured } from "@/lib/shiprocket";
import { supabaseAdmin } from "@/lib/supabase";

// All orders (newest first). The dashboard filters / searches them in the browser.
export async function GET(req) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const { data, error } = await supabaseAdmin().from("orders").select(ORDER_COLS).order("created_at", { ascending: false }).limit(1000);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ orders: data, shiprocketConfigured: shiprocketConfigured() });
}

// Statuses an order can be moved between from the "Mark …" menu. "new" means "back to confirmed / paid".
const MOVABLE_FROM = ["confirmed", "paid", "packed", "shipped", "delivered"];
const MOVE_TO = ["new", "packed", "shipped", "delivered"];

export async function PATCH(req) {
  const denied = await guardAdmin(req, { mutating: true });
  if (denied) return denied;
  let b;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
  const db = supabaseAdmin();
  const fail = (error, status = 400) => NextResponse.json({ error }, { status });

  // ── mark things as read ──
  if (b.action === "seen") {
    await db.from("orders").update({ admin_seen: true }).eq("id", b.id);
    return NextResponse.json({ ok: true });
  }
  if (b.action === "seen_all") {
    await db.from("orders").update({ admin_seen: true }).eq("admin_seen", false);
    return NextResponse.json({ ok: true });
  }
  if (b.action === "cancel_seen") {
    let u = db.from("orders").update({ cancel_seen: true }).eq("cancel_seen", false);
    if (b.id) u = u.eq("id", b.id);
    await u;
    return NextResponse.json({ ok: true });
  }

  if (!b.id) return fail("Missing order");

  // ── cancel (by the shop): puts stock back, records the reason ──
  if (b.action === "cancel") {
    const reason = String(b.reason || "").replace(/\s+/g, " ").trim().slice(0, 500);
    if (reason.length < 3) return fail("Please write the reason for cancelling.");
    try {
      const r = await cancelOrder({ orderId: b.id, reason, by: "admin" });
      return r.ok ? NextResponse.json({ ok: true }) : fail(r.message, 409);
    } catch (e) {
      console.error("[admin cancel]", e.message);
      return fail("Could not cancel the order.", 500);
    }
  }

  // ── tracking link ──
  if (b.action === "tracking") {
    const t = String(b.trackingUrl || "").trim().slice(0, 300);
    if (t && !/^https?:\/\//i.test(t)) return fail("Tracking link must start with http:// or https://");
    const { error } = await db.from("orders").update({ tracking_url: t || null }).eq("id", b.id);
    return error ? fail(error.message, 500) : NextResponse.json({ ok: true });
  }

  // ── "Mark New / Processing / Shipped / Delivered" and "Mark refunded" ──
  if (b.action === "status") {
    const { data: o } = await db.from("orders").select("status,payment_method").eq("id", b.id).single();
    if (!o) return fail("Order not found", 404);
    if (b.status === "refunded") {
      if (o.status !== "cancelled") return fail("Only a cancelled order can be marked refunded.", 409);
      const { error } = await db.from("orders").update({ status: "refunded", admin_seen: true }).eq("id", b.id);
      return error ? fail(error.message, 500) : NextResponse.json({ ok: true });
    }
    if (!MOVE_TO.includes(b.status)) return fail("Unknown status");
    if (!MOVABLE_FROM.includes(o.status)) return fail(`An order that is "${o.status}" can't be moved to "${b.status}".`, 409);
    const next = b.status === "new" ? (o.payment_method === "cod" ? "confirmed" : "paid") : b.status;
    if (next === o.status) return NextResponse.json({ ok: true });
    const patch = { status: next, admin_seen: true };
    if (next === "shipped" && b.trackingUrl) {
      const t = String(b.trackingUrl).trim().slice(0, 300);
      if (!/^https?:\/\//i.test(t)) return fail("Tracking link must start with http:// or https://");
      patch.tracking_url = t;
    }
    const { error } = await db.from("orders").update(patch).eq("id", b.id);
    return error ? fail(error.message, 500) : NextResponse.json({ ok: true });
  }
  return fail("Unknown action");
}
