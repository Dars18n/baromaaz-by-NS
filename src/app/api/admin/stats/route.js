import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/admin-auth";
import { ORDER_COLS, buildCustomers, distribution, isCounted, isRealOrder, istDay } from "@/lib/admin-orders";
import { shiprocketConfigured } from "@/lib/shiprocket";
import { supabaseAdmin } from "@/lib/supabase";

const NEEDS_ACTION = ["confirmed", "paid"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

// Everything the Overview page and the sidebar badges need, in one request (the dashboard asks every few seconds).
export async function GET(req) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const db = supabaseAdmin();

  const [all, recent, products, subs, carts, newAlerts, cancelAlerts, inquiries] = await Promise.all([
    db.from("orders").select("id,status,total,created_at,customer_name,customer_email,customer_phone,admin_seen,cancel_seen,cancelled_at").order("created_at", { ascending: false }).limit(5000),
    db.from("orders").select(ORDER_COLS).order("created_at", { ascending: false }).limit(15),
    db.from("products").select("id", { count: "exact", head: true }).eq("is_active", true),
    db.from("newsletter_subscribers").select("email", { count: "exact", head: true }),
    db.from("abandoned_carts").select("email,cart_total,status").in("status", ["active", "contacted"]).limit(5000),
    db.from("orders").select("id,order_number,customer_name,total,payment_method").eq("admin_seen", false).in("status", NEEDS_ACTION).order("created_at", { ascending: false }).limit(20),
    db.from("orders").select("id,order_number,customer_name,cancel_reason,cancelled_by").eq("cancel_seen", false).not("cancelled_at", "is", null).order("cancelled_at", { ascending: false }).limit(20),
    db.from("inquiries").select("id", { count: "exact", head: true }).eq("status", "new"),
  ]);
  // orders are essential — anything wrong there (e.g. the 005 SQL not run yet) is shown to the admin
  for (const r of [all, recent]) if (r.error) return NextResponse.json({ error: r.error.message }, { status: 500 });
  // the other tables can be missing until the SQL is run; the page then shows zeros plus a "setup" note
  const setupIssues = [products, subs, carts, inquiries].map((r) => r.error?.message).filter(Boolean);

  const orders = all.data;
  const counted = orders.filter(isCounted);
  const revenue = counted.reduce((s, o) => s + o.total, 0);

  // last 7 days (India time), oldest → today
  const now = Date.now();
  const series = [...Array(7)].map((_, i) => {
    const key = istDay(new Date(now - (6 - i) * 86400000).toISOString());
    const dayOrders = counted.filter((o) => istDay(o.created_at) === key);
    const dow = DAYS[new Date(`${key}T12:00:00+05:30`).getDay()];
    return { key, label: `${dow} ${Number(key.slice(8))}`, revenue: dayOrders.reduce((s, o) => s + o.total, 0), orders: dayOrders.length };
  });

  const cartRows = carts.data || [];
  const customers = buildCustomers(orders);

  return NextResponse.json({
    kpis: {
      revenue,
      revenueOrders: counted.length,
      orders: orders.filter(isRealOrder).length,
      avgOrder: counted.length ? Math.round(revenue / counted.length) : 0,
      abandonedCount: cartRows.length,
      abandonedValue: cartRows.reduce((s, c) => s + (c.cart_total || 0), 0),
      customers: customers.length,
      activeProducts: products.count || 0,
      subscribers: subs.count || 0,
    },
    series,
    distribution: distribution(orders),
    abandonedEmails: [...new Set(cartRows.map((c) => c.email).filter(Boolean))],
    recentOrders: recent.data,
    counts: {
      newOrders: orders.filter((o) => o.admin_seen === false && NEEDS_ACTION.includes(o.status)).length,
      unreadCancellations: orders.filter((o) => o.cancel_seen === false && o.cancelled_at).length,
      newInquiries: inquiries.count || 0,
    },
    alerts: { newOrders: newAlerts.data || [], cancellations: cancelAlerts.data || [] },
    setupIssues,
    shiprocketConfigured: shiprocketConfigured(),
  });
}
