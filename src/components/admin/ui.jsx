"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./AdminIcons";

// ───────── formatting (all in India time) ─────────
const TZ = "Asia/Kolkata";
const d = (iso) => new Date(iso);
export const fmtDate = (iso) => (iso ? d(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: TZ }) : "");
export const fmtTime = (iso) => (iso ? d(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ }).toLowerCase() : "");
export const fmtDateTime = (iso) => (iso ? `${fmtDate(iso)}, ${fmtTime(iso)}` : "");
// 25/08/26, 12:06 am
export const fmtShort = (iso) => (iso ? `${d(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: TZ })}, ${fmtTime(iso)}` : "");
// 11/10/2026
export const fmtNumeric = (iso) => (iso ? d(iso).toLocaleDateString("en-GB", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: TZ }) : "");
export const longToday = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: TZ }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return `${p.weekday}, ${p.day} ${p.month} ${p.year}`;
};

// ───────── time-range filter shared by Orders / Abandoned carts ─────────
export const TIME_OPTIONS = [["all", "All Time"], ["today", "Today"], ["7d", "Last 7 Days"], ["30d", "Last 30 Days"], ["month", "This Month"]];
export function inRange(iso, range) {
  if (range === "all" || !iso) return true;
  const day = (x) => new Date(x).toLocaleDateString("en-CA", { timeZone: TZ });
  const today = day(Date.now());
  if (range === "today") return day(iso) === today;
  if (range === "month") return day(iso).slice(0, 7) === today.slice(0, 7);
  const days = range === "7d" ? 7 : 30;
  return Date.now() - new Date(iso).getTime() <= days * 86400000;
}

// ───────── clipboard & emails ─────────
export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
export const uniqEmails = (list) => [...new Set(list.map((e) => String(e || "").trim().toLowerCase()).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)))];

export const matches = (q, ...fields) => {
  const needle = String(q || "").trim().toLowerCase();
  return !needle || fields.some((f) => String(f ?? "").toLowerCase().includes(needle));
};

// ───────── small building blocks ─────────
export function Card({ className = "", children }) {
  return <section className={`rounded-2xl border border-bz-line bg-white shadow-[0_1px_2px_rgba(60,40,20,0.04)] ${className}`}>{children}</section>;
}

export function CardHead({ title, count, subtitle, children }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 px-6 pt-6">
      <div className="min-w-0">
        <h2 className="font-serif text-[26px] font-semibold leading-tight tracking-[0.01em] text-ink">{title}{count !== undefined && <span> ({count})</span>}</h2>
        {subtitle && <p className="mt-1.5 text-[14px] text-ink-muted">{subtitle}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </div>
  );
}

