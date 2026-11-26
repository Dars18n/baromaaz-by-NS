"use client";

import { useCallback, useEffect, useState } from "react";
import { formatPrice } from "@/lib/format";
import { api } from "./api";
import { Card, CopyButton, Empty, Icon, PageHead, Pill, copyText, waLink, whenFull } from "./ui";

export default function AbandonedPanel({ notify }) {
  const [list, setList] = useState(null);
  const [err, setErr] = useState("");
  const load = useCallback(async () => { try { setList((await api("/api/admin/abandoned")).carts); setErr(""); } catch (e) { setErr(e.message); } }, []);
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]);
  const mark = async (c, contacted) => { try { await api("/api/admin/abandoned", { method: "PATCH", body: { id: c.id, contacted } }); await load(); } catch (e) { notify(e.message, "error"); } };
  const del = async (c) => { if (!window.confirm("Remove this cart from the list?")) return; try { await api(`/api/admin/abandoned?id=${c.id}`, { method: "DELETE" }); await load(); } catch (e) { notify(e.message, "error"); } };
  const value = (list || []).reduce((s, c) => s + c.total, 0);
  const emails = [...new Set((list || []).map((c) => c.email).filter(Boolean))];
  const msg = (c) => `Hi ${c.name || "there"}! You left ${c.items.map((i) => i.name).slice(0, 2).join(", ")} in your Baromaaz cart. Pieces from our monthly drop are limited — complete your order here: https://www.baromaaz.com/cart`;
  return (
    <>
      <PageHead title="Abandoned Carts" sub="Shoppers who started checkout but never paid. Reach out to win them back." />
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 p-6">
          <h2 className="font-serif text-[22px]">{list?.length ?? "…"} carts · {formatPrice(value)} recoverable</h2>
          <button onClick={() => copyText(emails.join(", "), notify, "Cart emails copied")} className="inline-flex items-center gap-2 rounded-xl border border-[#cfd8e6] bg-[#f1f5fb] px-4 py-2.5 text-[14px] font-medium text-[#1d3557]"><Icon name="copy" size={16} />Copy All Cart Emails ({emails.length})</button>
        </div>
        {err && <p role="alert" className="px-6 pb-4 text-[#b3261e]">{err}</p>}
        {list === null ? <Empty>Loading…</Empty> : !list.length ? <Empty>No abandoned carts right now. 🎉</Empty> : (
          <ul>{list.map((c) => (
            <li key={c.id} className="border-t border-black/[0.06] p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-[17px] font-semibold">{c.name || "Unknown shopper"} {c.contacted && <Pill tone="green">Contacted</Pill>}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-4 text-[14px] text-[#5d5650]">{c.phone && <span className="flex items-center gap-1"><Icon name="phone" size={14} className="text-[#d63384]" />{c.phone}</span>}{c.email && <span className="flex items-center gap-1">{c.email}<CopyButton text={c.email} notify={notify} what="Email copied" className="text-[#1565c0]" /></span>}<span className="text-[#7a7168]">Last active {whenFull(c.updated_at)}</span></p>
                </div>
                <p className="text-[20px] font-semibold">{formatPrice(c.total)}</p>
              </div>
              <ul className="mt-3 list-disc pl-5 text-[14px] text-[#4a423c]">{c.items.map((i, n) => <li key={n}>{i.name} · {i.size} × {i.qty} — {formatPrice(i.price * i.qty)}</li>)}</ul>
              <div className="mt-4 flex flex-wrap gap-2 text-[14px]">
                {c.phone && <a href={waLink(c.phone, msg(c))} onClick={() => mark(c, true)} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-[#e6f4ea] px-3 py-2 font-medium text-[#1e7a34]">WhatsApp</a>}
                {c.email && <a href={`mailto:${c.email}?subject=${encodeURIComponent("You left something in your Baromaaz cart")}&body=${encodeURIComponent(msg(c))}`} onClick={() => mark(c, true)} className="rounded-lg bg-[#e3effc] px-3 py-2 font-medium text-[#1565c0]">Email</a>}
                <button onClick={() => mark(c, !c.contacted)} className="rounded-lg border border-black/10 px-3 py-2">{c.contacted ? "Mark not contacted" : "Mark contacted"}</button>
                <button onClick={() => del(c)} className="rounded-lg bg-[#fde7e7] px-3 py-2 font-medium text-[#b3261e]">Remove</button>
              </div>
            </li>))}</ul>
        )}
      </Card>
    </>
  );
}
