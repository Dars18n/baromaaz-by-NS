"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { formatPrice } from "@/lib/format";
import { SITE } from "@/lib/site";
import { Icon } from "./AdminIcons";
import { api } from "./api";
import { Card, CardHead, CopyEmailsButton, CopyIcon, EmptyRow, Loading, PAGE, Pill, ShowMore, TIME_OPTIONS, btn, fieldSm, fmtShort, inRange, matches, td, th } from "./ui";

const TONE = { active: "purple", contacted: "amber", recovered: "green", converted: "purple" };
const STATUS_FILTERS = [["all", "All Cart Statuses"], ["active", "Active"], ["contacted", "Contacted"], ["recovered", "Recovered"], ["converted", "Converted"]];

const itemsText = (c) => c.items.map((i) => `${i.qty}× ${i.name} (${i.size})`).join(", ");
const firstName = (c) => (c.customer_name || "").trim().split(/\s+/)[0] || "there";

export default function AbandonedCartsView({ notify, refreshStats }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [f, setF] = useState({ q: "", status: "all", time: "all" });
  const [shown, setShown] = useState(PAGE);
  const set = (k) => (e) => { setF((x) => ({ ...x, [k]: e.target.value })); setShown(PAGE); };

  const load = useCallback(async () => {
    try { setRows((await api("/api/admin/abandoned-carts")).carts); setError(""); } catch (e) { if (e.message !== "Signed out") setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const list = useMemo(() => (rows || []).filter((c) =>
    (f.status === "all" || c.status === f.status) && inRange(c.last_active_at, f.time) &&
    matches(f.q, c.customer_name, c.email, c.phone, c.session_id, itemsText(c))
  ), [rows, f]);

  const setStatus = async (c, status) => {
    try { await api("/api/admin/abandoned-carts", { method: "PATCH", body: { id: c.id, status: c.status === status ? "active" : status } }); await load(); refreshStats(); }
    catch (e) { notify(e.message, "error"); }
  };
  // opening the chat / email counts as "contacted" the first time
  const touched = (c) => { if (c.status === "active") setStatus(c, "contacted"); };
  const waLink = (c) => `https://wa.me/91${c.phone}?text=${encodeURIComponent(`Hi ${firstName(c)}! You left ${itemsText(c)} in your ${SITE.name} cart. They're still waiting for you — complete your order here: ${SITE.url}/cart`)}`;
  const mailLink = (c) => `mailto:${c.email}?subject=${encodeURIComponent(`You left something in your ${SITE.name} bag`)}&body=${encodeURIComponent(`Hi ${firstName(c)},\n\nYou left ${itemsText(c)} (${formatPrice(c.cart_total)}) in your bag. Complete your order here: ${SITE.url}/cart\n\n— Team ${SITE.name}`)}`;

  if (error && !rows) return <p role="alert" className="text-[15px] text-[#c0262d]">{error}</p>;
  return (
    <Card>
      <CardHead title="Abandoned Carts Management" count={(rows || []).length} subtitle="Track potential buyers who added items to cart and follow up directly via Email or WhatsApp.">
        <CopyEmailsButton emails={list.map((c) => c.email)} notify={notify} />
        <button type="button" onClick={load} className="inline-flex items-center gap-2 text-[15px] font-semibold text-bz-brown hover:underline"><Icon name="refresh" size={17} /> Refresh</button>
      </CardHead>

      <div className="mx-6 mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-bz-line bg-white p-3">
        <div className="relative min-w-[220px] flex-1 sm:max-w-[300px]">
          <Icon name="search" size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#d6336c]" />
          <input value={f.q} onChange={set("q")} placeholder="Search name, email, phone, product…" aria-label="Search abandoned carts" className={`${fieldSm} w-full pl-10`} />
        </div>
        <select value={f.status} onChange={set("status")} aria-label="Filter by status" className={fieldSm}>{STATUS_FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        <select value={f.time} onChange={set("time")} aria-label="Filter by time" className={fieldSm}>{TIME_OPTIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </div>

      <div className="mt-6 overflow-x-auto border-t border-bz-line">
        {!rows ? <Loading>Loading carts…</Loading> : (
          <table className="w-full min-w-[1100px] border-collapse">
            <thead className="bg-bz-mist"><tr><th className={th}>Customer</th><th className={th}>Contact Details</th><th className={th}>Cart Items</th><th className={th}>Cart<br />Total</th><th className={th}>Last Active</th><th className={th}>Status</th><th className={th}>Actions</th></tr></thead>
            <tbody>
              {list.slice(0, shown).map((c) => (
                <tr key={c.id} className="border-t border-bz-line">
                  <td className={td}><p className="max-w-[110px] font-semibold">{c.customer_name || "Guest"}</p><p className="mt-1 text-[12.5px] text-ink-muted">Session:<br />{c.session_id.slice(0, 8)}</p></td>
                  <td className={td}>
                    {c.email ? <p className="flex items-center gap-1 text-[14px]"><span className="break-all">{c.email}</span><CopyIcon text={c.email} notify={notify} label="Email copied" /></p> : null}
                    {c.phone ? <p className="mt-1 flex items-center gap-1.5 text-[14px]"><Icon name="phone" size={14} className="text-[#d6336c]" filled strokeWidth={1.2} />+91 {c.phone}<CopyIcon text={c.phone} notify={notify} label="Phone copied" /></p> : null}
                    {!c.email && !c.phone && <span className="text-[13.5px] text-ink-muted">No contact details yet</span>}
                  </td>
                  <td className={td}>
                    <div className="space-y-2">
                      {c.items.map((i, n) => (
                        <div key={n} className="flex items-center gap-3 rounded-lg border border-bz-line bg-bz-mist px-3 py-2">
                          {i.image && /* eslint-disable-next-line @next/next/no-img-element */ <img src={i.image} alt="" loading="lazy" className="h-10 w-7 shrink-0 rounded object-cover" />}
                          <p className="text-[13.5px] leading-snug">{i.qty}× {i.name} <span className="font-semibold text-bz-brown">({i.size})</span></p>
                        </div>
                      ))}
                    </div>
                  </td>
                  <td className={`${td} font-bold`}>{formatPrice(c.cart_total)}</td>
                  <td className={`${td} whitespace-nowrap text-[14px]`}>{fmtShort(c.last_active_at)}</td>
                  <td className={td}><Pill tone={TONE[c.status]} className="lowercase">{c.status}</Pill></td>
                  <td className={td}>
                    <div className="grid w-[150px] grid-cols-2 gap-2">
                      {c.phone ? <a href={waLink(c)} target="_blank" rel="noopener noreferrer" onClick={() => touched(c)} className={btn.tinyGreen}><Icon name="whatsapp" size={15} /> WhatsApp</a> : <span className={`${btn.tiny} opacity-40`}>WhatsApp</span>}
                      {c.email ? <a href={mailLink(c)} onClick={() => touched(c)} className={btn.tinyBlue}><Icon name="mail" size={15} /> Email</a> : <span className={`${btn.tiny} opacity-40`}>Email</span>}
                      <button type="button" aria-pressed={c.status === "contacted"} onClick={() => setStatus(c, "contacted")} className={`${c.status === "contacted" ? btn.tinyAmber : btn.tiny}`}>Contacted</button>
                      <button type="button" aria-pressed={c.status === "recovered"} onClick={() => setStatus(c, "recovered")} className={`${c.status === "recovered" ? btn.tinyGreen : btn.tiny} col-span-2`}>Recovered <Icon name="check" size={14} strokeWidth={2.4} /></button>
                    </div>
                  </td>
                </tr>
              ))}
              {!list.length && <EmptyRow colSpan={7}>{rows.length ? "No carts match these filters." : "No abandoned carts yet — carts appear here when shoppers add items and leave."}</EmptyRow>}
            </tbody>
          </table>
        )}
        <ShowMore shown={shown} total={list.length} onMore={() => setShown((n) => n + PAGE)} />
      </div>
    </Card>
  );
}
