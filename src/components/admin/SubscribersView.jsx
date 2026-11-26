"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Icon } from "./AdminIcons";
import { api } from "./api";
import { Card, CardHead, ConfirmModal, CopyEmailsButton, EmptyRow, Loading, PAGE, Pill, ShowMore, btn, copyText, fieldSm, fmtDateTime, matches, td, th } from "./ui";

export default function SubscribersView({ notify, refreshStats }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [deleting, setDeleting] = useState(null);

  const load = useCallback(async () => {
    try { setRows((await api("/api/admin/subscribers")).subscribers); setError(""); } catch (e) { if (e.message !== "Signed out") setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const list = useMemo(() => (rows || []).filter((s) => matches(q, s.email)), [rows, q]);

  const exportCsv = () => {
    const csv = ["email,status,subscribed_at", ...list.map((s) => `${s.email},${s.status || "active"},${s.created_at}`)].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `baromaaz-subscribers-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const remove = async () => {
    try { await api(`/api/admin/subscribers?email=${encodeURIComponent(deleting.email)}`, { method: "DELETE" }); notify("Subscriber removed"); setDeleting(null); await load(); refreshStats(); }
    catch (e) { notify(e.message, "error"); setDeleting(null); }
  };

  if (error && !rows) return <p role="alert" className="text-[15px] text-[#c0262d]">{error}</p>;
  return (
    <Card>
      <CardHead title="Newsletter Subscribers" count={(rows || []).length}>
        <CopyEmailsButton emails={list.map((s) => s.email)} notify={notify} />
        <div className="relative">
          <Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#d6336c]" />
          <input value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE); }} placeholder="Search subscriber email…" aria-label="Search subscribers" className={`${fieldSm} w-[230px] pl-9`} />
        </div>
        <button type="button" onClick={exportCsv} disabled={!list.length} className="text-[15px] font-semibold text-bz-brown hover:underline disabled:opacity-50">Export CSV</button>
        <button type="button" onClick={load} className="text-[15px] font-semibold text-bz-brown hover:underline">Refresh</button>
      </CardHead>
      <div className="mt-6 overflow-x-auto border-t border-bz-line">
        {!rows ? <Loading>Loading subscribers…</Loading> : (
          <table className="w-full min-w-[700px] border-collapse">
            <thead className="bg-bz-mist"><tr><th className={th}>Subscriber Email</th><th className={th}>Subscribed Date</th><th className={th}>Status</th><th className={th}>Actions</th></tr></thead>
            <tbody>
              {list.slice(0, shown).map((s) => (
                <tr key={s.email} className="border-t border-bz-line">
                  <td className={`${td} text-[15.5px] font-semibold`}>{s.email}</td>
                  <td className={td}>{fmtDateTime(s.created_at)}</td>
                  <td className={td}><Pill tone={(s.status || "active") === "active" ? "green" : "gray"} className="!px-3 !py-0.5 lowercase">{s.status || "active"}</Pill></td>
                  <td className={td}>
                    <div className="flex gap-2">
                      <a href={`mailto:${s.email}`} className={btn.tiny}><Icon name="mail" size={15} /> Send Mail</a>
                      <button type="button" onClick={() => setDeleting(s)} className={btn.tinyRed}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
              {!list.length && <EmptyRow colSpan={4}>{rows.length ? "No subscribers match your search." : "No subscribers yet — the sign-up box in the shop footer feeds this list."}</EmptyRow>}
            </tbody>
          </table>
        )}
        <ShowMore shown={shown} total={list.length} onMore={() => setShown((n) => n + PAGE)} />
      </div>
      {deleting && <ConfirmModal title="Remove subscriber?" message={`${deleting.email} will be removed from your newsletter list.`} confirmLabel="Remove" onConfirm={remove} onClose={() => setDeleting(null)} />}
    </Card>
  );
}
