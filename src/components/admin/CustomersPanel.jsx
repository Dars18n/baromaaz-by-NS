"use client";

import { useEffect, useState } from "react";
import { formatPrice } from "@/lib/format";
import { api } from "./api";
import { Card, CopyButton, Empty, Icon, PageHead, copyText, dateOnly, field, waLink } from "./ui";

export default function CustomersPanel({ notify }) {
  const [list, setList] = useState(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => { api("/api/admin/customers").then((d) => setList(d.customers)).catch((e) => setErr(e.message)); }, []);
  const shown = (list || []).filter((c) => !q || `${c.name} ${c.email || ""} ${c.phone}`.toLowerCase().includes(q.toLowerCase()));
  const emails = [...new Set(shown.map((c) => c.email).filter(Boolean))];
  const th = "px-4 py-4 text-left text-[13px] font-semibold uppercase tracking-wide text-[#4a423c]";
  return (
    <>
      <PageHead title="Customers" sub="Everyone who has placed an order, grouped by mobile number." />
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 p-6">
          <h2 className="font-serif text-[22px]">All Customers ({shown.length})</h2>
          <div className="ml-auto flex flex-wrap gap-3">
            <div className="relative"><Icon name="search" size={16} className="absolute left-3 top-3.5 text-[#7a7168]" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email or phone…" aria-label="Search customers" className={`${field} w-[280px] pl-9`} /></div>
            <button onClick={() => copyText(emails.join(", "), notify, "Customer emails copied")} className="inline-flex items-center gap-2 rounded-xl border border-[#b9dfc4] bg-[#eefaf1] px-4 py-2.5 text-[14px] font-medium text-[#1e7a34]"><Icon name="copy" size={16} />Copy Emails ({emails.length})</button>
          </div>
        </div>
        {err && <p role="alert" className="px-6 pb-4 text-[#b3261e]">{err}</p>}
        {list === null ? <Empty>Loading…</Empty> : !shown.length ? <Empty>No customers yet.</Empty> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[820px] border-t border-black/[0.06] text-[15px]">
            <thead className="bg-[#fafafa]"><tr><th className={th}>Customer</th><th className={th}>Contact</th><th className={th}>Location</th><th className={th}>Orders</th><th className={th}>Total Spent</th><th className={th}>Last Order</th></tr></thead>
            <tbody>{shown.map((c) => (
              <tr key={c.phone} className="border-t border-black/[0.06]">
                <td className="px-4 py-4 font-semibold">{c.name}{c.orders > 1 && <span className="ml-2 rounded-full bg-[#f6e6d8] px-2 py-0.5 text-[12px] font-medium text-[#8a4f26]">Repeat</span>}</td>
                <td className="px-4 py-4"><a href={waLink(c.phone, `Hi ${c.name}, this is Baromaaz!`)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-[#5d5650] hover:underline"><Icon name="phone" size={14} className="text-[#d63384]" />{c.phone}</a>{c.email && <p className="flex items-center gap-1 break-all text-[#5d5650]">{c.email}<CopyButton text={c.email} notify={notify} what="Email copied" className="text-[#1565c0]" /></p>}</td>
                <td className="px-4 py-4 text-[#5d5650]">{c.city || "-"}</td>
                <td className="px-4 py-4">{c.orders}</td>
                <td className="px-4 py-4 font-semibold">{formatPrice(c.spent)}</td>
                <td className="px-4 py-4 text-[#7a7168]">{dateOnly(c.last)}</td>
              </tr>))}</tbody>
          </table></div>
        )}
      </Card>
    </>
  );
}
