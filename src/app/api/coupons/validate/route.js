import { NextResponse } from "next/server";
import { checkCoupon } from "@/lib/coupons";
import { clientIp, hit } from "@/lib/ratelimit";
import { isSupabaseConfigured } from "@/lib/supabase";

// Checkout "Apply" button. The real discount is recomputed again when the order is placed.
export async function POST(req) {
  if (!hit(`coupon:${clientIp(req)}`, { max: 30, windowMs: 10 * 60 * 1000 }).ok)
    return NextResponse.json({ ok: false, message: "Too many tries — please wait a few minutes." }, { status: 429 });
  let b;
  try { b = await req.json(); } catch { return NextResponse.json({ ok: false, message: "Invalid request" }, { status: 400 }); }
  if (!isSupabaseConfigured) return NextResponse.json({ ok: false, message: "Coupons aren't available right now." });
  const subtotal = Math.max(0, Math.round(Number(b.subtotal) || 0));
  const r = await checkCoupon(b.code, subtotal);
  return NextResponse.json({ ok: r.ok, code: r.code, discount: r.discount || 0, message: r.message });
}
