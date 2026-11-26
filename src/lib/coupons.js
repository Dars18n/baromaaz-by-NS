import "server-only";
import { supabaseAdmin } from "./supabase";
import { formatPrice } from "./format";

// Codes are stored and compared in CAPITALS, letters / digits / - / _ only.
export const normalizeCode = (c) => String(c ?? "").toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 30);

// How many rupees a coupon takes off an items total (never more than the total itself).
export function discountFor(coupon, subtotal) {
  if (!coupon || subtotal < (coupon.min_order || 0)) return 0;
  const raw = coupon.discount_type === "percentage" ? Math.floor((subtotal * coupon.discount_value) / 100) : coupon.discount_value;
  return Math.max(0, Math.min(raw, subtotal));
}

// Checks a code against an items total. Used by checkout (server-side pricing) and the admin "Live Coupon Tester".
// ignoreActive: the tester may check a disabled coupon and say so instead of failing silently.
export async function checkCoupon(rawCode, subtotal, { ignoreActive = false } = {}) {
  const code = normalizeCode(rawCode);
  if (!code) return { ok: false, message: "Enter a coupon code." };
  let c, error;
  try {
    ({ data: c, error } = await supabaseAdmin().from("coupons").select("code,discount_type,discount_value,min_order,is_active").eq("code", code).maybeSingle());
  } catch (e) {
    error = e;
  }
  if (error) {
    console.error("[coupon]", error.message);
    return { ok: false, message: "Coupons aren't available right now." };
  }
  if (!c) return { ok: false, message: "This coupon code isn't valid." };
  if (!c.is_active && !ignoreActive) return { ok: false, message: "This coupon is not active." };
  if (subtotal < c.min_order) {
    return { ok: false, coupon: c, message: `Add ${formatPrice(c.min_order - subtotal)} more to use this coupon (minimum order ${formatPrice(c.min_order)}).` };
  }
  const discount = discountFor(c, subtotal);
  const note = !c.is_active ? " (this coupon is currently disabled)" : "";
  return { ok: true, active: c.is_active, code: c.code, coupon: c, discount, message: `${c.code} applies — discount ${formatPrice(discount)}${note}.` };
}
