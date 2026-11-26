"use client";

import { useCallback, useEffect, useState } from "react";
import { formatPrice } from "@/lib/format";
import { api } from "./api";
import { Card, Empty, GhostBtn, PageHead, Pill, PrimaryBtn, dateOnly, field } from "./ui";

const blank = { code: "", kind: "percent", value: "", min_order: "", max_discount: "", usage_limit: "", expires_at: "", is_active: true };

export default function CouponsPanel({ notify }) {
  const [list, setList] = useState(null);
  const [err, setErr] = useState("");
  const [form, setForm] = useState(null); // null | coupon being created/edited
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => { try { setList((await api("/api/admin/coupons")).coupons); setErr(""); } catch (e) { setErr(e.message); } }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api("/api/admin/coupons", { method: form.id ? "PATCH" : "POST", body: form });
      notify(form.id ? "Coupon updated" : "Coupon created");
      setForm(null); await load();
    } catch (er) { notify(er.message, "error"); } finally { setBusy(false); }
  };
  const toggle = async (c) => { try { await api("/api/admin/coupons", { method: "PATCH", body: { id: c.id, is_active: !c.is_active } }); await load(); } catch (e) { notify(e.message, "error"); } };
  const del = async (c) => { if (!window.confirm(`Delete coupon ${c.code}?`)) return; try { await api(`/api/admin/coupons?id=${c.id}`, { method: "DELETE" }); notify("Coupon deleted"); await load(); } catch (e) { notify(e.message, "error"); } };
  const edit = (c) => setForm({ ...c, max_discount: c.max_discount ?? "", usage_limit: c.usage_limit ?? "", expires_at: c.expires_at ? c.expires_at.slice(0, 10) : "" });
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const th = "px-4 py-4 text-left text-[13px] font-semibold uppercase tracking-wide text-[#4a423c]";
  const state = (c) => (!c.is_active ? ["gray", "Off"] : c.expires_at && new Date(c.expires_at) < new Date() ? ["red", "Expired"] : c.usage_limit != null && c.used_count >= c.usage_limit ? ["amber", "Used up"] : ["green", "Active"]);

  return (
    <>
      <PageHead title="Coupons" sub="Create discount codes shoppers can use at checkout." />
      {form && (
        <Card className="mb-6 p-6">
          <h2 className="mb-4 font-serif text-[22px]">{form.id ? `Edit ${form.code}` : "New coupon"}</h2>
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block text-[13px] font-medium">Code<input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="WELCOME10" maxLength={30} className={`${field} mt-1 w-full uppercase`} /></label>
            <label className="block text-[13px] font-medium">Type<select value={form.kind} onChange={set("kind")} className={`${field} mt-1 w-full`}><option value="percent">Percentage (%)</option><option value="flat">Flat amount (₹)</option></select></label>
            <label className="block text-[13px] font-medium">Value ({form.kind === "percent" ? "%" : "₹"})<input required type="number" min="1" value={form.value} onChange={set("value")} className={`${field} mt-1 w-full`} /></label>
            <label className="block text-[13px] font-medium">Minimum order (₹)<input type="number" min="0" value={form.min_order} onChange={set("min_order")} className={`${field} mt-1 w-full`} /></label>
            {form.kind === "percent" && <label className="block text-[13px] font-medium">Max discount (₹, optional)<input type="number" min="0" value={form.max_discount} onChange={set("max_discount")} className={`${field} mt-1 w-full`} /></label>}
            <label className="block text-[13px] font-medium">Usage limit (optional)<input type="number" min="0" value={form.usage_limit} onChange={set("usage_limit")} className={`${field} mt-1 w-full`} /></label>
            <label className="block text-[13px] font-medium">Expires on (optional)<input type="date" value={form.expires_at} onChange={set("expires_at")} className={`${field} mt-1 w-full`} /></label>
            <label className="flex items-center gap-2 pt-6 text-[14px]"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Active</label>
            <div className="flex gap-3 sm:col-span-2 lg:col-span-3"><PrimaryBtn disabled={busy}>{busy ? "Saving…" : "Save coupon"}</PrimaryBtn><GhostBtn type="button" onClick={() => setForm(null)}>Cancel</GhostBtn></div>
          </form>
        </Card>
      )}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between p-6"><h2 className="font-serif text-[22px]">All Coupons ({list?.length ?? "…"})</h2><PrimaryBtn onClick={() => setForm({ ...blank })}>+ New Coupon</PrimaryBtn></div>
        {err && <p role="alert" className="px-6 pb-4 text-[#b3261e]">{err}</p>}
        {list && !list.length ? <Empty>No coupons yet. Create one and shoppers can apply it at checkout.</Empty> : list && (
          <div className="overflow-x-auto"><table className="w-full min-w-[820px] border-t border-black/[0.06] text-[15px]">
            <thead className="bg-[#fafafa]"><tr><th className={th}>Code</th><th className={th}>Discount</th><th className={th}>Min order</th><th className={th}>Used</th><th className={th}>Expires</th><th className={th}>Status</th><th className={th}>Actions</th></tr></thead>
            <tbody>{list.map((c) => { const [tone, label] = state(c); return (
              <tr key={c.id} className="border-t border-black/[0.06]">
                <td className="px-4 py-4 font-mono font-semibold">{c.code}</td>
                <td className="px-4 py-4">{c.kind === "percent" ? `${c.value}%${c.max_discount ? ` (max ${formatPrice(c.max_discount)})` : ""}` : formatPrice(c.value)}</td>
                <td className="px-4 py-4">{c.min_order ? formatPrice(c.min_order) : "-"}</td>
                <td className="px-4 py-4">{c.used_count}{c.usage_limit != null ? ` / ${c.usage_limit}` : ""}</td>
                <td className="px-4 py-4">{c.expires_at ? dateOnly(c.expires_at) : "Never"}</td>
                <td className="px-4 py-4"><Pill tone={tone}>{label}</Pill></td>
                <td className="px-4 py-4"><div className="flex gap-2"><GhostBtn onClick={() => edit(c)}>Edit</GhostBtn><GhostBtn onClick={() => toggle(c)}>{c.is_active ? "Turn off" : "Turn on"}</GhostBtn><button onClick={() => del(c)} className="rounded-xl bg-[#fde7e7] px-3 py-2 text-[14px] font-medium text-[#b3261e]">Delete</button></div></td>
              </tr>); })}</tbody>
          </table></div>
        )}
      </Card>
    </>
  );
}
