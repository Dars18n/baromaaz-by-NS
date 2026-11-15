import { NextResponse } from "next/server";
import { clientIp, hit } from "@/lib/ratelimit";
import { isSupabaseConfigured, supabaseAdmin } from "@/lib/supabase";

const COLS = "order_number,customer_phone,customer_name,address,landmark,city,state,pincode,status,tracking_url,cancel_reason,cancelled_by,payment_method,paid_at,subtotal,shipping,cod_fee,total,created_at,order_items(name,size,qty,price)";

// Live status of a customer's orders. An order is only ever shown when BOTH its order number
// and the mobile number used at checkout match, so nobody can browse other people's orders.
//   { orders: [{ orderNumber, phone }] }            → current status of each (used by "My orders")
//   { orders: [{ orderNumber, phone }], full: true } → also returns items & address (used by "Find my order")
export async function POST(req) {
  let body;
  try { body = await req.json(); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
  const full = body.full === true;
  const ip = clientIp(req);
  if (!hit(`ostatus:${ip}`, { max: full ? 15 : 120, windowMs: full ? 60 * 60 * 1000 : 10 * 60 * 1000 }).ok)
    return NextResponse.json({ error: "Too many tries. Please wait a little and try again." }, { status: 429 });
  if (!isSupabaseConfigured) return NextResponse.json({ orders: {} });

  const asked = (Array.isArray(body.orders) ? body.orders : []).slice(0, full ? 1 : 25).map((o) => ({
    number: String(o?.orderNumber || "").trim().toUpperCase().slice(0, 40),
    phone: String(o?.phone || "").replace(/\D/g, "").slice(-10),
  })).filter((o) => o.number && o.phone.length === 10);
  if (!asked.length) return NextResponse.json({ orders: {} });

  const { data, error } = await supabaseAdmin().from("orders").select(COLS).in("order_number", asked.map((o) => o.number));
  if (error) return NextResponse.json({ error: "Could not check your orders right now." }, { status: 500 });

  const out = {};
  for (const o of data) {
    if (!asked.some((a) => a.number === o.order_number && a.phone === o.customer_phone)) continue;
    out[o.order_number] = {
      status: o.status,
      trackingUrl: o.tracking_url || null,
      cancelReason: o.cancel_reason || null,
      cancelledBy: o.cancelled_by || null,
      method: o.payment_method,
      paid: Boolean(o.paid_at),
      ...(full && {
        date: o.created_at,
        total: o.total,
        shipping: o.shipping,
        codFee: o.cod_fee || 0,
        items: o.order_items.map((i) => ({ slug: null, name: i.name, size: i.size, qty: i.qty, price: i.price })),
        address: { name: o.customer_name, phone: o.customer_phone, address: o.address, landmark: o.landmark || "", city: o.city, state: o.state, pincode: o.pincode },
      }),
    };
  }
  if (full && !Object.keys(out).length) return NextResponse.json({ error: "We couldn't find an order with that number and mobile number." }, { status: 404 });
  return NextResponse.json({ orders: out });
}
