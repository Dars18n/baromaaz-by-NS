"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Img from "@/components/Img";
import { useStore } from "@/components/StoreProvider";
import { formatPrice } from "@/lib/format";

const CANCEL_REASONS = ["Changed my mind", "Ordered by mistake", "Found a better price elsewhere", "Want to change size or colour", "Delivery is taking too long", "Need to change the delivery address", "Other"];
const STEPS = ["Placed", "Packed", "Shipped", "Delivered"];
const STEP_OF = { pending: -1, confirmed: 0, paid: 0, packed: 1, shipped: 2, delivered: 3 };
const LABEL = {
  pending: "Waiting for payment",
  confirmed: "Order confirmed — pay on delivery",
  paid: "Order confirmed",
  packed: "Packed — getting ready to ship",
  shipped: "On its way",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Cancelled — refunded",
};
const PHONE_OF = (o) => o.address?.phone;

// Cancel form shown on an order until it is packed.
function CancelOrder({ order, onDone }) {
  const { updateOrder, notify } = useStore();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState(CANCEL_REASONS[0]);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/orders/cancel", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderNumber: order.id, phone: PHONE_OF(order), reason, details }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || data.message || "Could not cancel the order.");
      updateOrder(order.id, { status: "Cancelled" });
      notify("Your order has been cancelled");
      onDone?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!open) return <button type="button" onClick={() => setOpen(true)} className="text-xs uppercase tracking-[0.14em] underline underline-offset-4">Cancel order</button>;
  return (
    <form onSubmit={submit} className="mt-4 w-full max-w-md space-y-4 border border-ink/15 bg-white/70 p-4">
      <div>
        <label htmlFor={`cx-${order.id}`} className="label">Why are you cancelling?</label>
        <select id={`cx-${order.id}`} value={reason} onChange={(e) => setReason(e.target.value)} className="input">
          {CANCEL_REASONS.map((r) => <option key={r}>{r}</option>)}
        </select>
      </div>
      <div>
        <label htmlFor={`cd-${order.id}`} className="label">{reason === "Other" ? "Please tell us the reason" : "Anything else? (optional)"}</label>
        <textarea id={`cd-${order.id}`} rows={2} maxLength={300} required={reason === "Other"} value={details} onChange={(e) => setDetails(e.target.value)} className="input py-3" />
      </div>
      {error && <p role="alert" className="text-sm text-terracotta-dark">{error}</p>}
      <div className="flex items-center gap-4">
        <button type="submit" disabled={busy} className="btn-dark min-h-[44px]">{busy ? "Cancelling…" : "Cancel my order"}</button>
        <button type="button" onClick={() => setOpen(false)} className="text-sm underline">Keep order</button>
      </div>
      <p className="text-xs leading-5 text-ink-muted">Orders can be cancelled until they are packed. If you already paid online, we will refund you after the cancellation.</p>
    </form>
  );
}

// Lets a customer bring an order from another phone/computer into this list.
function FindOrder() {
  const { orders, addOrder, notify } = useStore();
  const [f, setF] = useState({ orderNumber: "", phone: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const number = f.orderNumber.trim().toUpperCase();
    if (orders.some((o) => o.id === number)) return notify("That order is already in your list");
    setBusy(true);
    try {
      const res = await fetch("/api/orders/status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orders: [{ orderNumber: number, phone: f.phone }], full: true }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not find that order.");
      const o = data.orders[number];
      addOrder({ id: number, date: o.date, items: o.items, total: o.total, shipping: o.shipping, codFee: o.codFee, method: o.method === "cod" ? "cod" : "online", address: o.address, status: LABEL[o.status] || o.status });
      setF({ orderNumber: "", phone: "" });
      notify("Order added to your list");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <details className="mt-10 border border-ink/10 bg-white/40 p-5">
      <summary className="cursor-pointer text-sm font-medium uppercase tracking-[0.14em]">Can&rsquo;t see an order? Find it</summary>
      <form onSubmit={submit} className="mt-5 grid max-w-xl gap-4 sm:grid-cols-2">
        <p className="text-sm leading-6 text-ink-soft sm:col-span-2">Placed it on another phone or computer? Enter the order number from your confirmation and the mobile number you used at checkout.</p>
        <div>
          <label htmlFor="fo-num" className="label">Order number</label>
          <input id="fo-num" required value={f.orderNumber} onChange={(e) => setF({ ...f, orderNumber: e.target.value })} className="input" placeholder="BRZ-XXXXXXXX" />
        </div>
        <div>
          <label htmlFor="fo-phone" className="label">Mobile number</label>
          <input id="fo-phone" required type="tel" inputMode="numeric" maxLength={10} pattern="[6-9][0-9]{9}" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, "") })} className="input" />
        </div>
        {error && <p role="alert" className="text-sm text-terracotta-dark sm:col-span-2">{error}</p>}
        <div className="sm:col-span-2"><button type="submit" disabled={busy} className="btn-dark">{busy ? "Searching…" : "Find my order"}</button></div>
      </form>
    </details>
  );
}

