"use client";

import { useCallback, useEffect, useState } from "react";
import { SITE } from "@/lib/site";
import { Icon } from "./AdminIcons";
import { api } from "./api";
import { Card, CardHead, EmptyRow, Loading, PAGE, Pill, ShowMore, btn, fieldSm, fmtShort, td, th } from "./ui";

const TONE = { new: "orange", read: "blue", resolved: "green" };

export default function InquiriesView({ notify, refreshStats }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState(null);
  const [shown, setShown] = useState(PAGE);

  const load = useCallback(async () => {
    try { setRows((await api("/api/admin/inquiries")).inquiries); setError(""); } catch (e) { if (e.message !== "Signed out") setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const mark = async (q, status) => {
    try { await api("/api/admin/inquiries", { method: "PATCH", body: { id: q.id, status } }); await load(); refreshStats(); }
    catch (e) { notify(e.message, "error"); }
  };
  const reply = (q) => {
    if (q.status === "new") mark(q, "read");
    window.location.href = `mailto:${q.email}?subject=${encodeURIComponent(`Re: ${q.subject}`)}&body=${encodeURIComponent(`Hi ${q.name.split(" ")[0]},\n\nThank you for writing to ${SITE.name}.\n\n\n— Team ${SITE.name}\n\n> ${q.message.replace(/\n/g, "\n> ")}`)}`;
  };

  if (error && !rows) return <p role="alert" className="text-[15px] text-[#c0262d]">{error}</p>;
  const list = (rows || []).filter((q) => filter === "all" || q.status === filter);

  return (
    <Card>
      <CardHead title="Customer Contact Inquiries" count={(rows || []).length}>
        <select value={filter} onChange={(e) => { setFilter(e.target.value); setShown(PAGE); }} aria-label="Filter messages" className={fieldSm}><option value="all">All Messages</option><option value="new">New</option><option value="read">Read</option><option value="resolved">Resolved</option></select>
        <button type="button" onClick={load} className="text-[15px] font-semibold text-bz-brown hover:underline">Refresh</button>
      </CardHead>
      <div className="mt-6 overflow-x-auto border-t border-bz-line">
        {!rows ? <Loading>Loading inquiries…</Loading> : (
          <table className="w-full min-w-[960px] border-collapse">
            <thead className="bg-bz-mist"><tr><th className={th}>Sender</th><th className={th}>Subject</th><th className={th}>Message</th><th className={th}>Date</th><th className={th}>Status</th><th className={th}>Actions</th></tr></thead>
            <tbody>
              {list.slice(0, shown).map((q) => (
                <tr key={q.id} className="border-t border-bz-line align-top">
                  <td className={td}><p className="font-semibold">{q.name}</p><p className="mt-0.5 text-[13px] text-ink-muted">{q.email}</p>{q.phone && <p className="text-[13px] text-ink-muted">{q.phone}</p>}</td>
                  <td className={`${td} font-semibold`}>{q.subject}</td>
                  <td className={`${td} max-w-[300px]`}>
                    <button type="button" onClick={() => setOpen(open === q.id ? null : q.id)} aria-expanded={open === q.id} className={`block text-left text-ink-soft ${open === q.id ? "whitespace-pre-wrap break-words" : "truncate max-w-[280px]"}`} title={open === q.id ? "Collapse" : "Read the whole message"}>{q.message}</button>
                  </td>
                  <td className={`${td} whitespace-nowrap`}>{fmtShort(q.created_at)}</td>
                  <td className={td}><Pill tone={TONE[q.status]} className="!px-3 !py-0.5 text-[12.5px] lowercase">{q.status}</Pill></td>
                  <td className={td}>
                    <div className="flex flex-wrap gap-2">
                      {q.status === "new" && <button type="button" onClick={() => mark(q, "read")} className={btn.tiny}>Mark Read</button>}
                      {q.status !== "resolved" && <button type="button" onClick={() => mark(q, "resolved")} className={btn.tinyGreen}>Mark Resolved</button>}
                      {q.email && <button type="button" onClick={() => reply(q)} className={btn.tinyBlue}><Icon name="mail" size={15} /> Reply</button>}
                    </div>
                  </td>
                </tr>
              ))}
              {!list.length && <EmptyRow colSpan={6}>{rows.length ? "No messages in this view." : "No inquiries yet — messages from the Contact page show up here."}</EmptyRow>}
            </tbody>
          </table>
        )}
        <ShowMore shown={shown} total={list.length} onMore={() => setShown((n) => n + PAGE)} />
      </div>
    </Card>
  );
}
