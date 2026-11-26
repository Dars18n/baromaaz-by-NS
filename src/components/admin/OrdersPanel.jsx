"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { formatPrice } from "@/lib/format";
import { api } from "./api";
import OrderCard from "./OrderCard";
import { Card, CopyButton, Empty, GhostBtn, Icon, PageHead, STATUS_LABEL, STATUS_OPTIONS, copyText, dateOnly, field, statusToOption, timeOnly } from "./ui";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// Opens a printable invoice for one order in a new tab.
export function printInvoice(o) {
  const w = window.open("", "_blank");
  if (!w) return;
  const rows = (o.order_items || []).map((i) => `<tr><td>${esc(i.name)}</td><td>${esc(i.size)}</td><td>${i.qty}</td><td style="text-align:right">${formatPrice(i.price)}</td><td style="text-align:right">${formatPrice(i.price * i.qty)}</td></tr>`).join("");
  w.document.write(`<!doctype html><title>Invoice ${esc(o.order_number)}</title><style>body{font:14px/1.5 system-ui,sans-serif;max-width:720px;margin:32px auto;color:#1a1410}table{width:100%;border-collapse:collapse;margin-top:16px}td,th{border-bottom:1px solid #ddd;padding:8px;text-align:left}h1{font-size:22px;margin:0}.r{text-align:right}</style>
  <h1>Baromaaz</h1><p>Invoice / Order <b>${esc(o.order_number)}</b><br>${esc(new Date(o.created_at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" }))}</p>
  <p><b>Bill to</b><br>${esc(o.customer_name)}<br>${esc(o.customer_phone)}${o.customer_email ? `<br>${esc(o.customer_email)}` : ""}<br>${esc(o.address)}${o.landmark ? `, near ${esc(o.landmark)}` : ""}<br>${esc(o.city)}, ${esc(o.state)} ${esc(o.pincode)}</p>
  <table><tr><th>Item</th><th>Size</th><th>Qty</th><th class="r">Price</th><th class="r">Amount</th></tr>${rows}</table>
  <p class="r">${o.subtotal != null ? `Subtotal: ${formatPrice(o.subtotal)}<br>` : ""}${o.discount ? `Discount${o.coupon_code ? ` (${esc(o.coupon_code)})` : ""}: −${formatPrice(o.discount)}<br>` : ""}${o.shipping != null ? `Shipping: ${o.shipping ? formatPrice(o.shipping) : "Free"}<br>` : ""}${o.cod_fee ? `COD handling: ${formatPrice(o.cod_fee)}<br>` : ""}<b>Total: ${formatPrice(o.total)}</b><br>${o.payment_method === "cod" ? "Cash on delivery" : "Paid online"}</p>
  <script>window.onload=()=>window.print()</script>`);
  w.document.close();
}

function Modal({ title, onClose, children }) {
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[200] flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:p-10" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between"><h2 className="text-[20px] font-semibold">{title}</h2><button onClick={onClose} aria-label="Close" className="text-2xl leading-none text-[#7a7168]">×</button></div>
        {children}
      </div>
    </div>
  );
}

