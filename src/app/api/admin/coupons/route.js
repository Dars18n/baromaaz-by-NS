import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/admin-auth";
import { checkCoupon, normalizeCode } from "@/lib/coupons";
import { supabaseAdmin } from "@/lib/supabase";

export async function GET(req) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const { data, error } = await supabaseAdmin().from("coupons").select("*").order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ coupons: data });
}

// Create / edit (same code = edit) and the "Live Coupon Tester".
//   { code, discountType: "percentage" | "flat", discountValue, minOrder, active }
//   { action: "test", code, cartTotal }
export async function POST(req) {
  const denied = await guardAdmin(req, { mutating: true });
  if (denied) return denied;
  let b;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
  const fail = (error, status = 400) => NextResponse.json({ error }, { status });

  if (b.action === "test") {
    const total = Math.max(0, Math.round(Number(b.cartTotal) || 0));
    const r = await checkCoupon(b.code, total, { ignoreActive: true });
    return NextResponse.json({ ok: r.ok, active: r.active !== false, discount: r.discount || 0, finalTotal: r.ok ? total - r.discount : total, message: r.message });
  }

  const code = normalizeCode(b.code);
  const type = b.discountType === "flat" ? "flat" : "percentage";
  const value = Math.round(Number(b.discountValue));
  const minOrder = Math.max(0, Math.round(Number(b.minOrder) || 0));
  if (code.length < 3) return fail("Coupon code must be at least 3 letters or digits.");
  if (!Number.isFinite(value) || value < 1) return fail("Enter a discount value of 1 or more.");
  if (type === "percentage" && value > 90) return fail("A percentage discount can't be more than 90%.");
  const { error } = await supabaseAdmin()
    .from("coupons")
    .upsert({ code, discount_type: type, discount_value: value, min_order: minOrder, is_active: b.active !== false }, { onConflict: "code" });
  return error ? fail(error.message, 500) : NextResponse.json({ ok: true, code });
}

// { id, active }
export async function PATCH(req) {
  const denied = await guardAdmin(req, { mutating: true });
  if (denied) return denied;
  let b;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
  if (!b.id || typeof b.active !== "boolean") return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { error } = await supabaseAdmin().from("coupons").update({ is_active: b.active }).eq("id", b.id);
  return error ? NextResponse.json({ error: error.message }, { status: 500 }) : NextResponse.json({ ok: true });
}

export async function DELETE(req) {
  const denied = await guardAdmin(req, { mutating: true });
  if (denied) return denied;
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing coupon" }, { status: 400 });
  const { error } = await supabaseAdmin().from("coupons").delete().eq("id", id);
  return error ? NextResponse.json({ error: error.message }, { status: 500 }) : NextResponse.json({ ok: true });
}
