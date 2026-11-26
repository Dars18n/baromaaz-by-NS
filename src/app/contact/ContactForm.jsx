"use client";

import { useState } from "react";
import { SITE } from "@/lib/site";

const TOPICS = ["Order enquiry", "Sizing & fit", "Returns & exchanges", "Styling help", "Collaborations & press", "Something else"];

export default function ContactForm() {
  const [f, setF] = useState({ name: "", email: "", phone: "", topic: TOPICS[0], message: "" });
  const [state, setState] = useState({ status: "idle", error: "" }); // idle | sending | sent
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const viaWhatsApp = () => {
    const form = document.getElementById("contact-form");
    if (!form.reportValidity()) return;
    const body = `${f.message}\n\n— ${f.name}${f.phone ? `\n${f.phone}` : ""}`;
    window.open(`${SITE.whatsappLink}?text=${encodeURIComponent(`${f.topic}\n\n${body}`)}`, "_blank", "noopener");
  };

  const submit = async (e) => {
    e.preventDefault();
    setState({ status: "sending", error: "" });
    try {
      const res = await fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(f) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not send your message.");
      setState({ status: "sent", error: "" });
      setF({ name: "", email: "", phone: "", topic: TOPICS[0], message: "" });
    } catch (err) {
      setState({ status: "idle", error: err.message });
    }
  };

  if (state.status === "sent") {
    return (
      <div className="mt-6 bg-beige px-6 py-8" role="status">
        <p className="font-serif text-2xl">Thank you — your message is with us.</p>
        <p className="mt-2 text-[15px] leading-7 text-ink-soft">We&rsquo;ll reply to your email within one working day. For anything urgent, WhatsApp us on <a href={SITE.whatsappLink} className="underline" target="_blank" rel="noopener noreferrer">{SITE.whatsapp}</a>.</p>
        <button type="button" onClick={() => setState({ status: "idle", error: "" })} className="mt-5 text-xs uppercase tracking-[0.16em] underline underline-offset-4">Send another message</button>
      </div>
    );
  }

  return (
    <form id="contact-form" onSubmit={submit} className="mt-6 grid gap-5 sm:grid-cols-2">
      <div><label htmlFor="c-name" className="label">Name</label><input id="c-name" required autoComplete="name" value={f.name} onChange={set("name")} className="input" /></div>
      <div><label htmlFor="c-email" className="label">Email</label><input id="c-email" type="email" required autoComplete="email" value={f.email} onChange={set("email")} className="input" /></div>
      <div><label htmlFor="c-phone" className="label">Phone (optional)</label><input id="c-phone" type="tel" autoComplete="tel" value={f.phone} onChange={set("phone")} className="input" /></div>
      <div>
        <label htmlFor="c-topic" className="label">Topic</label>
        <select id="c-topic" value={f.topic} onChange={set("topic")} className="input">
          {TOPICS.map((t) => <option key={t}>{t}</option>)}
        </select>
      </div>
      <div className="sm:col-span-2"><label htmlFor="c-msg" className="label">Message</label><textarea id="c-msg" required rows={5} value={f.message} onChange={set("message")} className="input py-3" /></div>
      {state.error && <p role="alert" className="text-sm text-terracotta-dark sm:col-span-2">{state.error}</p>}
      <div className="flex flex-wrap gap-3 sm:col-span-2">
        <button type="submit" disabled={state.status === "sending"} className="btn-dark">{state.status === "sending" ? "Sending…" : "Send message"}</button>
        <button type="button" onClick={viaWhatsApp} className="btn-outline">Send on WhatsApp</button>
      </div>
      <p className="text-xs text-ink-muted sm:col-span-2">We reply by email within one working day. Prefer WhatsApp? Use the second button — it opens WhatsApp with your message ready to send.</p>
    </form>
  );
}
