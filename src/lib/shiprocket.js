import "server-only";
import { after } from "next/server";
import { supabaseAdmin } from "./supabase";
import { SITE } from "./site";

const BASE = "https://apiv2.shiprocket.in/v1/external";
let cache = { token: "", exp: 0 };

// Set SHIPROCKET_EMAIL + SHIPROCKET_PASSWORD (an API user created in Shiprocket → Settings → API) to switch this on.
export const shiprocketConfigured = () => Boolean(process.env.SHIPROCKET_EMAIL && process.env.SHIPROCKET_PASSWORD);

async function getToken() {
  if (cache.token && cache.exp > Date.now()) return cache.token;
  const res = await fetch(`${BASE}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: process.env.SHIPROCKET_EMAIL, password: process.env.SHIPROCKET_PASSWORD }),
    signal: AbortSignal.timeout(15000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.token) throw new Error(data.message || `Shiprocket login failed (${res.status})`);
  cache = { token: data.token, exp: Date.now() + 24 * 3600 * 1000 };
  return data.token;
}

const num = (v, d) => (Number(v) > 0 ? Number(v) : d);

// Creates the order in Shiprocket and saves the outcome on our order (green ✓ / red "Failed" in the admin).
// column/value pick the order, e.g. ("id", uuid) or ("razorpay_order_id", "order_xxx"). Safe to call twice.
export async function pushToShiprocket(column, value) {
  if (!shiprocketConfigured()) return { ok: false, error: "Shiprocket isn't set up. Add SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD on the server." };
  const db = supabaseAdmin();
  const { data: o } = await db.from("orders").select("*, order_items(name,size,qty,price)").eq(column, value).maybeSingle();
  if (!o) return { ok: false, error: "Order not found" };
  if (o.shiprocket_status === "success") return { ok: true, already: true, awb: o.shiprocket_awb };

  let result;
  try {
    const token = await getToken();
    const cod = o.payment_method === "cod";
    const [first, ...rest] = String(o.customer_name || "Customer").trim().split(/\s+/);
    const payload = {
      order_id: o.order_number,
      order_date: new Date(o.created_at).toLocaleString("sv-SE", { timeZone: "Asia/Kolkata" }).slice(0, 16),
      pickup_location: process.env.SHIPROCKET_PICKUP_LOCATION || "Primary",
      billing_customer_name: first,
      billing_last_name: rest.join(" "),
      billing_address: o.address,
      billing_address_2: o.landmark || "",
      billing_city: o.city,
      billing_pincode: o.pincode,
      billing_state: o.state,
      billing_country: "India",
      billing_email: o.customer_email || SITE.email,
      billing_phone: o.customer_phone,
      shipping_is_billing: true,
      order_items: o.order_items.map((i) => ({ name: i.name, sku: `${i.name}-${i.size}`.replace(/\s+/g, "-").toUpperCase().slice(0, 50), units: i.qty, selling_price: i.price })),
      payment_method: cod ? "COD" : "Prepaid",
      shipping_charges: o.shipping || 0,
      transaction_charges: o.cod_fee || 0,
      total_discount: o.discount || 0,
      sub_total: o.subtotal,
      length: num(process.env.SHIPROCKET_LENGTH, 25),
      breadth: num(process.env.SHIPROCKET_BREADTH, 20),
      height: num(process.env.SHIPROCKET_HEIGHT, 5),
      weight: num(process.env.SHIPROCKET_WEIGHT_KG, 0.5),
    };
    const res = await fetch(`${BASE}/orders/create/adhoc`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(20000),
    });
    const data = await res.json().catch(() => ({}));
    if (res.status === 401) cache = { token: "", exp: 0 };
    if (!res.ok || !data.order_id) {
      const detail = data.errors ? Object.values(data.errors).flat().join("; ") : "";
      throw new Error([data.message, detail].filter(Boolean).join(" — ") || `Shiprocket replied ${res.status}`);
    }
    result = { ok: true, orderId: String(data.order_id), shipmentId: String(data.shipment_id || ""), awb: data.awb_code || null };
  } catch (e) {
    result = { ok: false, error: e.message };
  }

  const patch = result.ok
    ? { shiprocket_status: "success", shiprocket_order_id: result.orderId, shiprocket_shipment_id: result.shipmentId, shiprocket_awb: result.awb, shiprocket_error: null }
    : { shiprocket_status: "failed", shiprocket_error: String(result.error).slice(0, 300) };
  const { error } = await db.from("orders").update(patch).eq("id", o.id);
  if (error) console.error("[shiprocket save]", error.message);
  return result;
}

// Fire-and-forget after an order is confirmed (runs after the customer already got their response).
export function autoPushShiprocket(column, value) {
  if (!shiprocketConfigured()) return;
  const job = () => pushToShiprocket(column, value).catch((e) => console.error("[shiprocket]", e.message));
  try { after(job); } catch { job(); }
}
