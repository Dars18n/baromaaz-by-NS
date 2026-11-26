import { NextResponse } from "next/server";
import { supabaseAdmin, isSupabaseConfigured } from "@/lib/supabase";
import { clientIp, hit } from "@/lib/ratelimit";

export async function POST(req) {
  if (!hit(`sub:${clientIp(req)}`, { max: 5, windowMs: 10 * 60 * 1000 }).ok) return NextResponse.json({ error: "Too many tries. Please wait a few minutes." }, { status: 429 });
  const { email } = await req.json().catch(() => ({}));
  const e = String(email ?? "").trim().toLowerCase().slice(0, 120);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  if (!isSupabaseConfigured) return NextResponse.json({ ok: true });
  const { error } = await supabaseAdmin().from("newsletter_subscribers").upsert({ email: e }, { onConflict: "email", ignoreDuplicates: true });
  return error ? NextResponse.json({ error: "Could not subscribe right now." }, { status: 500 }) : NextResponse.json({ ok: true });
}
