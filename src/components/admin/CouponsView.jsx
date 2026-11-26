"use client";

import { useCallback, useEffect, useState } from "react";
import { formatPrice } from "@/lib/format";
import { Icon } from "./AdminIcons";
import { api } from "./api";
import { Card, CardHead, ConfirmModal, EmptyRow, Loading, Pill, btn, field, fmtNumeric, td, th } from "./ui";

const BLANK = { code: "", type: "percentage", value: "", min: "", active: true };
const discountLabel = (c) => (c.discount_type === "percentage" ? `${c.discount_value}% OFF` : `${formatPrice(c.discount_value)} OFF`);

export default function CouponsView({ notify }) {
  const [coupons, setCoupons] = useState(null);
  const [error, setError] = useState("");
  const [f, setF] = useState(BLANK);
  const [busy, setBusy] = useState(false);
  const [test, setTest] = useState({ code: "", total: "1500", result: null, busy: false });
  const [deleting, setDeleting] = useState(null);
  const pct = f.type === "percentage";

  const load = useCallback(async () => {
    try { setCoupons((await api("/api/admin/coupons")).coupons); setError(""); } catch (e) { if (e.message !== "Signed out") setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api("/api/admin/coupons", { method: "POST", body: { code: f.code, discountType: f.type, discountValue: f.value, minOrder: f.min, active: f.active } });
      notify(`Coupon ${r.code} saved`);
      setF(BLANK);
      await load();
    } catch (err) { notify(err.message, "error"); }
    setBusy(false);
  };
  const toggle = async (c) => {
    try { await api("/api/admin/coupons", { method: "PATCH", body: { id: c.id, active: !c.is_active } }); notify(`${c.code} ${c.is_active ? "disabled" : "enabled"}`); await load(); }
    catch (err) { notify(err.message, "error"); }
  };
  const remove = async () => {
    try { await api(`/api/admin/coupons?id=${deleting.id}`, { method: "DELETE" }); notify("Coupon deleted"); setDeleting(null); await load(); }
    catch (err) { notify(err.message, "error"); setDeleting(null); }
  };
  const runTest = async (code = test.code, total = test.total) => {
    setTest((t) => ({ ...t, code, busy: true, result: null }));
    try {
      const r = await api("/api/admin/coupons", { method: "POST", body: { action: "test", code, cartTotal: total } });
      setTest((t) => ({ ...t, busy: false, result: r }));
    } catch (err) { setTest((t) => ({ ...t, busy: false, result: { ok: false, message: err.message } })); }
  };

  if (error && !coupons) return <p role="alert" className="text-[15px] text-[#c0262d]">{error}</p>;

  return (
    <Card>
      <CardHead title="Coupon Codes & Discounts" subtitle="Manage discount codes, enable/disable coupons, and test validations live.">
        <button type="button" onClick={load} className="inline-flex items-center gap-2 text-[15px] font-semibold text-bz-brown hover:underline"><Icon name="refresh" size={17} /> Refresh List</button>
      </CardHead>

      <div className="mx-6 mt-6 grid gap-5 lg:grid-cols-2">
        <form onSubmit={save} className="rounded-xl border border-bz-line bg-bz-mist p-6">
          <h3 className="flex items-center gap-2.5 font-sans text-[17px] font-semibold tracking-[-0.01em]"><Icon name="ticket" size={20} /> Create / Edit Coupon Code</h3>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <label className="block"><span className="text-[13.5px] font-semibold">Coupon Code *</span><input required minLength={3} maxLength={30} value={f.code} onChange={(e) => setF({ ...f, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "") })} placeholder="E.G. BAROMAAZ20" className={`${field} mt-1.5 font-mono uppercase`} /></label>
            <label className="block"><span className="text-[13.5px] font-semibold">Discount Type</span>
              <select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })} className={`${field} mt-1.5`}><option value="percentage">Percentage (%)</option><option value="flat">Flat Amount (₹)</option></select></label>
            <label className="block"><span className="text-[13.5px] font-semibold">Discount Value * ({pct ? "%" : "₹"})</span><input required type="number" inputMode="numeric" min="1" max={pct ? 90 : undefined} step="1" value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} placeholder={pct ? "e.g. 15 for 15%" : "e.g. 150 for ₹150 off"} className={`${field} mt-1.5`} /></label>
            <label className="block"><span className="text-[13.5px] font-semibold">Min Order (₹)</span><input type="number" inputMode="numeric" min="0" step="1" value={f.min} onChange={(e) => setF({ ...f, min: e.target.value })} placeholder="0 for no min" className={`${field} mt-1.5`} /></label>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2.5 text-[14px]"><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} className="h-4 w-4 accent-[#2563eb]" /> Active<br className="hidden" /> immediately</label>
            <button type="submit" disabled={busy} className={`${btn.brown} min-w-[220px] flex-1 !min-h-[46px] text-[15px]`}>{busy ? "Saving…" : "+ Add Coupon"}</button>
          </div>
        </form>

        <div className="rounded-xl border border-bz-line bg-bz-mist p-6">
          <h3 className="flex items-center gap-2.5 font-sans text-[17px] font-semibold tracking-[-0.01em]"><Icon name="check" size={20} className="text-bz-green" strokeWidth={2.2} /> Live Coupon Tester</h3>
          <p className="mt-3 text-[14px] text-ink-muted">Test how any coupon behaves with a specific cart amount in real-time.</p>
          <form onSubmit={(e) => { e.preventDefault(); runTest(); }} className="mt-4 flex flex-wrap items-end gap-3">
            <label className="block min-w-[150px] flex-[2]"><span className="text-[13.5px] font-semibold">Coupon Code</span><input value={test.code} onChange={(e) => setTest({ ...test, code: e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, "") })} placeholder="E.G. FIRST10" className={`${field} mt-1.5 font-mono uppercase`} /></label>
            <label className="block min-w-[110px] flex-1"><span className="text-[13.5px] font-semibold">Cart Total (₹)</span><input type="number" inputMode="numeric" min="0" value={test.total} onChange={(e) => setTest({ ...test, total: e.target.value })} className={`${field} mt-1.5`} /></label>
            <button type="submit" disabled={test.busy || !test.code} className={`${btn.brown} !min-h-[44px]`}>{test.busy ? "Testing…" : "Test Code"}</button>
          </form>
          {test.result && (
            <div role="status" className={`mt-5 rounded-lg px-4 py-3 text-[14.5px] ${test.result.ok ? (test.result.active === false ? "bg-[#fff8e6] text-[#7a4a00]" : "bg-[#e5f4ea] text-[#1f7a3d]") : "bg-[#fff1f1] text-[#c0262d]"}`}>
              <p className="font-medium">{test.result.message}</p>
              {test.result.ok && <p className="mt-1">Cart {formatPrice(test.total)} → customer pays <b>{formatPrice(test.result.finalTotal)}</b> for items{test.result.active === false ? " (not while the coupon is disabled)" : ""}.</p>}
            </div>
          )}
        </div>
      </div>

      <div className="mt-6 overflow-x-auto border-t border-bz-line">
        {!coupons ? <Loading>Loading coupons…</Loading> : (
          <table className="w-full min-w-[760px] border-collapse">
            <thead className="bg-bz-mist"><tr><th className={th}>Code</th><th className={th}>Discount</th><th className={th}>Min Order</th><th className={th}>Status</th><th className={th}>Created</th><th className={th}>Actions</th></tr></thead>
            <tbody>
              {coupons.map((c) => (
                <tr key={c.id} className="border-t border-bz-line">
                  <td className={td}><button type="button" title="Load into the form to edit" onClick={() => { setF({ code: c.code, type: c.discount_type, value: String(c.discount_value), min: c.min_order ? String(c.min_order) : "", active: c.is_active }); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="rounded-md bg-[#f1eeea] px-3 py-1.5 font-mono text-[14px] font-bold hover:bg-bz-peach">{c.code}</button></td>
                  <td className={`${td} font-bold`}>{discountLabel(c)}</td>
                  <td className={td}>{formatPrice(c.min_order)}</td>
                  <td className={td}><Pill tone={c.is_active ? "green" : "red"}>{c.is_active ? "Active" : "Disabled"}</Pill></td>
                  <td className={td}>{fmtNumeric(c.created_at)}</td>
                  <td className={td}>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => toggle(c)} className={c.is_active ? btn.tinyAmber : btn.tinyGreen}>{c.is_active ? "Disable" : "Enable"}</button>
                      <button type="button" onClick={() => { runTest(c.code, test.total); window.scrollTo({ top: 0, behavior: "smooth" }); }} className={btn.tinyBlue}>Test</button>
                      <button type="button" onClick={() => setDeleting(c)} className={btn.tinyRed}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
              {!coupons.length && <EmptyRow colSpan={6}>No coupons yet — create your first one above.</EmptyRow>}
            </tbody>
          </table>
        )}
      </div>
      {deleting && <ConfirmModal title={`Delete ${deleting.code}?`} message="Customers will no longer be able to use this code. Past orders keep their discount." onConfirm={remove} onClose={() => setDeleting(null)} />}
    </Card>
  );
}
