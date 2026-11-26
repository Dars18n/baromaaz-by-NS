"use client";

import { useState } from "react";

// Footer sign-up → saved to the admin "Subscribers" tab.
export default function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState({ status: "idle", message: "" });

  const submit = async (e) => {
    e.preventDefault();
    setState({ status: "busy", message: "" });
    try {
      const res = await fetch("/api/newsletter", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email }) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Could not subscribe right now.");
      setEmail("");
      setState({ status: "done", message: "You're on the list — watch for the next drop." });
    } catch (err) {
      setState({ status: "error", message: err.message });
    }
  };

  return (
    <form onSubmit={submit} className="mt-8 max-w-sm">
      <label htmlFor="nl-email" className="text-[12px] font-medium uppercase tracking-[0.2em] text-ivory" style={{ fontFamily: "Jost, sans-serif" }}>First to know about the next drop</label>
      <div className="mt-3 flex">
        <input id="nl-email" type="email" required autoComplete="email" placeholder="Your email" value={email} onChange={(e) => setEmail(e.target.value)} className="min-h-[46px] min-w-0 flex-1 border border-ivory/30 bg-transparent px-3 text-[14px] text-ivory placeholder:text-ivory/50 focus:border-ivory focus:outline-none" />
        <button type="submit" disabled={state.status === "busy"} className="min-h-[46px] bg-ivory px-4 text-[12px] font-medium uppercase tracking-[0.16em] text-ink transition-colors hover:bg-terracotta-light disabled:opacity-60">{state.status === "busy" ? "…" : "Subscribe"}</button>
      </div>
      {state.message && <p role="status" className={`mt-2 text-xs ${state.status === "error" ? "text-terracotta-light" : "text-ivory/80"}`}>{state.message}</p>}
    </form>
  );
}
