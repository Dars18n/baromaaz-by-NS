"use client";

import { useState } from "react";
import { formatPrice } from "@/lib/format";
import { Icon } from "./AdminIcons";
import { Card, CardHead, CopyEmailsButton, Loading, btn, copyText, uniqEmails } from "./ui";
import { OrderTable } from "./OrdersView";

function Kpi({ icon, label, value, sub, subTone = "green", hero = false }) {
  return (
    <div className={`rounded-2xl border p-6 ${hero ? "border-bz-brown bg-bz-brown text-white shadow-md" : "border-bz-line bg-white"}`}>
      <div className="flex items-start gap-4">
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${hero ? "bg-white/20" : "bg-[#f6f2ee] text-ink-soft"}`}><Icon name={icon} size={22} strokeWidth={1.6} /></span>
        <div className="min-w-0">
          <p className={`text-[13px] font-semibold uppercase tracking-[0.06em] ${hero ? "text-white" : "text-ink-soft"}`}>{label}</p>
          <p className="mt-1.5 font-sans text-[32px] font-semibold leading-none tracking-[-0.02em]">{value}</p>
        </div>
      </div>
      <p className={`mt-5 text-[14px] ${hero ? "text-white/95" : subTone === "brown" ? "text-bz-brown" : "text-bz-green"}`}>{sub}</p>
    </div>
  );
}

const BAR_TONE = { delivered: "bg-[#2f9e5b]", shipped: "bg-[#2f6fdc]", processing: "bg-[#d97706]", new: "bg-bz-brown", cancelled: "bg-[#dc2626]" };

function Velocity({ series }) {
  const [hover, setHover] = useState(null);
  const max = Math.max(1, ...series.map((d) => d.revenue));
  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2.5 font-sans text-[18px] font-semibold tracking-[-0.01em]"><Icon name="bars" size={20} className="text-bz-brown" /> 7-Day Revenue &amp; Order Velocity</h2>
        <p className="text-[13px] text-ink-muted">Hover bars for day breakdown</p>
      </div>
      <div className="relative mt-6 h-[260px]">
        {[0, 1, 2, 3].map((i) => <div key={i} className="absolute inset-x-0 border-t border-dashed border-[#e9e2da]" style={{ top: `${i * 31}%` }} />)}
        <div className="absolute inset-x-0 bottom-9 top-0 flex items-end justify-between gap-2 sm:gap-4">
          {series.map((d, i) => (
            <div key={d.key} className="relative flex h-full flex-1 items-end justify-center" onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} tabIndex={0} aria-label={`${d.label}: ${formatPrice(d.revenue)} from ${d.orders} orders`}>
              {hover === i && (
                <div className="absolute bottom-full z-10 mb-2 whitespace-nowrap rounded-lg bg-ink px-3 py-2 text-[12.5px] text-white shadow-lg">
                  <p className="font-semibold">{d.label}</p><p>{formatPrice(d.revenue)} · {d.orders} {d.orders === 1 ? "order" : "orders"}</p>
                </div>
              )}
              <div className="w-full max-w-[74px] rounded-full bg-gradient-to-b from-[#e2b79a] to-[#b5774b] transition-all" style={{ height: `max(14px, ${(d.revenue / max) * 100}%)` }} />
            </div>
          ))}
        </div>
        <div className="absolute inset-x-0 bottom-0 flex justify-between gap-2 sm:gap-4">
          {series.map((d) => <p key={d.key} className="flex-1 text-center text-[13px] font-semibold text-ink-soft sm:text-[14.5px]">{d.label}</p>)}
        </div>
      </div>
    </Card>
  );
}

export default function DashboardView({ stats, notify, go, orderAction, refreshStats }) {
  if (!stats) return <Loading>Loading your dashboard…</Loading>;
  const k = stats.kpis;
  const dist = stats.distribution;
  return (
    <div className="space-y-6">
      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi hero icon="rupee" label="Total Order Revenue" value={formatPrice(k.revenue)} sub={`Realized from ${k.revenueOrders} ${k.revenueOrders === 1 ? "order" : "orders"}`} />
        <Kpi icon="box" label="Total Orders" value={k.orders} sub={`Avg order: ${formatPrice(k.avgOrder)}`} />
        <Kpi icon="cart" label="Abandoned Carts" value={k.abandonedCount} sub={`${formatPrice(k.abandonedValue)} recoverable`} subTone="brown" />
        <Kpi icon="users" label="Total Customers" value={k.customers} sub="Unique customer accounts" />
        <Kpi icon="shirt" label="Active Products" value={k.activeProducts} sub="Synced with storefront" />
        <Kpi icon="mail" label="Subscribers" value={k.subscribers} sub="Newsletter email leads" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_400px]">
        <Velocity series={stats.series} />
        <Card className="p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2.5 font-sans text-[18px] font-semibold tracking-[-0.01em]"><Icon name="trend" size={20} className="text-bz-brown" /> Order Status Distribution</h2>
            <p className="text-[13px] text-ink-muted">{dist.total} total</p>
          </div>
          <ul className="mt-6 space-y-5">
            {dist.rows.map((r) => (
              <li key={r.id}>
                <div className="flex items-center justify-between text-[14.5px]"><span>{r.label} ({r.count})</span><span className="font-medium text-ink-soft">{r.percent}%</span></div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#eeeae6]"><div className={`h-full rounded-full ${BAR_TONE[r.id]}`} style={{ width: `${r.percent}%` }} /></div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {k.abandonedCount > 0 && (
        <div className="rounded-2xl border border-[#f0cfa6] bg-[#fef2e2] px-6 py-5">
          <h2 className="flex items-center gap-2.5 font-sans text-[17px] font-bold tracking-[-0.01em] text-[#9a3412]"><Icon name="cart" size={20} /> {k.abandonedCount} Abandoned Carts Detected ({formatPrice(k.abandonedValue)} Total Value)</h2>
          <p className="mt-1.5 text-[14.5px] text-[#b4501a]">Customers left items in their cart without finishing checkout. Reach out via email or WhatsApp to recover these sales!</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" disabled={!stats.abandonedEmails.length} onClick={async () => {
              const list = uniqEmails(stats.abandonedEmails);
              const ok = await copyText(list.join(", "));
              notify(ok ? `Copied ${list.length} cart email${list.length === 1 ? "" : "s"}` : "Could not copy", ok ? undefined : "error");
            }} className={btn.copy}><Icon name="copy" size={16} /> Copy All Cart Emails</button>
            <button type="button" onClick={() => go("abandoned-carts")} className={btn.brown}>Open Abandoned Carts Tab <Icon name="external" size={16} /></button>
          </div>
        </div>
      )}

      <Card>
        <CardHead title="Recent Orders" count={stats.recentOrders.length}>
          <CopyEmailsButton tone="blue" label="Copy Customer Emails" emails={stats.recentOrders.map((o) => o.customer_email)} notify={notify} />
          <button type="button" onClick={() => go("orders")} className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-bz-brown hover:underline">View Full Orders Manager <Icon name="external" size={15} /></button>
        </CardHead>
        <div className="mt-5 border-t border-bz-line">
          <OrderTable orders={stats.recentOrders} onAction={orderAction} notify={notify} shiprocket={stats.shiprocketConfigured} onChanged={refreshStats} />
        </div>
      </Card>
    </div>
  );
}
