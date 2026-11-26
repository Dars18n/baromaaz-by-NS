import { NextResponse } from "next/server";
import { clientIp, hit } from "@/lib/ratelimit";
import { isSupabaseConfigured, supabaseAdmin } from "@/lib/supabase";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const clean = (v, max) => String(v ?? "").replace(/\r/g, "").replace(/[ \t]+/g, " ").trim().slice(0, max);

// Contact form → saved as an inquiry you can read, reply to and resolve in the admin dashboard.
export async function POST(req) {
  if (!hit(`contact:${clientIp(req)}`, { max: 5, windowMs: 10 * 60 * 1000 }).ok)
    return NextResponse.json({ error: "You've sent a few messages already — please try again in a little while or WhatsApp us." }, { status: 429 });
  let b;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
  const name = clean(b.name, 80);
  const email = clean(b.email, 120).toLowerCase();
  const phone = clean(b.phone, 15).replace(/[^\d+]/g, "");
  const subject = clean(b.topic || b.subject, 120) || "General";
  const message = clean(b.message, 3000);
  if (!name) return NextResponse.json({ error: "Please enter your name." }, { status: 400 });
  if (!EMAIL.test(email)) return NextResponse.json({ error: "Please enter a valid email so we can reply." }, { status: 400 });
  if (message.length < 3) return NextResponse.json({ error: "Please write your message." }, { status: 400 });
  if (!isSupabaseConfigured) return NextResponse.json({ error: "Messages aren't available right now. Please WhatsApp us." }, { status: 503 });
  const { error } = await supabaseAdmin().from("inquiries").insert({ name, email, phone: phone || null, subject, message });
  if (error) {
    console.error("[contact]", error.message);
    return NextResponse.json({ error: "Could not send your message. Please try WhatsApp." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
