"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "./api";
import { Card, Empty, Icon, PageHead, copyText, dateOnly, field } from "./ui";

export default function SubscribersPanel({ notify }) {
  const [list, setList] = useState(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const load = useCallback(async () => { try { setList((await api("/api/admin/subscribers")).subscribers); setErr(""); } catch (e) { setErr(e.message); } }, []);
  useEffect(() => { load(); }, [load]);
  const shown = (list || []).filter((s) => !q || s.email.includes(q.toLowerCase()));
  const del = async (s) => { if (!window.confirm(`Remove ${s.email}?`)) return; try { await api(`/api/admin/subscribers?email=${encodeURIComponent(s.email)}`, { method: "DELETE" }); await load(); } catch (e) { notify(e.message, "error"); } };
  const csv = () => {
    const blob = new Blob([`email,subscribed_on\n${shown.map((s) => `${s.email},${s.created_at.slice(0, 10)}`).join("\n")}`], { type: "text/csv" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "baromaaz-subscribers.csv"; a.click(); URL.revokeObjectURL(a.href);
  };
  return (
    <>
      <PageHead title="Subscribers" sub="People who joined your newsletter." />
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 p-6">
          <h2 className="font-serif text-[22px]">Newsletter Leads ({shown.length})</h2>
          <div className="ml-auto flex flex-wrap gap-3">
            <div className="relative"><Icon name="search" size={16} className="absolute left-3 top-3.5 text-[#7a7168]" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search email…" aria-label="Search subscribers" className={`${field} w-[240px] pl-9`} /></div>
            <button onClick={() => copyText(shown.map((s) => s.email).join(", "), notify, "Emails copied")} className="inline-flex items-center gap-2 rounded-xl border border-[#cfd8e6] bg-[#f1f5fb] px-4 py-2.5 text-[14px] font-medium text-[#1d3557]"><Icon name="copy" size={16} />Copy All Emails</button>
            <button onClick={csv} className="rounded-xl border border-black/10 px-4 py-2.5 text-[14px] font-medium">Download CSV</button>
          </div>
        </div>
        {err && <p role="alert" className="px-6 pb-4 text-[#b3261e]">{err}</p>}
        {list === null ? <Empty>Loading…</Empty> : !shown.length ? <Empty>No subscribers yet.</Empty> : (
          <table className="w-full border-t border-black/[0.06] text-[15px]"><tbody>{shown.map((s) => (
            <tr key={s.email} className="border-t border-black/[0.06] first:border-t-0"><td className="px-6 py-4 font-medium">{s.email}</td><td className="px-4 py-4 text-[#7a7168]">{dateOnly(s.created_at)}</td><td className="px-6 py-4 text-right"><button onClick={() => del(s)} className="rounded-lg bg-[#fde7e7] px-3 py-1.5 text-[14px] font-medium text-[#b3261e]">Remove</button></td></tr>))}</tbody></table>
        )}
      </Card>
    </>
  );
}