// The orders table used on both Overview ("Recent Orders") and the Orders screen.
export function OrderTable({ orders, notify, onChanged }) {
  const [busy, setBusy] = useState("");
  const [open, setOpen] = useState(null); // order shown in the details window
  const patch = async (body, ok) => {
    setBusy(body.id);
    try { await api("/api/admin/orders", { method: "PATCH", body }); if (ok) notify(ok); await onChanged?.(); }
    catch (e) { notify(e.message, "error"); }
    finally { setBusy(""); }
  };
  const setStatus = (o, status) => {
    if (!status) return;
    const body = { action: "set_status", id: o.id, status };
    if (status === "cancelled") { const r = window.prompt(`Why is order ${o.order_number} being cancelled?`); if (!r) return; body.reason = r; }
    if (status === "shipped") { const t = window.prompt("Tracking link (optional — leave empty to skip):"); if (t === null) return; if (t.trim()) body.trackingUrl = t.trim(); }
    patch(body, "Order updated");
  };
  if (!orders.length) return <Empty>No orders match.</Empty>;
  const th = "px-4 py-4 text-left text-[13px] font-semibold uppercase tracking-wide text-[#4a423c]";
  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1080px] border-t border-black/[0.06] text-[15px]">
          <thead className="bg-[#fafafa]"><tr><th className={th}>Order ID</th><th className={th}>Date</th><th className={th}>Customer Info</th><th className={th}>Shipping Destination</th><th className={th}>Items Ordered</th><th className={th}>Payment Mode</th><th className={th}>Status &amp; Transition</th><th className={`${th} text-right`}>Total</th></tr></thead>
          <tbody>
            {orders.map((o) => {
              const n = (o.order_items || []).reduce((s, i) => s + (i.qty || 1), 0);
              return (
                <tr key={o.id} className="border-t border-black/[0.06] align-middle">
                  <td className="px-4 py-5">
                    <div className="inline-block rounded-lg bg-[#f2f2f3] px-3 py-3 font-mono text-[13px] text-[#4a423c]">{o.order_number.includes("-") ? <>{o.order_number.split("-")[0]}-<br />{o.order_number.split("-").slice(1).join("-")}</> : o.order_number}</div>
                    <div className="mt-1.5 flex gap-3 text-[12px]"><button onClick={() => setOpen(o)} className="text-[#1565c0] underline underline-offset-2">Details</button>{o.address && <button onClick={() => (o.subtotal != null ? printInvoice(o) : api(`/api/admin/orders?filter=all&q=${encodeURIComponent(o.order_number)}`).then((d) => d.orders[0] && printInvoice(d.orders[0])))} className="text-[#1565c0] underline underline-offset-2">Invoice</button>}</div>
                  </td>
                  <td className="px-4 py-5"><p className="text-[16px] font-medium">{dateOnly(o.created_at)}</p><p className="text-[#7a7168]">{timeOnly(o.created_at)}</p></td>
                  <td className="px-4 py-5">
                    <p className="font-semibold">{o.customer_name}</p>
                    {o.customer_email && <p className="flex items-start gap-1 break-all text-[#5d5650]">{o.customer_email}<CopyButton text={o.customer_email} notify={notify} what="Email copied" className="mt-1 shrink-0 text-[#1565c0]" /></p>}
                    <p className="flex items-center gap-1.5 text-[#5d5650]"><Icon name="phone" size={14} className="text-[#d63384]" />{o.customer_phone}</p>
                  </td>
                  <td className="px-4 py-5"><p className="font-medium">{o.address}</p><p className="text-[#7a7168]">{[o.city, o.state, o.pincode].filter(Boolean).join(", ")}</p></td>
                  <td className="px-4 py-5"><span className="rounded-lg bg-[#f2f2f3] px-3 py-2 text-[14px]">{n} item{n === 1 ? "" : "s"}</span></td>
                  <td className="px-4 py-5"><span className={`rounded-full px-3.5 py-1.5 text-[14px] font-semibold ${o.payment_method === "cod" ? "bg-[#fff0c2] text-[#8a5a00]" : "bg-[#e6f4ea] text-[#1e7a34]"}`}>{o.payment_method === "cod" ? "COD" : "ONLINE"}</span></td>
                  <td className="px-4 py-5">
                    <p className="mb-1.5 font-medium">{STATUS_LABEL[o.status] || o.status}</p>
                    <select value={statusToOption(o.status)} disabled={busy === o.id || o.status === "pending"} onChange={(e) => setStatus(o, e.target.value)} aria-label={`Change status of ${o.order_number}`} className="h-10 rounded-lg border border-black/10 bg-white px-2 text-[14px] disabled:opacity-60">
                      <option value="" disabled>{o.status === "pending" ? "Awaiting payment" : "Mark…"}</option>
                      {STATUS_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                    {o.status !== "pending" && !["cancelled", "refunded"].includes(o.status) && (
                      o.shiprocket_status === "pushed" ? <p className="mt-1.5 text-[13px] font-medium text-[#1e7a34]">✓ Shiprocket</p>
                      : o.shiprocket_status === "failed" ? <button onClick={() => patch({ action: "shiprocket", id: o.id }, "Sent to Shiprocket")} title={`${o.shiprocket_error || "Failed"} — click to retry`} className="mt-1.5 flex items-center gap-1 text-[13px] font-medium text-[#b3261e]"><Icon name="warn" size={14} />Shiprocket Failed <span className="underline">retry</span></button>
                      : <button onClick={() => patch({ action: "shiprocket", id: o.id }, "Sent to Shiprocket")} className="mt-1.5 text-[13px] font-medium text-[#1565c0] underline underline-offset-2">Push to Shiprocket</button>
                    )}
                  </td>
                  <td className="px-4 py-5 text-right text-[17px] font-semibold">{formatPrice(o.total)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {open && (
        <Modal title={`Order ${open.order_number}`} onClose={() => setOpen(null)}>
          <FullOrder id={open.id} number={open.order_number} onChanged={onChanged} />
        </Modal>
      )}
    </>
  );
}

// Loads the complete order (items, address, tracking, cancel) and shows the existing order card with all its actions.
function FullOrder({ id, number, onChanged }) {
  const [o, setO] = useState(null);
  const [err, setErr] = useState("");
  const load = useCallback(() => api(`/api/admin/orders?filter=all&q=${encodeURIComponent(number)}`).then((d) => setO(d.orders.find((x) => x.id === id) || null)).catch((e) => setErr(e.message)), [id, number]);
  useEffect(() => { load(); }, [load]);
  if (err) return <p className="text-[#b3261e]">{err}</p>;
  if (!o) return <p className="text-[#7a7168]">Loading…</p>;
  const act = async (body) => { await api("/api/admin/orders", { method: "PATCH", body }); await load(); await onChanged?.(); };
  return <ul><OrderCard order={o} onAction={act} defaultOpen /></ul>;
}

export default function OrdersPanel({ notify }) {
  const [orders, setOrders] = useState(null);
  const [err, setErr] = useState("");
  const [f, setF] = useState({ q: "", status: "", payment: "", range: "" });
  const [syncing, setSyncing] = useState(false);
  const [recover, setRecover] = useState(null); // null | { id, busy }

  const load = useCallback(async () => {
    const qs = new URLSearchParams({ filter: "all", hidePending: "0", ...Object.fromEntries(Object.entries(f).filter(([, v]) => v)) });
    try { const d = await api(`/api/admin/orders?${qs}`); setOrders(d.orders); setErr(""); } catch (e) { if (e.message !== "Signed out") setErr(e.message); }
  }, [f]);
  useEffect(() => { const t = setTimeout(load, f.q ? 300 : 0); return () => clearTimeout(t); }, [load, f.q]);
  useEffect(() => { const t = setInterval(load, 20000); return () => clearInterval(t); }, [load]);

  const emails = useMemo(() => [...new Set((orders || []).map((o) => o.customer_email).filter(Boolean))], [orders]);
  const sync = async () => {
    setSyncing(true);
    try { const r = await api("/api/admin/razorpay", { method: "POST", body: { action: "sync" } }); notify(r.fixed ? `Recovered ${r.fixed} paid order${r.fixed === 1 ? "" : "s"} from Razorpay` : `Checked ${r.checked} Razorpay payments — everything is already in sync`); await load(); }
    catch (e) { notify(e.message, "error"); } finally { setSyncing(false); }
  };
  const doRecover = async (e) => {
    e.preventDefault();
    setRecover((r) => ({ ...r, busy: true }));
    try {
      const r = await api("/api/admin/razorpay", { method: "POST", body: { action: "recover", paymentId: recover.id } });
      notify(r.result === "paid" ? `Payment of ${formatPrice(r.amount)} recovered — order marked paid` : "That payment was already linked to a paid order");
      setRecover(null); await load();
    } catch (er) { notify(er.message, "error"); setRecover((x) => ({ ...x, busy: false })); }
  };
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));

  return (
    <>
      <PageHead title="Orders" sub="Manage your orders with ease." />
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-4 p-6 pb-4">
          <div>
            <h2 className="font-serif text-[22px]">All Orders Management ({orders?.length ?? "…"})</h2>
            <p className="mt-1 text-[15px] text-[#5d5650]">Filter, search, change order status, print invoices, or push to Shiprocket.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button onClick={sync} disabled={syncing} className="inline-flex items-center gap-2 rounded-full bg-[#f0f0f1] px-5 py-3 text-[16px] font-semibold disabled:opacity-60"><Icon name="bolt" size={18} />{syncing ? "Syncing…" : "Auto Sync Razorpay"}</button>
            <button onClick={() => setRecover({ id: "", busy: false })} className="inline-flex items-center gap-2 rounded-xl bg-[#1d6fdc] px-5 py-3 text-[16px] font-semibold text-white"><Icon name="search" size={18} />Recover Payment by ID</button>
          </div>
        </div>
        <div className="mx-6 mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-black/[0.06] bg-[#fafafa] p-3">
          <div className="relative"><Icon name="search" size={16} className="absolute left-3 top-3.5 text-[#7a7168]" /><input value={f.q} onChange={set("q")} placeholder="Search Order ID, Customer, Email…" aria-label="Search orders" className={`${field} w-[300px] pl-9`} /></div>
          <select value={f.status} onChange={set("status")} aria-label="Order status" className={field}><option value="">All Order Statuses</option><option value="pending">Awaiting payment</option>{STATUS_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          <select value={f.payment} onChange={set("payment")} aria-label="Payment mode" className={field}><option value="">All Payment Modes</option><option value="cod">COD</option><option value="online">Online</option></select>
          <select value={f.range} onChange={set("range")} aria-label="Time" className={field}><option value="">All Time</option><option value="today">Today</option><option value="7d">Last 7 days</option><option value="30d">Last 30 days</option></select>
          <button onClick={() => copyText(emails.join(", "), notify, "Emails copied")} className="ml-auto inline-flex items-center gap-2 rounded-xl border border-[#b9dfc4] bg-[#eefaf1] px-4 py-2.5 text-[14px] font-medium text-[#1e7a34]"><Icon name="copy" size={16} />Copy Filtered Emails ({emails.length})</button>
        </div>
        {err && <p role="alert" className="px-6 pb-4 text-[#b3261e]">{err}</p>}
        {orders === null ? <Empty>Loading orders…</Empty> : <OrderTable orders={orders} notify={notify} onChanged={load} />}
      </Card>
      {recover && (
        <Modal title="Recover payment by ID" onClose={() => setRecover(null)}>
          <form onSubmit={doRecover}>
            <p className="text-[15px] text-[#5d5650]">If a customer paid but the order never turned paid, paste the Razorpay payment ID from their receipt or your Razorpay dashboard. We&rsquo;ll check it with Razorpay and mark the order paid.</p>
            <input autoFocus required value={recover.id} onChange={(e) => setRecover({ ...recover, id: e.target.value })} placeholder="pay_AbCd1234…" className={`${field} mt-4 w-full font-mono`} />
            <div className="mt-5 flex gap-3"><button disabled={recover.busy} className="rounded-xl bg-[#1d6fdc] px-5 py-3 font-semibold text-white disabled:opacity-60">{recover.busy ? "Checking…" : "Recover payment"}</button><GhostBtn type="button" onClick={() => setRecover(null)}>Cancel</GhostBtn></div>
          </form>
        </Modal>
      )}
    </>
  );
}