function Progress({ status }) {
  const at = STEP_OF[status];
  if (at === undefined || at < 0) return null;
  return (
    <ol className="mt-4 grid grid-cols-4 gap-1" aria-label="Order progress">
      {STEPS.map((s, i) => (
        <li key={s} className="text-center">
          <div className={`h-1.5 ${i <= at ? "bg-terracotta-dark" : "bg-ink/10"}`} />
          <p className={`mt-1.5 text-[11px] uppercase tracking-[0.12em] ${i <= at ? "text-ink" : "text-ink-muted"}`}>{s}</p>
        </li>
      ))}
    </ol>
  );
}

export default function MyOrders() {
  const { orders, ready } = useStore();
  const [live, setLive] = useState({}); // order number -> live status from the shop
  const [checked, setChecked] = useState(false);

  const refresh = useCallback(async () => {
    const real = orders.filter((o) => !o.demo && PHONE_OF(o)).map((o) => ({ orderNumber: o.id, phone: PHONE_OF(o) }));
    if (!real.length) return setChecked(true);
    try {
      const res = await fetch("/api/orders/status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orders: real }) });
      if (res.ok) setLive((await res.json()).orders || {});
    } catch {}
    setChecked(true);
  }, [orders]);

  useEffect(() => {
    if (!ready) return;
    refresh();
    const timer = setInterval(() => { if (!document.hidden) refresh(); }, 30000);
    return () => clearInterval(timer);
  }, [ready, refresh]);

  if (!ready) return <div className="min-h-[30vh]" />;

  return (
    <div>
      {!orders.length ? (
        <div className="bg-beige px-6 py-12 text-center">
          <p className="font-serif text-2xl">No orders yet</p>
          <p className="mx-auto mt-2 max-w-sm text-sm text-ink-soft">Orders you place will appear here as soon as they are confirmed.</p>
          <Link href="/drop" className="btn-dark mt-5">Shop this month&rsquo;s drop</Link>
        </div>
      ) : (
        <ul className="space-y-6">
          {orders.map((o) => {
            const l = live[o.id];
            const status = l?.status;
            const cancelled = status ? ["cancelled", "refunded"].includes(status) : /cancel/i.test(o.status || "");
            const delivered = status === "delivered" || (!status && /delivered/i.test(o.status || ""));
            const canCancel = !o.demo && (status ? ["pending", "confirmed", "paid"].includes(status) : !cancelled && !delivered && checked);
            const address = o.address || {};
            return (
              <li key={o.id} className="border border-ink/10 bg-white/50 p-5">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-medium">Order {o.id}</p>
                  <p className="text-sm text-ink-muted">{new Date(o.date).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}</p>
                </div>
                <p className={`mt-1 text-sm font-medium ${cancelled ? "text-[#b3261e]" : "text-terracotta-dark"}`}>{status ? LABEL[status] || status : o.status}</p>

                {status && <Progress status={status} />}

                {cancelled && (l?.cancelReason || l?.cancelledBy) && (
                  <p className="mt-3 text-sm text-ink-soft">
                    {l.cancelledBy === "customer" ? "You cancelled this order" : "This order was cancelled by Baromaaz"}{l.cancelReason ? ` — ${l.cancelReason}` : ""}.
                    {l.method === "online" && l.paid && status !== "refunded" ? " Your refund will be sent to the original payment method." : ""}
                  </p>
                )}
                {status === "shipped" && l?.trackingUrl && <p className="mt-3 text-sm"><a href={l.trackingUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">Track your parcel</a></p>}

                <ul className="mt-4 space-y-3">
                  {o.items.map((i, n) => (
                    <li key={`${i.slug || i.name}-${i.size}-${n}`} className="flex items-center gap-3 text-sm">
                      <div className="w-12 shrink-0 bg-beige">{i.image ? <Img src={i.image} alt={`${i.name} by Baromaaz`} className="aspect-[4/5] w-full object-cover" /> : <div className="aspect-[4/5] w-full" />}</div>
                      <span className="flex-1">{i.name} · Size {i.size} · Qty {i.qty}</span>
                      <span>{formatPrice(i.price * i.qty)}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-4 grid gap-4 border-t border-ink/10 pt-4 text-sm sm:grid-cols-2">
                  <div>
                    <p className="font-medium">Total {formatPrice(o.total)}</p>
                    <p className="text-ink-muted">{o.method === "cod" ? "Cash on delivery — keep this amount ready" : "Paid online"}</p>
                  </div>
                  {address.address && (
                    <div className="text-ink-soft">
                      <p className="font-medium text-ink">Delivering to</p>
                      <p>{address.name}</p>
                      <p>{address.address}, {address.city} {address.pincode}</p>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
                  {canCancel && <CancelOrder order={o} onDone={refresh} />}
                  {!o.demo && !cancelled && (
                    <Link href={`/account?tab=returns&order=${o.id}`} className="text-xs uppercase tracking-[0.14em] underline underline-offset-4">Return or exchange</Link>
                  )}
                  <a href={`https://wa.me/918690708691?text=${encodeURIComponent(`Hi Baromaaz! Question about order ${o.id}`)}`} target="_blank" rel="noopener noreferrer" className="text-xs uppercase tracking-[0.14em] underline underline-offset-4">Need help?</a>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <FindOrder />
    </div>
  );
}
