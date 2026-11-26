"use client";

import { useEffect, useState } from "react";
import { formatPrice } from "@/lib/format";
import { api } from "./api";
import { Card, Icon, PageHead, copyText } from "./ui";
import { OrderTable } from "./OrdersPanel";

export default function DashboardPanel({ notify, go }) {
  const [s, setS] = useState(null);
  const [err, setErr] = useState("");
  const [tip, setTip] = useState(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    const load = () => api("/api/admin/stats").then((d) => alive && (setS(d), setErr(""))).catch((e) => alive && e.message !== "Signed out" && setErr(e.message));
    load();
    const t = setInterval(load, 30000);
    return () => { alive = false; clearInterval(t); };
  }, [tick]);
  if (err) return <p role="alert" className="text-[#b3261e]">{err}</p>;
  if (!s) return <p className="text-[#7a7168]">Loading dashboard…</p>;

  const max = Math.max(1, ...s.days.map((d) => d.revenue));
  const totalStatus = s.statuses.reduce((n, x) => n + x.n, 0);
  const stat = (icon, label, value, sub, extra = "") => (
    <Card className={`flex items-center gap-4 p-6 ${extra}`}>
      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#faf1ea] text-[#b5703f]"><Icon name={icon} size={26} /></span>
      <div><p className="text-[13px] font-semibold uppercase tracking-wide text-[#5d5650]">{label}</p><p className="text-[34px] font-semibold leading-tight">{value}</p><p className="text-[14px] text-[#2e7d32]">{sub}</p></div>
    </Card>
  );

  return (
    <>
      <PageHead title="Overview" sub="Manage your dashboard with ease." />
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <div className="flex items-center gap-4 rounded-2xl bg-gradient-to-br from-[#bd7a47] to-[#a15f33] p-6 text-white shadow-md">
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20"><Icon name="rupee" size={26} /></span>
          <div><p className="text-[13px] font-semibold uppercase tracking-wide text-white/90">Total order revenue</p><p className="text-[34px] font-semibold leading-tight">{formatPrice(s.revenue)}</p><p className="text-[14px] text-white/90">Realized from {s.orders} orders</p></div>
        </div>
        {stat("box", "Total orders", s.orders, `Avg order: ${formatPrice(s.avgOrder)}`)}
        {stat("carts", "Abandoned carts", s.abandoned.count, `${formatPrice(s.abandoned.value)} recoverable`)}
        {stat("customers", "Total customers", s.customers, "Unique customer accounts")}
        {stat("products", "Active products", s.activeProducts, "Synced with storefront")}
        {stat("subscribers", "Subscribers", s.subscribers, "Newsletter email leads")}
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[1.9fr_1fr]">
        <Card className="p-6">
          <div className="flex items-center justify-between"><h2 className="flex items-center gap-2 text-[18px] font-semibold"><Icon name="trend" size={20} className="text-[#b5703f]" />7-Day Revenue &amp; Order Velocity</h2><span className="text-[13px] text-[#7a7168]">Hover bars for day breakdown</span></div>
          <div className="relative mt-6 flex h-56 items-end gap-3 border-b border-dashed border-black/10">
            {s.days.map((d, i) => (
              <div key={d.key} className="group relative flex flex-1 flex-col items-center justify-end" onMouseEnter={() => setTip(i)} onMouseLeave={() => setTip(null)} onFocus={() => setTip(i)} onBlur={() => setTip(null)} tabIndex={0}>
                {tip === i && <div className="absolute bottom-full z-10 mb-2 whitespace-nowrap rounded-lg bg-[#1a1410] px-3 py-2 text-[13px] text-white shadow-lg">{formatPrice(d.revenue)} · {d.orders} order{d.orders === 1 ? "" : "s"}</div>}
                <div className="w-full max-w-[74px] rounded-full bg-gradient-to-b from-[#e0b08a] to-[#b5703f] transition-all" style={{ height: `${Math.max(10, (d.revenue / max) * 100)}%`, opacity: d.revenue ? 1 : 0.45 }} />
              </div>
            ))}
          </div>
          <div className="mt-3 flex gap-3">{s.days.map((d) => <span key={d.key} className="flex-1 text-center text-[14px] font-medium text-[#5d5650]">{d.label}</span>)}</div>
        </Card>

        <Card className="p-6">
          <div className="flex items-center justify-between"><h2 className="flex items-center gap-2 text-[18px] font-semibold"><Icon name="trend" size={20} className="text-[#b5703f]" />Order Status Distribution</h2><span className="text-[13px] text-[#7a7168]">{totalStatus} total</span></div>
          <div className="mt-5 space-y-5">
            {s.statuses.map((x) => (
              <div key={x.label}>
                <div className="flex justify-between text-[15px]"><span>{x.label} ({x.n})</span><span className="text-[#5d5650]">{totalStatus ? Math.round((x.n / totalStatus) * 100) : 0}%</span></div>
                <div className="mt-1.5 h-2 rounded-full bg-black/[0.06]"><div className="h-2 rounded-full" style={{ width: `${totalStatus ? (x.n / totalStatus) * 100 : 0}%`, background: x.color }} /></div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {s.abandoned.count > 0 && (
        <div className="mt-6 rounded-2xl border border-[#f0c9a8] bg-[#fff4ea] p-6">
          <h2 className="flex items-center gap-2 text-[18px] font-semibold text-[#a3431d]"><Icon name="cart" size={22} />{s.abandoned.count} Abandoned Carts Detected ({formatPrice(s.abandoned.value)} Total Value)</h2>
          <p className="mt-1 text-[15px] text-[#a3431d]">Customers left items in their cart without finishing checkout. Reach out via email or WhatsApp to recover these sales!</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button onClick={async () => { const d = await api("/api/admin/abandoned"); copyText([...new Set(d.carts.map((c) => c.email).filter(Boolean))].join(", "), notify, "Cart emails copied"); }} className="inline-flex items-center gap-2 rounded-xl border border-[#cfd8e6] bg-[#f1f5fb] px-4 py-2.5 text-[14px] font-medium text-[#1d3557]"><Icon name="copy" size={16} />Copy All Cart Emails</button>
            <button onClick={() => go("abandoned")} className="rounded-xl bg-[#b5703f] px-5 py-2.5 text-[14px] font-semibold text-white">Open Abandoned Carts Tab ↗</button>
          </div>
        </div>
      )}

      <Card className="mt-6 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 p-6">
          <h2 className="font-serif text-[22px]">Recent Orders ({s.orders})</h2>
          <div className="flex flex-wrap items-center gap-3">
            <button onClick={() => copyText([...new Set(s.recentOrders.map((o) => o.customer_email).filter(Boolean))].join(", "), notify, "Customer emails copied")} className="inline-flex items-center gap-2 rounded-xl border border-[#cfd8e6] bg-[#f1f5fb] px-4 py-2.5 text-[14px] font-medium text-[#1d3557]"><Icon name="copy" size={16} />Copy Customer Emails ({s.recentOrders.length})</button>
            <button onClick={() => go("orders")} className="text-[15px] font-medium text-[#1565c0]">View Full Orders Manager ↗</button>
          </div>
        </div>
        <OrderTable orders={s.recentOrders} notify={notify} onChanged={() => setTick((t) => t + 1)} />
      </Card>
    </>
  );
}
