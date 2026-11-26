"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatPrice } from "@/lib/format";
import { api, chime } from "./api";
import { Icon } from "./ui";
import DashboardPanel from "./DashboardPanel";
import OrdersPanel from "./OrdersPanel";
import ProductsTable from "./ProductsTable";
import CouponsPanel from "./CouponsPanel";
import InquiriesPanel from "./InquiriesPanel";
import SubscribersPanel from "./SubscribersPanel";
import AbandonedPanel from "./AbandonedPanel";
import CustomersPanel from "./CustomersPanel";

const NAV = [
  ["dashboard", "Dashboard", "dashboard"],
  ["orders", "Orders", "orders"],
  ["products", "Products", "products"],
  ["coupons", "Coupons", "coupons"],
  ["inquiries", "Inquiries", "inquiries"],
  ["subscribers", "Subscribers", "subscribers"],
  ["abandoned", "Abandoned Carts", "carts"],
  ["customers", "Customers", "customers"],
];
const IDS = NAV.map((n) => n[0]);
const POLL_MS = 15000;

export default function AdminDashboard({ email }) {
  const [tab, setTab] = useState("dashboard");
  const [counts, setCounts] = useState({ newOrders: 0, unreadCancellations: 0 });
  const [toasts, setToasts] = useState([]);
  const [sound, setSound] = useState(true);
  const [perm, setPerm] = useState("default");
  const [today, setToday] = useState("");
  const announced = useRef(null);
  const soundOn = useRef(true);
  useEffect(() => { soundOn.current = sound; }, [sound]);

  // the screen lives in the address bar (#orders, #products …) so refresh and back/forward keep your place
  useEffect(() => {
    const read = () => { const h = window.location.hash.replace("#", ""); setTab(IDS.includes(h) ? h : "dashboard"); };
    read();
    window.addEventListener("hashchange", read);
    setToday(new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" }));
    if (typeof Notification !== "undefined") setPerm(Notification.permission);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const go = useCallback((id) => { window.location.hash = id; window.scrollTo({ top: 0 }); }, []);

  const toast = useCallback((title, body = "", kind = "info") => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, title, body, kind }].slice(-4));
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "cancel" ? 20000 : 8000);
  }, []);
  const notify = useCallback((msg, kind) => toast(msg, "", kind === "error" ? "cancel" : "info"), [toast]);

  const announce = useCallback((items) => {
    items.slice(0, 3).forEach(({ kind, o }) => {
      const title = kind === "order" ? `New order ${o.order_number}` : `Order ${o.order_number} was cancelled`;
      const body = kind === "order" ? `${o.customer_name} · ${formatPrice(o.total)} · ${o.payment_method === "cod" ? "Cash on delivery" : "Paid online"}` : `Reason: ${o.cancel_reason || "not given"}`;
      toast(title, body, kind === "order" ? "order" : "cancel");
      if (typeof Notification !== "undefined" && Notification.permission === "granted") { try { new Notification(title, { body }); } catch {} }
    });
    if (soundOn.current) chime(items.some((i) => i.kind === "cancel") ? "cancel" : "order");
  }, [toast]);

  // every 15 s: look for new orders / cancellations (chime, pop-up, desktop alert) and keep the sidebar badge up to date
  const poll = useCallback(async () => {
    try {
      const d = await api("/api/admin/orders?filter=new");
      setCounts(d.counts);
      const items = [...d.alerts.newOrders.map((o) => ({ key: `n:${o.id}`, kind: "order", o })), ...d.alerts.cancellations.map((o) => ({ key: `c:${o.id}`, kind: "cancel", o }))];
      if (announced.current === null) announced.current = new Set(items.map((i) => i.key));
      else {
        const fresh = items.filter((i) => !announced.current.has(i.key));
        fresh.forEach((i) => announced.current.add(i.key));
        if (fresh.length) announce(fresh);
      }
    } catch {}
  }, [announce]);
  useEffect(() => {
    poll();
    const t = setInterval(poll, POLL_MS);
    const vis = () => { if (!document.hidden) poll(); };
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", vis); };
  }, [poll]);

  const badge = counts.newOrders + counts.unreadCancellations;
  useEffect(() => { document.title = `${badge ? `(${badge}) ` : ""}Baromaaz Admin`; }, [badge]);

  const signOut = async () => { try { await api("/api/admin/logout", { method: "POST" }); } catch {} window.location.href = "/admin/login"; };
  const enableDesktop = async () => { if (typeof Notification !== "undefined") setPerm(await Notification.requestPermission()); };

  const panel = {
    dashboard: <DashboardPanel notify={notify} go={go} />,
    orders: <OrdersPanel notify={notify} />,
    products: <ProductsTable notify={notify} />,
    coupons: <CouponsPanel notify={notify} />,
    inquiries: <InquiriesPanel notify={notify} />,
    subscribers: <SubscribersPanel notify={notify} />,
    abandoned: <AbandonedPanel notify={notify} />,
    customers: <CustomersPanel notify={notify} />,
  }[tab];

  return (
    <div className="min-h-screen bg-[#f7f7f8] font-sans text-[#1a1410] lg:flex">
      <aside className="border-b border-black/[0.06] bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[325px] lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r">
        <div className="flex items-center gap-3 px-6 py-5 lg:py-7">
          <span className="font-serif text-[28px] tracking-wide">Baromaaz</span>
          <span className="rounded bg-[#fde7e7] px-2 py-0.5 text-[11px] font-semibold tracking-wider text-[#b3261e]">ADMIN</span>
        </div>
        <nav aria-label="Dashboard sections" className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-1 lg:flex-col lg:gap-1.5 lg:overflow-y-auto lg:px-5 lg:pb-0">
          {NAV.map(([id, label, icon]) => (
            <button key={id} onClick={() => go(id)} aria-current={tab === id ? "page" : undefined}
              className={`flex shrink-0 items-center gap-4 rounded-xl px-4 py-3.5 text-left text-[17px] transition-colors ${tab === id ? "bg-[#fdeee3] font-medium text-[#b5703f]" : "text-[#4a423c] hover:bg-black/[0.04]"}`}>
              <Icon name={icon} size={22} />
              <span className="whitespace-nowrap">{label}</span>
              {id === "orders" && badge > 0 && <span className="ml-auto min-w-[24px] rounded-full bg-[#b5703f] px-2 py-0.5 text-center text-[12px] font-semibold text-white">{badge}</span>}
            </button>
          ))}
        </nav>
        <div className="hidden space-y-2 border-t border-black/[0.06] p-5 text-[14px] text-[#5d5650] lg:block">
          <button onClick={() => setSound((s) => !s)} aria-pressed={sound} className="block underline underline-offset-4">Alert sound: {sound ? "on" : "off"}</button>
          {perm === "default" && <button onClick={enableDesktop} className="block underline underline-offset-4">Enable desktop alerts</button>}
          <p className="break-all">{email}</p>
          <button onClick={signOut} className="font-medium text-[#b3261e]">Sign out</button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-5 sm:p-8 lg:p-10">
        <div className="mb-4 flex flex-col items-end gap-3">
          <a href="/" className="rounded-xl bg-[#b5703f] px-7 py-3.5 text-[17px] font-semibold text-white shadow-sm hover:bg-[#9d5f33]">View Website</a>
          <span className="rounded-full border border-black/[0.06] bg-white px-6 py-3 text-[15px] text-[#4a423c]">{today}</span>
          <button onClick={signOut} className="text-[13px] text-[#b3261e] underline lg:hidden">Sign out</button>
        </div>
        {panel}
      </main>

      <div className="pointer-events-none fixed right-3 top-3 z-[300] flex w-[min(92vw,380px)] flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`pointer-events-auto rounded-xl border-l-4 bg-white px-4 py-3 shadow-lg ${t.kind === "cancel" ? "border-[#b3261e]" : t.kind === "order" ? "border-[#b5703f]" : "border-[#1a1410]"}`}>
            <div className="flex items-start justify-between gap-3"><p className="text-sm font-medium">{t.title}</p><button onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} aria-label="Dismiss" className="text-[#7a7168]">×</button></div>
            {t.body && <p className="mt-0.5 text-sm text-[#5d5650]">{t.body}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