const TONES = {
  green: "bg-[#e5f4ea] text-[#1f7a3d]",
  red: "bg-[#fde8e8] text-[#c0262d]",
  amber: "bg-[#fff2d3] text-[#a15c00]",
  blue: "bg-[#e6efff] text-[#1d4ed8]",
  purple: "bg-[#f1e8ff] text-[#7e22ce]",
  orange: "bg-[#ffece0] text-[#c2410c]",
  gray: "bg-[#efece8] text-ink-soft",
};
export function Pill({ tone = "gray", children, className = "" }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-3 py-1 text-[12.5px] font-semibold ${TONES[tone]} ${className}`}>{children}</span>;
}

// Button styles used across the dashboard
export const btn = {
  brown: "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-bz-brown px-5 text-[14px] font-semibold text-white transition hover:bg-bz-dark disabled:cursor-not-allowed disabled:opacity-50",
  blue: "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-xl bg-[#1d6fe0] px-5 text-[14px] font-semibold text-white transition hover:bg-[#165cc0] disabled:cursor-not-allowed disabled:opacity-50",
  gray: "inline-flex min-h-[40px] items-center justify-center gap-2 rounded-full bg-[#f1eeea] px-5 text-[14px] font-semibold text-ink transition hover:bg-[#e8e3dd] disabled:cursor-not-allowed disabled:opacity-50",
  copy: "inline-flex min-h-[38px] items-center justify-center gap-2 rounded-lg border border-[#cfe0fa] bg-[#f1f6ff] px-4 text-[13.5px] font-medium text-[#1d4ed8] transition hover:bg-[#e3edff] disabled:cursor-not-allowed disabled:opacity-50",
  copyGreen: "inline-flex min-h-[38px] items-center justify-center gap-2 rounded-lg border border-[#9fd9b4] bg-[#f1fbf4] px-4 text-[13.5px] font-medium text-[#1f7a3d] transition hover:bg-[#e2f6e8] disabled:cursor-not-allowed disabled:opacity-50",
  tiny: "inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg border border-bz-line bg-white px-3 text-[13px] font-medium text-ink-soft transition hover:bg-bz-mist disabled:cursor-not-allowed disabled:opacity-50",
  tinyGreen: "inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg border border-[#bfe6cc] bg-[#f1fbf4] px-3 text-[13px] font-medium text-[#1f7a3d] transition hover:bg-[#e2f6e8] disabled:cursor-not-allowed disabled:opacity-50",
  tinyBlue: "inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg border border-[#cfe0fa] bg-[#f1f6ff] px-3 text-[13px] font-medium text-[#1d4ed8] transition hover:bg-[#e3edff] disabled:cursor-not-allowed disabled:opacity-50",
  tinyRed: "inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg border border-[#f4c5c5] bg-[#fff1f1] px-3 text-[13px] font-medium text-[#c0262d] transition hover:bg-[#fde3e3] disabled:cursor-not-allowed disabled:opacity-50",
  tinyAmber: "inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-lg border border-[#f0d9a6] bg-[#fff8e6] px-3 text-[13px] font-medium text-[#a15c00] transition hover:bg-[#ffefc7] disabled:cursor-not-allowed disabled:opacity-50",
};

export const field = "h-[44px] w-full rounded-xl border border-[#e4ddd5] bg-white px-4 text-[15px] text-ink placeholder:text-[#9b8f86] focus:border-bz-brown focus:outline-none focus:ring-2 focus:ring-bz-brown/15";
export const fieldSm = "h-[42px] rounded-xl border border-[#e4ddd5] bg-white px-3.5 text-[14px] text-ink placeholder:text-[#9b8f86] focus:border-bz-brown focus:outline-none focus:ring-2 focus:ring-bz-brown/15";
export const th = "px-5 py-4 text-left text-[12px] font-semibold uppercase leading-snug tracking-[0.08em] text-ink-soft";
export const td = "px-5 py-5 align-middle text-[14.5px] text-ink";

// Copies a list of emails (de-duplicated) and tells the admin how many.
export function CopyEmailsButton({ emails, label = "Copy Filtered Emails", notify, tone = "green" }) {
  const list = uniqEmails(emails);
  return (
    <button
      type="button"
      disabled={!list.length}
      onClick={async () => {
        const ok = await copyText(list.join(", "));
        notify(ok ? `Copied ${list.length} email${list.length === 1 ? "" : "s"}` : "Could not copy — your browser blocked it.", ok ? undefined : "error");
      }}
      className={tone === "blue" ? btn.copy : btn.copyGreen}
    >
      <Icon name="copy" size={16} /> {label} ({list.length})
    </button>
  );
}

// Tiny copy icon next to an email / phone number
export function CopyIcon({ text, notify, label = "Copied" }) {
  return (
    <button type="button" onClick={async () => notify((await copyText(text)) ? label : "Could not copy")} aria-label={`Copy ${text}`} title="Copy" className="inline-flex shrink-0 rounded p-1 text-[#8a7f76] transition hover:bg-bz-mist hover:text-bz-brown">
      <Icon name="copy" size={15} />
    </button>
  );
}

export function EmptyRow({ colSpan, children }) {
  return <tr><td colSpan={colSpan} className="px-6 py-16 text-center text-[15px] text-ink-muted">{children}</td></tr>;
}

export function Loading({ children = "Loading…" }) {
  return <p className="px-6 py-14 text-center text-[15px] text-ink-muted">{children}</p>;
}

// ───────── dialog ─────────
export function Modal({ title, onClose, children, wide = false, footer }) {
  const ref = useRef(null);
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current?.focus();
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[200] flex items-end justify-center bg-[#1f1a17]/45 p-0 sm:items-center sm:p-6" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={title} className={`flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-2xl outline-none sm:rounded-2xl ${wide ? "sm:max-w-4xl" : "sm:max-w-xl"}`}>
        <div className="flex items-center justify-between gap-4 border-b border-bz-line px-6 py-4">
          <h2 className="font-serif text-[24px] font-semibold leading-tight">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-2 text-ink-muted hover:bg-bz-mist"><Icon name="x" size={20} /></button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex flex-wrap items-center justify-end gap-3 border-t border-bz-line px-6 py-4">{footer}</div>}
      </div>
    </div>
  );
}

export function ConfirmModal({ title, message, confirmLabel = "Delete", onConfirm, onClose, busy }) {
  return (
    <Modal title={title} onClose={onClose} footer={<>
      <button type="button" onClick={onClose} className={btn.tiny}>Keep it</button>
      <button type="button" disabled={busy} onClick={onConfirm} className="inline-flex min-h-[40px] items-center rounded-xl bg-[#c0262d] px-5 text-[14px] font-semibold text-white hover:bg-[#a31f25] disabled:opacity-50">{busy ? "Working…" : confirmLabel}</button>
    </>}>
      <p className="text-[15px] leading-7 text-ink-soft">{message}</p>
    </Modal>
  );
}

// loads a list once and again when `deps` change; keeps the error text for display
export function useLoad(loader, deps) {
  const [state, setState] = useState({ data: null, error: "" });
  const [n, setN] = useState(0);
  useEffect(() => {
    let live = true;
    loader().then((data) => live && setState({ data, error: "" })).catch((e) => live && e.message !== "Signed out" && setState((s) => ({ ...s, error: e.message })));
    return () => { live = false; };
  }, [...deps, n]); // eslint-disable-line react-hooks/exhaustive-deps
  return [state.data, state.error, () => setN((x) => x + 1)];
}

export const PAGE = 60; // rows shown before "Show more"
export function ShowMore({ shown, total, onMore }) {
  if (shown >= total) return null;
  return (
    <div className="border-t border-bz-line px-6 py-4 text-center">
      <button type="button" onClick={onMore} className={btn.tiny}>Show more ({total - shown} more)</button>
    </div>
  );
}
