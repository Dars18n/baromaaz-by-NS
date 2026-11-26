"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { formatPrice } from "@/lib/format";
import { Icon } from "./AdminIcons";
import { api } from "./api";
import { Card, CardHead, CopyEmailsButton, CopyIcon, EmptyRow, Loading, PAGE, ShowMore, btn, fieldSm, matches, td, th } from "./ui";

const FILTERS = [["all", "All Joined / Ordered Times"], ["one", "Ordered once"], ["repeat", "Repeat customers (2+)"], ["recent", "Joined in last 30 days"]];

export default function CustomersView({ notify }) {
  const [rows, setRows] = useState(null);
  const [error, setError] = useState("");
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("all");
  const [shown, setShown] = useState(PAGE);

  const load = useCallback(async () => {
    try { setRows((await api("/api/admin/customers")).customers); setError(""); } catch (e) { if (e.message !== "Signed out") setError(e.message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const list = useMemo(() => (rows || []).filter((c) =>
    matches(q, c.name, c.email, c.phone, c.id) &&
    (filter === "all" || (filter === "one" && c.orders === 1) || (filter === "repeat" && c.orders >= 2) || (filter === "recent" && Date.now() - new Date(c.first).getTime() <= 30 * 86400000))
  ), [rows, q, filter]);

  if (error && !rows) return <p role="alert" className="text-[15px] text-[#c0262d]">{error}</p>;
  return (
    <Card>
      <CardHead title="Customer Directory" count={(rows || []).length} subtitle="Unique buyer profiles tracked across orders and store activity.">
        <CopyEmailsButton emails={list.map((c) => c.email)} notify={notify} />
      </CardHead>
      <div className="mx-6 mt-6 flex flex-wrap items-center gap-3 rounded-xl border border-bz-line bg-white p-3">
        <div className="relative min-w-[220px] flex-1 sm:max-w-[300px]">
          <Icon name="search" size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#d6336c]" />
          <input value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE); }} placeholder="Search customer name or email…" aria-label="Search customers" className={`${fieldSm} w-full pl-10`} />
        </div>
        <select value={filter} onChange={(e) => { setFilter(e.target.value); setShown(PAGE); }} aria-label="Filter customers" className={fieldSm}>{FILTERS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
      </div>
      <div className="mt-6 overflow-x-auto border-t border-bz-line">
        {!rows ? <Loading>Loading customers…</Loading> : (
          <table className="w-full min-w-[820px] border-collapse">
            <thead className="bg-bz-mist"><tr><th className={th}>Customer Name</th><th className={th}>Email Address</th><th className={th}>Phone</th><th className={th}>Total Orders</th><th className={th}>Total Spent</th><th className={th}>Actions</th></tr></thead>
            <tbody>
              {list.slice(0, shown).map((c) => (
                <tr key={c.key} className="border-t border-bz-line">
                  <td className={td}><p className="font-semibold">{c.name}</p><p className="mt-0.5 text-[12.5px] text-ink-muted">{c.id}</p></td>
                  <td className={td}>{c.email ? <span className="flex items-center gap-1"><span className="break-all">{c.email}</span><CopyIcon text={c.email} notify={notify} label="Email copied" /></span> : <span className="text-ink-muted">—</span>}</td>
                  <td className={td}><span className="flex items-center gap-1">{c.phone}<CopyIcon text={c.phone} notify={notify} label="Phone copied" /></span></td>
                  <td className={td}>{c.orders} {c.orders === 1 ? "order" : "orders"}</td>
                  <td className={`${td} font-bold`}>{formatPrice(c.spent)}</td>
                  <td className={td}>{c.email ? <a href={`mailto:${c.email}`} className={btn.tinyBlue}><Icon name="mail" size={15} /> Send Email</a> : <a href={`https://wa.me/91${c.phone}`} target="_blank" rel="noopener noreferrer" className={btn.tinyGreen}><Icon name="whatsapp" size={15} /> WhatsApp</a>}</td>
                </tr>
              ))}
              {!list.length && <EmptyRow colSpan={6}>{rows.length ? "No customers match." : "No customers yet — buyers appear here after their first order."}</EmptyRow>}
            </tbody>
          </table>
        )}
        <ShowMore shown={shown} total={list.length} onMore={() => setShown((n) => n + PAGE)} />
      </div>
    </Card>
  );
}
