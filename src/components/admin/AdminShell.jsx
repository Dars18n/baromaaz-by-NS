"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatPrice } from "@/lib/format";
import { Icon } from "./AdminIcons";
import { api, chime } from "./api";
import { longToday } from "./ui";
import DashboardView from "./DashboardView";
import OrdersView from "./OrdersView";
import ProductsView from "./ProductsView";
import CouponsView from "./CouponsView";
import InquiriesView from "./InquiriesView";
import SubscribersView from "./SubscribersView";
import AbandonedCartsView from "./AbandonedCartsView";
import CustomersView from "./CustomersView";

const POLL_MS = 15000;

const TABS = [
  ["dashboard", "Dashboard", "grid", "Overview", "Manage your dashboard with ease."],
  ["orders", "Orders", "orders", "Orders", "Manage your orders with ease."],
  ["products", "Products", "shirt", "Products", "Upload products and manage their images from one place."],
  ["coupons", "Coupons", "ticket", "Coupons", "Manage your coupons with ease."],
  ["inquiries", "Inquiries", "message", "Inquiries", "Manage your inquiries with ease."],
  ["subscribers", "Subscribers", "mail", "Subscribers", "Manage your subscribers with ease."],
  ["abandoned-carts", "Abandoned Carts", "cart", "Abandoned-carts", "Manage your abandoned-carts with ease."],
  ["customers", "Customers", "users", "Customers", "Manage your customers with ease."],
];
const VIEWS = { dashboard: DashboardView, orders: OrdersView, products: ProductsView, coupons: CouponsView, inquiries: InquiriesView, subscribers: SubscribersView, "abandoned-carts": AbandonedCartsView, customers: CustomersView };

const SETUP_HINT = /does not exist|schema cache|could not find|relation .* does not/i;

