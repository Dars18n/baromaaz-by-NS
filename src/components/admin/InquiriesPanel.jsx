"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { Card, CopyButton, Empty, PageHead, Pill, waLink, whenFull } from "./ui";

export default function InquiriesPanel({ notify }) {
  const [list, setList] = useState(null);
  const [err, setErr] = useState("");
  const [filter, setFilter] = useState("");
  const load = useCallback(async () => { try { setList((await api("/api/admin/inquiries")).inquiries); setErr(""); } catch (e) { setErr(e.message); } }, []);
  useEffect(() => { load(); const t = setInterval(load, 30000); return () => clearInterval(t); }, [load]);
  const setStatus = async (i, status) => { try { await api("/api/admin/inquiries", { method: "PATCH", body: { id: i.id, status } }); await load(); } catch (e) { notify(e.message, "error"); } };
  const del = async (i) => { if (!window.confirm("Delete this enquiry?")) return; try { await api(`/api/admin/inquiries?id=${i.id}`, { method: "DELETE" }); await load(); } catch (e) { notify(e.message, "error"); } };
  const shown = (list || []).filter((i) => !filter || i.status === filter);
  const tone = { new: "brown", replied: "green", closed: "gray" };
  return (
    <>
      <PageHead title="Inquiries" sub="Messages customers sent from the Contact page." />
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 p-6">
          <h2 className="font-serif text-[22px]">Customer Inquiries ({shown.length})</h2>
          <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Status" className="h-11 rounded-xl border border-black/10 bg-white px-3"><option value="">All</option><option value="new">New</option><option value="replied">Replied</option><option value="closed">Closed</option></select>
        </div>
        {err && <p role="alert" className="px-6 pb-4 text-[#b3261e]">{err}</p>}
        {list === null ? <Empty>Loading…</Empty> : !shown.length ? <Empty>No inquiries yet.</Empty> : (
          <ul>{shown.map((i) => (
            <li key={i.id} className="border-t border-black/[0.06] p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="text-[17px] font-semibold">{i.name} <Pill tone={tone[i.status]}>{i.status}</Pill></p><p className="mt-0.5 text-[14px] text-[#7a7168]">{i.topic ? `${i.topic} · ` : ""}{whenFull(i.created_at)}</p></div>
                <div className="flex flex-wrap items-center gap-3 text-[14px]">
                  {i.phone && <a href={waLink(i.phone, `Hi ${i.name}, thanks for contacting Baromaaz!`)} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-[#e6f4ea] px-3 py-2 font-medium text-[#1e7a34]">WhatsApp {i.phone}</a>}
                  {i.email && <a href={`mailto:${i.email}`} className="rounded-lg bg-[#e3effc] px-3 py-2 font-medium text-[#1565c0]">Email</a>}
                  {i.email && <CopyButton text={i.email} notify={notify} what="Email copied" label={i.email} className="text-[#1565c0]" />}
                </div>
              </div>
              <p className="mt-3 whitespace-pre-line text-[15px] leading-7">{i.message}</p>
              <div className="mt-4 flex flex-wrap gap-2 text-[14px]">
                {["new", "replied", "closed"].filter((s) => s !== i.status).map((s) => <button key={s} onClick={() => setStatus(i, s)} className="rounded-lg border border-black/10 px-3 py-1.5 hover:bg-black/[0.03]">Mark {s}</button>)}
                <button onClick={() => del(i)} className="rounded-lg bg-[#fde7e7] px-3 py-1.5 font-medium text-[#b3261e]">Delete</button>
              </div>
            </li>))}</ul>
        )}
      </Card>
    </>
  );
}
