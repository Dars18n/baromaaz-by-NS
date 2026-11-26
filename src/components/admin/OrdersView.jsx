"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { formatPrice } from "@/lib/format";
import { SITE } from "@/lib/site";
import { Icon } from "./AdminIcons";
import { api } from "./api";
import { Card, CardHead, CopyEmailsButton, CopyIcon, EmptyRow, Loading, Modal, PAGE, ShowMore, TIME_OPTIONS, btn, field, fieldSm, fmtDate, fmtDateTime, fmtTime, inRange, matches, td, th } from "./ui";

// ───────── status helpers ─────────
const COUNTS_AS_SALE = ["confirmed", "paid", "packed", "shipped", "delivered"];
const SELECT_KEY = { confirmed: "new", paid: "new", packed: "packed", shipped: "shipped", delivered: "delivered", cancelled: "cancelled", refunded: "refunded", pending: "pending" };
const STATUS_TEXT = { pending: "text-ink-muted", confirmed: "text-ink", paid: "text-ink", packed: "text-[#a15c00]", shipped: "text-[#1d4ed8]", delivered: "text-[#1f7a3d]", cancelled: "text-[#c0262d]", refunded: "text-[#c0262d]" };
const STATUS_FILTERS = [
  ["all", "All Order Statuses"], ["new", "New / Confirmed"], ["pending", "Awaiting Payment"], ["packed", "Processing"],
  ["shipped", "Shipped"], ["delivered", "Delivered"], ["cancelled", "Cancelled"], ["refunded", "Refunded"],
];
const statusMatch = (o, f) => f === "all" || SELECT_KEY[o.status] === f;
const itemCount = (o) => o.order_items.reduce((s, i) => s + i.qty, 0);
const refundDue = (o) => o.status === "cancelled" && o.payment_method === "online" && Boolean(o.paid_at);

function statusOptions(o) {
  if (o.status === "pending") return [["pending", "Awaiting payment"]];
  if (o.status === "refunded") return [["refunded", "Refunded"]];
  if (o.status === "cancelled") return [["cancelled", "Mark Cancelled"], ...(refundDue(o) ? [["refunded", "Mark Refunded"]] : [])];
  return [["new", "Mark New"], ["packed", "Mark Processing"], ["shipped", "Mark Shipped"], ["delivered", "Mark Delivered"], ["cancelled", "Mark Cancelled"]];
}