export default function AdminShell({ email }) {
  const [tab, setTab] = useState("dashboard");
  const [navOpen, setNavOpen] = useState(false);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");
  const [bump, setBump] = useState(0); // changes whenever something about orders changed, so the Orders list reloads
  const [toasts, setToasts] = useState([]);
  const [sound, setSound] = useState(true);
  const [perm, setPerm] = useState("default");
  const [today, setToday] = useState("");
  const announced = useRef(null); // alert ids already announced in this visit
  const soundOn = useRef(true);
  useEffect(() => { soundOn.current = sound; }, [sound]);
  useEffect(() => { setToday(longToday()); if (typeof Notification !== "undefined") setPerm(Notification.permission); }, []);

  // the page lives at /admin#orders, /admin#products … so Back and Refresh keep your place
  useEffect(() => {
    const read = () => {
      const h = window.location.hash.replace(/^#\/?/, "");
      setTab(TABS.some((t) => t[0] === h) ? h : "dashboard");
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const go = useCallback((id) => {
    window.location.hash = id;
    setNavOpen(false);
    window.scrollTo({ top: 0 });
  }, []);

  const toast = useCallback((title, body = "", kind = "info") => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, title, body, kind }].slice(-4));
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "cancel" || kind === "error" ? 16000 : 7000);
  }, []);
  const notify = useCallback((msg, kind) => toast(msg, "", kind === "error" ? "error" : "info"), [toast]);

  const announce = useCallback((items) => {
    items.slice(0, 3).forEach(({ kind, o }) => {
      const title = kind === "order" ? `New order ${o.order_number}` : `Order ${o.order_number} was cancelled`;
      const body = kind === "order" ? `${o.customer_name} · ${formatPrice(o.total)} · ${o.payment_method === "cod" ? "Cash on delivery" : "Paid online"}` : `Reason: ${o.cancel_reason || "not given"}`;
      toast(title, body, kind === "order" ? "order" : "cancel");
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        try { new Notification(title, { body }); } catch {}
      }
    });
    if (soundOn.current) chime(items.some((i) => i.kind === "cancel") ? "cancel" : "order");
  }, [toast]);

  const loadStats = useCallback(async () => {
    try {
      const d = await api("/api/admin/stats");
      setStats(d);
      setError("");
      const items = [
        ...d.alerts.newOrders.map((o) => ({ key: `n:${o.id}`, kind: "order", o })),
        ...d.alerts.cancellations.map((o) => ({ key: `c:${o.id}`, kind: "cancel", o })),
      ];
      if (announced.current === null) announced.current = new Set(items.map((i) => i.key)); // first load: just show badges
      else {
        const fresh = items.filter((i) => !announced.current.has(i.key));
        fresh.forEach((i) => announced.current.add(i.key));
        if (fresh.length) { announce(fresh); setBump((b) => b + 1); }
      }
    } catch (e) {
      if (e.message !== "Signed out") setError(e.message);
    }
  }, [announce]);

  useEffect(() => {
    loadStats();
    const timer = setInterval(loadStats, POLL_MS);
    const onVisible = () => { if (!document.hidden) loadStats(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [loadStats]);

  const counts = stats?.counts || { newOrders: 0, unreadCancellations: 0, newInquiries: 0 };
  useEffect(() => {
    const n = counts.newOrders + counts.unreadCancellations;
    document.title = `${n ? `(${n}) ` : ""}Baromaaz Admin`;
  }, [counts.newOrders, counts.unreadCancellations]);

  // every change to an order goes through here so the badges, dashboard and Orders list all refresh
  const orderAction = useCallback(async (body) => {
    await api("/api/admin/orders", { method: "PATCH", body });
    if (body.action === "cancel") toast("Order cancelled", "Stock has been put back.");
    setBump((b) => b + 1);
    await loadStats();
  }, [loadStats, toast]);

  const signOut = async () => {
    try { await api("/api/admin/logout", { method: "POST" }); } catch {}
    window.location.href = "/admin/login";
  };
  const enableDesktop = async () => {
    if (typeof Notification === "undefined") return;
    setPerm(await Notification.requestPermission());
  };

  const [, , , title, subtitle] = TABS.find((t) => t[0] === tab) || TABS[0];
  const View = VIEWS[tab];
  const needsSetup = SETUP_HINT.test(error) || Boolean(stats?.setupIssues?.length);
  const badge = (id) => (id === "orders" ? counts.newOrders : id === "inquiries" ? counts.newInquiries : 0);

  return (
    <div className="min-h-screen bg-bz-canvas font-sans text-ink">
      {/* phone / tablet top bar */}
      <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-bz-line bg-white px-4 lg:hidden">
        <button type="button" onClick={() => setNavOpen(true)} aria-label="Open menu" className="rounded-lg p-2 hover:bg-bz-mist"><Icon name="menu" size={22} /></button>
        <p className="font-serif text-[22px] tracking-[0.04em]">Baromaaz <span className="ml-1 rounded bg-[#fde4e4] px-1.5 py-0.5 align-middle font-sans text-[10px] font-semibold tracking-wider text-[#c0262d]">ADMIN</span></p>
        <span className="w-10" />
      </header>
      {navOpen && <button type="button" aria-label="Close menu" onClick={() => setNavOpen(false)} className="fixed inset-0 z-40 bg-[#1f1a17]/40 lg:hidden" />}

      {/* sidebar */}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col border-r border-bz-line bg-white transition-transform duration-200 lg:translate-x-0 ${navOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex h-[88px] items-center border-b border-bz-line px-7">
          <p className="font-serif text-[27px] font-medium tracking-[0.05em]">Baromaaz <span className="ml-1 rounded bg-[#fde4e4] px-1.5 py-0.5 align-middle font-sans text-[10px] font-semibold tracking-wider text-[#c0262d]">ADMIN</span></p>
        </div>
        <nav className="flex-1 space-y-1.5 overflow-y-auto px-4 py-5" aria-label="Dashboard sections">
          {TABS.map(([id, label, icon]) => (
            <button key={id} type="button" onClick={() => go(id)} aria-current={tab === id ? "page" : undefined}
              className={`flex min-h-[48px] w-full items-center gap-3.5 rounded-xl px-4 text-left text-[15.5px] transition-colors ${tab === id ? "bg-bz-peach font-medium text-bz-brown" : "text-ink-soft hover:bg-bz-mist"}`}>
              <Icon name={icon} size={21} strokeWidth={1.6} />
              <span className="flex-1">{label}</span>
              {badge(id) > 0 && <span className="min-w-[22px] rounded-full bg-bz-brown px-1.5 py-0.5 text-center text-[11px] font-semibold text-white">{badge(id)}</span>}
              {id === "orders" && counts.unreadCancellations > 0 && <span title="Unread cancellations" className="min-w-[22px] rounded-full bg-[#c0262d] px-1.5 py-0.5 text-center text-[11px] font-semibold text-white">{counts.unreadCancellations}</span>}
            </button>
          ))}
        </nav>
        <div className="border-t border-bz-line px-4 py-3">
          <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 px-3 text-[12px] text-ink-muted">
            <button type="button" onClick={() => setSound((s) => !s)} aria-pressed={sound} className="underline underline-offset-4">Alert sound: {sound ? "on" : "off"}</button>
            {perm === "default" && <button type="button" onClick={enableDesktop} className="underline underline-offset-4">Desktop alerts</button>}
          </div>
          <p className="mb-1 truncate px-3 text-[12px] text-ink-muted" title={email}>{email}</p>
          <button type="button" onClick={signOut} className="flex min-h-[46px] w-full items-center gap-3.5 rounded-xl px-4 text-[15.5px] font-medium text-[#c0262d] transition-colors hover:bg-[#fff1f1]">
            <Icon name="logout" size={21} strokeWidth={1.6} /> Logout
          </button>
        </div>
      </aside>

      <main className="lg:pl-[260px]">
        <div className="mx-auto max-w-[1560px] px-4 py-7 sm:px-8 lg:px-10 lg:py-10">
          <div className="mb-8 flex flex-wrap items-start justify-between gap-5">
            <div>
              <h1 className="font-sans text-[34px] font-semibold leading-tight tracking-[-0.03em] text-ink sm:text-[38px]">{title}</h1>
              <p className="mt-1.5 text-[16px] text-ink-muted">{subtitle}</p>
            </div>
            <div className="flex flex-col items-end">
              <a href="/" target="_blank" rel="noopener noreferrer" className="relative z-10 inline-flex min-h-[44px] items-center rounded-xl bg-bz-brown px-6 text-[16px] font-semibold text-white shadow-md transition hover:bg-bz-dark">View Website</a>
              <p className="-mt-3 rounded-2xl border border-bz-line bg-white px-6 pb-2.5 pt-5 text-[14px] font-medium text-ink-soft" suppressHydrationWarning>{today || "\u00a0"}</p>
            </div>
          </div>

          {needsSetup && (
            <div role="alert" className="mb-6 rounded-xl border border-[#f0d9a6] bg-[#fff8e6] px-5 py-4 text-[14.5px] leading-6 text-[#7a4a00]">
              <p className="font-semibold">One-time database update needed</p>
              <p>Open Supabase → SQL Editor, paste and run <code className="rounded bg-white/70 px-1.5 py-0.5">supabase/005_admin_dashboard_v2.sql</code>, then refresh this page. (It adds coupons, inquiries, abandoned carts, product tags and Shiprocket fields. Nothing is deleted.)</p>
            </div>
          )}
          {error && !SETUP_HINT.test(error) && <p role="alert" className="mb-6 rounded-xl border border-[#f4c5c5] bg-[#fff1f1] px-5 py-3 text-[14.5px] text-[#c0262d]">{error}</p>}

          <View notify={notify} go={go} stats={stats} bump={bump} orderAction={orderAction} refreshStats={loadStats} />
        </div>
      </main>

      <div className="pointer-events-none fixed right-3 top-3 z-[300] flex w-[min(92vw,380px)] flex-col gap-2" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`pointer-events-auto rounded-lg border-l-4 bg-white px-4 py-3 shadow-lg ${t.kind === "cancel" || t.kind === "error" ? "border-[#c0262d]" : t.kind === "order" ? "border-bz-brown" : "border-ink"}`}>
            <div className="flex items-start justify-between gap-3">
              <p className="text-[14.5px] font-medium">{t.title}</p>
              <button type="button" onClick={() => setToasts((x) => x.filter((y) => y.id !== t.id))} aria-label="Dismiss" className="text-ink-muted">×</button>
            </div>
            {t.body && <p className="mt-0.5 text-[13.5px] text-ink-soft">{t.body}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
