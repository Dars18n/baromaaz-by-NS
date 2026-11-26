import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/admin-auth";
import { markPaid } from "@/lib/orders";
import { rzp } from "@/lib/razorpay";
import { supabaseAdmin } from "@/lib/supabase";

export const maxDuration = 60;

// { action: "sync" }                        → find customers who paid on Razorpay but whose order stayed "pending"
// { action: "recover", paymentId: "pay_…" } → recover one payment by its Razorpay payment ID
export async function POST(req) {
  const denied = await guardAdmin(req, { mutating: true });
  if (denied) return denied;
  let b;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
  const fail = (error, status = 400) => NextResponse.json({ error }, { status });
  const db = supabaseAdmin();

  try {
    if (b.action === "sync") {
      const since = Date.now() - 14 * 86400000;
      const { data: pending, error } = await db
        .from("orders").select("razorpay_order_id")
        .eq("status", "pending").eq("payment_method", "online").not("razorpay_order_id", "is", null)
        .gte("created_at", new Date(since).toISOString()).limit(500);
      if (error) return fail(error.message, 500);
      const waiting = new Set(pending.map((o) => o.razorpay_order_id));
      if (!waiting.size) return NextResponse.json({ ok: true, recovered: 0, message: "No unpaid online orders from the last 14 days — everything is in sync." });

      let recovered = 0;
      for (let skip = 0; skip < 1000 && waiting.size; skip += 100) {
        const page = await rzp(`/payments?from=${Math.floor(since / 1000)}&count=100&skip=${skip}`);
        const items = page.items || [];
        for (const p of items) {
          if (p.status === "captured" && waiting.has(p.order_id)) {
            const r = await markPaid(p.order_id, p.id, "sync");
            if (r === "paid") recovered += 1;
            waiting.delete(p.order_id);
          }
        }
        if (items.length < 100) break;
      }
      return NextResponse.json({ ok: true, recovered, message: recovered ? `Recovered ${recovered} paid ${recovered === 1 ? "order" : "orders"} — now marked paid.` : "Checked Razorpay — no paid-but-pending orders found." });
    }

    if (b.action === "recover") {
      const id = String(b.paymentId || "").trim();
      if (!/^pay_[A-Za-z0-9]{8,32}$/.test(id)) return fail("That doesn't look like a Razorpay payment ID (it starts with pay_).");
      let p = await rzp(`/payments/${id}`);
      if (p.status === "authorized") p = await rzp(`/payments/${id}/capture`, { method: "POST", body: { amount: p.amount, currency: p.currency } });
      if (p.status !== "captured") return fail(`This payment is "${p.status}", not captured — no money was received, so the order was not changed.`, 409);
      if (!p.order_id) return fail("This payment isn't linked to a Razorpay order.", 409);
      const r = await markPaid(p.order_id, p.id, "recovery");
      if (r === "not_found") return fail("This payment doesn't belong to an order on this website (it may be from another site on the same Razorpay account).", 404);
      if (r === "paid") return NextResponse.json({ ok: true, message: `Recovered — the order is now marked paid (₹${(p.amount / 100).toLocaleString("en-IN")}).` });
      return NextResponse.json({ ok: true, message: `Nothing to change — that order is already "${r.replace("already_", "")}".` });
    }
  } catch (e) {
    console.error("[admin razorpay]", e.message);
    return fail(e.message, 502);
  }
  return fail("Unknown action");
}