// ───────── invoice (opens the browser's print dialog) ─────────
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export function printInvoice(o) {
  const w = window.open("", "_blank", "width=820,height=960");
  if (!w) return false;
  const rows = o.order_items.map((i) => `<tr><td>${esc(i.name)}</td><td>${esc(i.size)}</td><td class="r">${i.qty}</td><td class="r">${formatPrice(i.price)}</td><td class="r">${formatPrice(i.price * i.qty)}</td></tr>`).join("");
  const cod = o.payment_method === "cod";
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Invoice ${esc(o.order_number)}</title>
<style>body{font:14px/1.5 -apple-system,Segoe UI,Arial,sans-serif;color:#1f1a17;margin:40px}h1{font:600 30px Georgia,serif;letter-spacing:.06em;margin:0}
.muted{color:#6b5e55}.top{display:flex;justify-content:space-between;gap:24px;border-bottom:2px solid #1f1a17;padding-bottom:16px}
table{width:100%;border-collapse:collapse;margin-top:24px}th{text-align:left;border-bottom:1px solid #1f1a17;padding:8px 6px;font-size:12px;text-transform:uppercase;letter-spacing:.06em}
td{padding:9px 6px;border-bottom:1px solid #e8e0d6}.r{text-align:right}.tot td{border:0;padding:3px 6px}.grand td{font-weight:700;font-size:16px;border-top:2px solid #1f1a17;padding-top:10px}
.cols{display:flex;gap:40px;margin-top:22px}.cols>div{flex:1}h3{font-size:12px;text-transform:uppercase;letter-spacing:.08em;margin:0 0 6px}
@media print{body{margin:18px}}</style></head><body onload="window.print()">
<div class="top"><div><h1>BAROMAAZ</h1><div class="muted">${esc(SITE.tagline)}<br>${esc(SITE.address.line1)}, ${esc(SITE.address.line2)}<br>${esc(SITE.address.city)} ${esc(SITE.address.pincode)} · ${esc(SITE.email)} · ${esc(SITE.phone)}</div></div>
<div style="text-align:right"><b style="font-size:18px">INVOICE</b><br>${esc(o.order_number)}<br><span class="muted">${esc(fmtDate(o.created_at))}</span></div></div>
<div class="cols"><div><h3>Bill / ship to</h3>${esc(o.customer_name)}<br>${esc(o.address)}${o.landmark ? `, near ${esc(o.landmark)}` : ""}<br>${esc(o.city)}, ${esc(o.state)} ${esc(o.pincode)}<br>${esc(o.customer_phone)}${o.customer_email ? `<br>${esc(o.customer_email)}` : ""}</div>
<div><h3>Payment</h3>${cod ? "Cash on Delivery" : o.paid_at ? "Paid online (Razorpay)" : "Online — not paid"}${o.razorpay_payment_id ? `<br><span class="muted">${esc(o.razorpay_payment_id)}</span>` : ""}</div></div>
<table><tr><th>Item</th><th>Size</th><th class="r">Qty</th><th class="r">Price</th><th class="r">Amount</th></tr>${rows}</table>
<table class="tot" style="width:46%;margin-left:auto"><tr><td>Items</td><td class="r">${formatPrice(o.subtotal)}</td></tr>
${o.discount ? `<tr><td>Coupon ${esc(o.coupon_code)}</td><td class="r">−${formatPrice(o.discount)}</td></tr>` : ""}
<tr><td>Shipping</td><td class="r">${o.shipping ? formatPrice(o.shipping) : "Free"}</td></tr>
${o.cod_fee ? `<tr><td>COD handling</td><td class="r">${formatPrice(o.cod_fee)}</td></tr>` : ""}
<tr class="grand"><td>Total${cod ? " (to collect)" : ""}</td><td class="r">${formatPrice(o.total)}</td></tr></table>
<p class="muted" style="margin-top:36px;text-align:center">Thank you for shopping with Baromaaz.</p></body></html>`);
  w.document.close();
  return true;
}

// ───────── dialogs ─────────
function CancelModal({ order: o, onClose, onAction, notify }) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const submit = async () => {
    setBusy(true);
    setErr("");
    try { await onAction({ action: "cancel", id: o.id, reason }); onClose(); }
    catch (e) { setErr(e.message); setBusy(false); }
  };
  return (
    <Modal title={`Cancel ${o.order_number}`} onClose={onClose} footer={<>
      <button type="button" onClick={onClose} className={btn.tiny}>Keep order</button>
      <button type="button" disabled={busy || reason.trim().length < 3} onClick={submit} className="inline-flex min-h-[40px] items-center rounded-xl bg-[#c0262d] px-5 text-[14px] font-semibold text-white hover:bg-[#a31f25] disabled:opacity-50">{busy ? "Cancelling…" : "Confirm cancellation"}</button>
    </>}>
    <p className="text-[14.5px] leading-6 text-ink-soft">Stock for this order goes back on the shop. The customer is <b>not</b> notified automatically — message them on WhatsApp.</p>
    {o.payment_method === "online" && o.paid_at && <p className="mt-3 rounded-lg bg-[#fff8e6] px-4 py-3 text-[14px] text-[#7a4a00]">This order was paid online ({formatPrice(o.total)}). After cancelling, refund it in the Razorpay dashboard and choose “Mark Refunded”.</p>}
    <label htmlFor="cancel-reason" className="mt-4 block text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-soft">Reason for cancelling</label>
    <textarea id="cancel-reason" rows={3} autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Size out of stock" className={`${field} mt-1.5 h-auto py-3`} />
    {err && <p role="alert" className="mt-3 text-[14px] text-[#c0262d]">{err}</p>}
  </Modal>
);
}

function RecoverModal({ onClose, notify, onDone }) {
  const [id, setId] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const r = await api("/api/admin/razorpay", { method: "POST", body: { action: "recover", paymentId: id } });
      setResult({ ok: true, text: r.message });
      onDone();
    } catch (err) {
      setResult({ ok: false, text: err.message });
    }
    setBusy(false);
  };
  return (
    <Modal title="Recover Payment by ID" onClose={onClose}>
      <form onSubmit={submit}>
        <p className="text-[14.5px] leading-6 text-ink-soft">A customer paid on Razorpay but their order still shows <b>pending</b>? Paste the payment ID from the Razorpay dashboard or their payment SMS. If the money was received, the order is marked paid and stock is reduced.</p>
        <label htmlFor="rz-id" className="mt-4 block text-[13px] font-semibold uppercase tracking-[0.08em] text-ink-soft">Razorpay payment ID</label>
        <input id="rz-id" autoFocus value={id} onChange={(e) => setId(e.target.value.trim())} placeholder="pay_XXXXXXXXXXXXXX" className={`${field} mt-1.5 font-mono`} />
        {result && <p role="status" className={`mt-4 rounded-lg px-4 py-3 text-[14px] ${result.ok ? "bg-[#e5f4ea] text-[#1f7a3d]" : "bg-[#fff1f1] text-[#c0262d]"}`}>{result.text}</p>}
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={onClose} className={btn.tiny}>Close</button>
          <button type="submit" disabled={busy || id.length < 8} className={btn.blue}>{busy ? "Checking Razorpay…" : "Recover payment"}</button>
        </div>
      </form>
    </Modal>
  );
}

function ShiprocketLine({ o, enabled, notify, onChanged }) {
  const [busy, setBusy] = useState(false);
  if (!COUNTS_AS_SALE.includes(o.status)) return null;
  const push = async () => {
    setBusy(true);
    try {
      const r = await api("/api/admin/shiprocket", { method: "POST", body: { id: o.id } });
      notify(r.awb ? `Sent to Shiprocket — AWB ${r.awb}` : "Sent to Shiprocket");
    } catch (e) {
      notify(`Shiprocket: ${e.message}`, "error");
    }
    setBusy(false);
    onChanged();
  };
  if (o.shiprocket_status === "success")
    return <span className="mt-1.5 inline-flex items-center gap-1 text-[13px] font-medium text-[#1f7a3d]" title={o.shiprocket_awb ? `AWB ${o.shiprocket_awb}` : "Sent to Shiprocket"}><Icon name="check" size={14} strokeWidth={2.4} /> Shiprocket</span>;
  if (o.shiprocket_status === "failed")
    return <button type="button" disabled={busy} onClick={push} title={`${o.shiprocket_error || "Failed"} — click to retry`} className="mt-1.5 inline-flex items-center gap-1 text-[13px] font-medium text-[#c0262d] hover:underline disabled:opacity-60"><Icon name="alert" size={14} filled strokeWidth={1.2} /> {busy ? "Retrying…" : "Shiprocket Failed"}</button>;
  return enabled ? <button type="button" disabled={busy} onClick={push} className="mt-1.5 text-[13px] font-medium text-ink-muted underline underline-offset-4 hover:text-bz-brown disabled:opacity-60">{busy ? "Sending…" : "Push to Shiprocket"}</button> : null;
}

function OrderModal({ order: o, onClose, onAction, notify, shiprocket, onChanged, onCancel }) {
  const [tracking, setTracking] = useState(o.tracking_url || "");
  const [busy, setBusy] = useState(false);
  const saveTracking = async () => {
    setBusy(true);
    try { await onAction({ action: "tracking", id: o.id, trackingUrl: tracking }); notify("Tracking link saved"); } catch (e) { notify(e.message, "error"); }
    setBusy(false);
  };
  const canCancel = ["pending", "confirmed", "paid", "packed"].includes(o.status);
  return (
    <Modal wide title={o.order_number} onClose={onClose} footer={<>
      {canCancel && <button type="button" onClick={() => onCancel(o)} className={`${btn.tinyRed} mr-auto`}>Cancel this order</button>}
      <button type="button" onClick={() => { if (!printInvoice(o)) notify("Allow pop-ups to print the invoice.", "error"); }} className={btn.tiny}><Icon name="printer" size={16} /> Print invoice</button>
      <button type="button" onClick={onClose} className={btn.brown}>Close</button>
    </>}>
      <div className="grid gap-7 md:grid-cols-2">
        <div>
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft">Items</p>
          <ul className="mt-2 space-y-1.5 text-[14.5px]">
            {o.order_items.map((i, n) => <li key={n} className="flex justify-between gap-3"><span>{i.name} · {i.size} · Qty {i.qty}</span><span>{formatPrice(i.price * i.qty)}</span></li>)}
          </ul>
          <dl className="mt-4 space-y-1 border-t border-bz-line pt-3 text-[14.5px]">
            <div className="flex justify-between"><dt className="text-ink-muted">Items</dt><dd>{formatPrice(o.subtotal)}</dd></div>
            {o.discount > 0 && <div className="flex justify-between"><dt className="text-ink-muted">Coupon {o.coupon_code}</dt><dd>−{formatPrice(o.discount)}</dd></div>}
            <div className="flex justify-between"><dt className="text-ink-muted">Shipping</dt><dd>{o.shipping ? formatPrice(o.shipping) : "Free"}</dd></div>
            {o.cod_fee > 0 && <div className="flex justify-between"><dt className="text-ink-muted">COD handling</dt><dd>{formatPrice(o.cod_fee)}</dd></div>}
            <div className="flex justify-between pt-1 text-[16px] font-semibold"><dt>Total</dt><dd>{formatPrice(o.total)}</dd></div>
          </dl>
          <p className="mt-2 text-[13.5px] text-ink-muted">{o.payment_method === "cod" ? "Cash on delivery — collect the total in cash." : o.paid_at ? `Paid online ${fmtDateTime(o.paid_at)}${o.razorpay_payment_id ? ` · ${o.razorpay_payment_id}` : ""}` : "Online payment — not paid yet."}</p>
        </div>
        <div className="text-[14.5px]">
          <p className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft">Deliver to</p>
          <p className="mt-2 font-medium">{o.customer_name}</p>
          <p>{o.address}{o.landmark ? `, near ${o.landmark}` : ""}</p>
          <p>{o.city}, {o.state} {o.pincode}</p>
          <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
            <a href={`tel:+91${o.customer_phone}`} className="text-bz-brown underline underline-offset-4">{o.customer_phone}</a>
            <a href={`https://wa.me/91${o.customer_phone}`} target="_blank" rel="noopener noreferrer" className="text-bz-brown underline underline-offset-4">WhatsApp</a>
            {o.customer_email && <a href={`mailto:${o.customer_email}`} className="break-all text-bz-brown underline underline-offset-4">{o.customer_email}</a>}
          </p>
          <p className="mt-3 text-ink-muted">Placed {fmtDateTime(o.created_at)}</p>

          {o.cancelled_at && (
            <div className="mt-4 rounded-lg border-l-4 border-[#c0262d] bg-[#fff1f1] px-4 py-3">
              <p className="font-semibold text-[#c0262d]">Cancelled by {o.cancelled_by === "customer" ? "the customer" : "you"} · {fmtDateTime(o.cancelled_at)}</p>
              <p className="mt-1"><span className="text-ink-muted">Reason:</span> {o.cancel_reason || "No reason given"}</p>
              {refundDue(o) && <p className="mt-2 font-medium">Refund due: {formatPrice(o.total)} (Razorpay payment {o.razorpay_payment_id || "—"}). Refund it in the Razorpay dashboard, then choose “Mark Refunded”.</p>}
            </div>
          )}

          {COUNTS_AS_SALE.includes(o.status) && (
            <div className="mt-5">
              <label htmlFor="trk" className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-soft">Tracking link</label>
              <div className="mt-1.5 flex gap-2">
                <input id="trk" value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="https://…" className={`${fieldSm} min-w-0 flex-1`} />
                <button type="button" disabled={busy || tracking === (o.tracking_url || "")} onClick={saveTracking} className={btn.tiny}>Save</button>
              </div>
              <p className="mt-3 text-[13.5px] text-ink-muted">
                Shiprocket: {o.shiprocket_status === "success" ? <b className="text-[#1f7a3d]">sent{o.shiprocket_awb ? ` · AWB ${o.shiprocket_awb}` : ""}</b> : o.shiprocket_status === "failed" ? <b className="text-[#c0262d]">failed — {o.shiprocket_error || "unknown error"}</b> : "not sent yet"}
              </p>
              <ShiprocketLine o={o} enabled={shiprocket} notify={notify} onChanged={onChanged} />
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}

// ───────── the orders table (also used on the Overview page) ─────────
export function OrderTable({ orders, onAction, notify, shiprocket, onChanged, limit = Infinity }) {
  const [open, setOpen] = useState(null); // order id shown in the details dialog
  const [cancelling, setCancelling] = useState(null);
  const [busyId, setBusyId] = useState("");
  const current = orders.find((o) => o.id === open);

  const openOrder = (o) => {
    setOpen(o.id);
    const isNew = o.admin_seen === false && ["confirmed", "paid"].includes(o.status);
    if (isNew) onAction({ action: "seen", id: o.id }).catch(() => {});
    if (o.cancelled_at && o.cancel_seen === false) onAction({ action: "cancel_seen", id: o.id }).catch(() => {});
  };

  const change = async (o, value) => {
    if (value === "cancelled") return setCancelling(o);
    setBusyId(o.id);
    try {
      await onAction({ action: "status", id: o.id, status: value });
      notify(value === "refunded" ? "Marked as refunded" : "Order updated");
    } catch (e) {
      notify(e.message, "error");
    }
    setBusyId("");
  };

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1180px] border-collapse">
          <thead className="bg-bz-mist">
            <tr>
              <th className={th}>Order ID</th><th className={th}>Date</th><th className={th}>Customer<br />Info</th><th className={th}>Shipping Destination</th>
              <th className={th}>Items<br />Ordered</th><th className={th}>Payment<br />Mode</th><th className={th}>Status &amp;<br />Transition</th><th className={`${th} text-right`}>Total</th>
            </tr>
          </thead>
          <tbody>
            {orders.slice(0, limit).map((o) => {
              const isNew = o.admin_seen === false && ["confirmed", "paid"].includes(o.status);
              return (
                <tr key={o.id} className={`border-t border-bz-line ${isNew ? "bg-[#fffaf4]" : ""}`}>
                  <td className={td}>
                    <button type="button" onClick={() => openOrder(o)} title="View order details" className="max-w-[150px] break-all rounded-md bg-[#f6f3ef] px-3 py-2.5 text-left font-mono text-[13px] leading-snug text-ink-soft transition hover:bg-bz-peach hover:text-bz-brown">{o.order_number}</button>
                  </td>
                  <td className={td}>
                    <p className="whitespace-nowrap font-medium">{fmtDate(o.created_at)}</p>
                    <p className="mt-0.5 text-[13px] text-ink-muted">{fmtTime(o.created_at)}</p>
                    {isNew && <span className="mt-1 inline-block rounded bg-bz-brown px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white">New</span>}
                  </td>
                  <td className={td}>
                    <p className="font-semibold">{o.customer_name}</p>
                    {o.customer_email && <p className="mt-0.5 flex max-w-[170px] items-start gap-1 text-[13px] text-ink-muted"><span className="break-all">{o.customer_email}</span><CopyIcon text={o.customer_email} notify={notify} label="Email copied" /></p>}
                    <p className="mt-1 flex items-center gap-1.5 text-[13px] text-ink-muted"><Icon name="phone" size={14} className="text-[#d6336c]" filled strokeWidth={1.2} />{o.customer_phone}</p>
                  </td>
                  <td className={td}>
                    <p className="max-w-[230px] truncate font-medium" title={o.address}>{o.address}</p>
                    <p className="mt-0.5 max-w-[230px] truncate text-[13px] text-ink-muted" title={`${o.city}, ${o.state}, ${o.pincode}`}>{o.city}, {o.state}, {o.pincode}</p>
                  </td>
                  <td className={td}>
                    <span className="inline-block rounded-lg bg-[#f1eeea] px-3 py-1.5 text-[13.5px] font-medium text-ink-soft" title={o.order_items.map((i) => `${i.name} (${i.size}) ×${i.qty}`).join("\n")}>{itemCount(o)} {itemCount(o) === 1 ? "item" : "items"}</span>
                  </td>
                  <td className={td}>
                    {o.payment_method === "cod"
                      ? <span className="inline-block rounded-full bg-[#fff2d3] px-3.5 py-1 text-[13px] font-bold text-[#a15c00]">COD</span>
                      : <span className={`inline-block rounded-full px-3.5 py-1 text-[13px] font-bold ${o.paid_at ? "bg-[#e5f4ea] text-[#1f7a3d]" : "bg-[#efece8] text-ink-soft"}`}>{o.paid_at ? "ONLINE" : "UNPAID"}</span>}
                  </td>
                  <td className={td}>
                    <p className={`mb-1.5 text-center text-[14px] font-medium ${STATUS_TEXT[o.status] || ""}`}>{o.status}</p>
                    <select value={SELECT_KEY[o.status] || ""} disabled={busyId === o.id || statusOptions(o).length < 2 && o.status !== "cancelled"} onChange={(e) => change(o, e.target.value)} aria-label={`Change status of ${o.order_number}`} className="h-10 w-full min-w-[150px] rounded-lg border border-[#d9d1c8] bg-white px-3 text-[14px] font-medium text-ink focus:border-bz-brown focus:outline-none disabled:bg-bz-mist disabled:text-ink-muted">
                      {statusOptions(o).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                    {o.status === "cancelled" && <p className="mt-1.5 max-w-[190px] text-[12.5px] leading-snug text-[#c0262d]" title={o.cancel_reason || ""}>{o.cancel_reason ? `Reason: ${o.cancel_reason.length > 60 ? `${o.cancel_reason.slice(0, 60)}…` : o.cancel_reason}` : "No reason given"}</p>}
                    {refundDue(o) && <p className="mt-1 text-[12.5px] font-medium text-[#a15c00]">Refund due</p>}
                    <ShiprocketLine o={o} enabled={shiprocket} notify={notify} onChanged={onChanged} />
                  </td>
                  <td className={`${td} text-right text-[16px] font-bold`}>
                    {formatPrice(o.total)}
                    {o.discount > 0 && <p className="mt-0.5 text-[12px] font-medium text-ink-muted">{o.coupon_code} −{formatPrice(o.discount)}</p>}
                  </td>
                </tr>
              );
            })}
            {!orders.length && <EmptyRow colSpan={8}>No orders here yet — new orders appear automatically.</EmptyRow>}
          </tbody>
        </table>
      </div>

      {current && <OrderModal order={current} onClose={() => setOpen(null)} onAction={onAction} notify={notify} shiprocket={shiprocket} onChanged={onChanged} onCancel={(o) => { setOpen(null); setCancelling(o); }} />}
      {cancelling && <CancelModal order={cancelling} onClose={() => setCancelling(null)} onAction={onAction} notify={notify} />}
    </>
  );
}

// ───────── the Orders page ─────────
export default function OrdersView({ notify, orderAction, bump, stats, refreshStats }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [f, setF] = useState({ q: "", status: "all", pay: "all", time: "all" });
  const [shown, setShown] = useState(PAGE);
  const [syncing, setSyncing] = useState(false);
  const [recover, setRecover] = useState(false);
  const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); setShown(PAGE); };

  const load = useCallback(async () => {
    try { setData(await api("/api/admin/orders")); setError(""); } catch (e) { if (e.message !== "Signed out") setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load, bump]);

  const orders = data?.orders || [];
  const list = useMemo(() => orders.filter((o) =>
    statusMatch(o, f.status) &&
    (f.pay === "all" || o.payment_method === f.pay) &&
    inRange(o.created_at, f.time) &&
    matches(f.q, o.order_number, o.customer_name, o.customer_email, o.customer_phone, o.city, o.razorpay_payment_id)
  ), [orders, f]);
  const newCount = stats?.counts?.newOrders || 0;

  const sync = async () => {
    setSyncing(true);
    try {
      const r = await api("/api/admin/razorpay", { method: "POST", body: { action: "sync" } });
      notify(r.message);
      await load();
      await refreshStats();
    } catch (e) {
      notify(e.message, "error");
    }
    setSyncing(false);
  };
  const changed = async () => { await load(); await refreshStats(); };

  if (error && !data) return <p role="alert" className="text-[15px] text-[#c0262d]">{error}</p>;

  return (
    <Card>
      <CardHead title="All Orders Management" count={orders.length} subtitle="Filter, search, change order status, print invoices, or push to Shiprocket.">
        <button type="button" onClick={sync} disabled={syncing} className={btn.gray}><Icon name="zap" size={17} /> {syncing ? "Syncing…" : "Auto Sync Razorpay"}</button>
        <button type="button" onClick={() => setRecover(true)} className={btn.blue}><Icon name="search" size={17} /> Recover Payment by ID</button>
      </CardHead>

      <div className="mx-6 mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-bz-line bg-white p-3">
        <div className="relative min-w-[220px] flex-1 sm:max-w-[300px]">
          <Icon name="search" size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#d6336c]" />
          <input value={f.q} onChange={set("q")} placeholder="Search Order ID, Customer, Email…" aria-label="Search orders" className={`${fieldSm} w-full pl-10`} />
        </div>
        <select value={f.status} onChange={set("status")} aria-label="Filter by order status" className={fieldSm}>{STATUS_FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select value={f.pay} onChange={set("pay")} aria-label="Filter by payment mode" className={fieldSm}><option value="all">All Payment Modes</option><option value="cod">COD</option><option value="online">Online</option></select>
        <select value={f.time} onChange={set("time")} aria-label="Filter by date" className={fieldSm}>{TIME_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <div className="ml-auto flex flex-wrap items-center gap-3">
          {newCount > 0 && <button type="button" onClick={() => orderAction({ action: "seen_all" })} className="text-[13px] font-medium text-bz-brown underline underline-offset-4">Mark {newCount} new as seen</button>}
          <CopyEmailsButton emails={list.map((o) => o.customer_email)} notify={notify} />
        </div>
      </div>

      <div className="mt-6 border-t border-bz-line">
        {!data ? <Loading>Loading orders…</Loading> : (
          <>
            <OrderTable orders={list} limit={shown} onAction={orderAction} notify={notify} shiprocket={data.shiprocketConfigured} onChanged={changed} />
            <ShowMore shown={shown} total={list.length} onMore={() => setShown((n) => n + PAGE)} />
          </>
        )}
      </div>

      {recover && <RecoverModal onClose={() => setRecover(false)} notify={notify} onDone={changed} />}
    </Card>
  );
}
