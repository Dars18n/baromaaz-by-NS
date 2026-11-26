import "server-only";

// Everything the admin shows for an order.
export const ORDER_COLS =
  "id,order_number,status,customer_name,customer_email,customer_phone,address,landmark,city,state,pincode,subtotal,shipping,cod_fee,discount,coupon_code,total,payment_method,razorpay_payment_id,paid_at,tracking_url,created_at,admin_seen,cancel_reason,cancelled_at,cancelled_by,cancel_seen,shiprocket_status,shiprocket_awb,shiprocket_error,order_items(name,size,qty,price)";

// "Pending" = payment never completed. Cancelled / refunded orders don't count as sales.
export const isCounted = (o) => !["pending", "cancelled", "refunded"].includes(o.status);
export const isRealOrder = (o) => o.status !== "pending";
export const istDay = (iso) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

// Unique customers, worked out from orders (the phone number is the identity — it's required at checkout).
export function buildCustomers(orders) {
  const map = new Map();
  for (const o of orders) {
    if (!isRealOrder(o)) continue;
    const key = String(o.customer_phone || o.customer_email || o.id);
    let c = map.get(key);
    if (!c) {
      c = { key, name: o.customer_name, email: "", phone: o.customer_phone, orders: 0, spent: 0, first: o.created_at, last: o.created_at };
      map.set(key, c);
    }
    if (o.created_at < c.first) c.first = o.created_at;
    if (o.created_at >= c.last) { c.last = o.created_at; c.name = o.customer_name; }
    if (o.customer_email && (!c.email || o.created_at >= c.last)) c.email = String(o.customer_email).toLowerCase();
    if (isCounted(o)) { c.orders += 1; c.spent += o.total; }
  }
  const byFirst = [...map.values()].sort((a, b) => a.first.localeCompare(b.first)).map((c, i) => ({ ...c, id: `CUST-${100 + i}` }));
  return byFirst.sort((a, b) => b.last.localeCompare(a.last));
}

const BUCKETS = [
  ["delivered", "Delivered", ["delivered"]],
  ["shipped", "Shipped", ["shipped"]],
  ["processing", "Processing", ["packed"]],
  ["new", "New / Confirmed", ["confirmed", "paid"]],
  ["cancelled", "Cancelled / Return", ["cancelled", "refunded"]],
];
export function distribution(orders) {
  const real = orders.filter(isRealOrder);
  return {
    total: real.length,
    rows: BUCKETS.map(([id, label, statuses]) => {
      const count = real.filter((o) => statuses.includes(o.status)).length;
      return { id, label, count, percent: real.length ? Math.round((count / real.length) * 100) : 0 };
    }),
  };
}
