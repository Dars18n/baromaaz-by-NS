import { NextResponse } from "next/server";
import { supabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";
import { clientIp, hit } from "@/lib/ratelimit";

const clean = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

// Saves a contact-form message so it shows in the admin "Inquiries" tab.
export async function POST(req) {
  if (!hit(`inq:${clientIp(req)}`, { max: 5, windowMs: 10 * 60 * 1000 }).ok) return NextResponse.json({ error: "Too many messages. Please try again later." }, { status: 429 });
  const b = await req.json().catch(() => ({}));
  const name = clean(b.name, 80), message = String(b.message ?? "").trim().slice(0, 2000);
  if (!name || message.length < 3) return NextResponse.json({ error: "Please enter your name and message." }, { status: 400 });
  if (!isSupabaseConfigured) return NextResponse.json({ ok: true });
  const { error } = await supabaseAdmin().from("inquiries").insert({ name, phone: clean(b.phone, 20) || null, email: clean(b.email, 120) || null, topic: clean(b.topic, 60) || null, message });
  if (error) { console.error("[inquiry]", error.message); return NextResponse.json({ error: "Could not save your message." }, { status: 500 }); }
  return NextResponse.json({ ok: true });
}
