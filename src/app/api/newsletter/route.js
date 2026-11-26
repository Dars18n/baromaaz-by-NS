import { NextResponse } from "next/server";
import { clientIp, hit } from "@/lib/ratelimit";
import { isSupabaseConfigured, supabaseAdmin } from "@/lib/supabase";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Footer newsletter box → newsletter_subscribers (visible in the admin "Subscribers" tab).
export async function POST(req) {
  if (!hit(`news:${clientIp(req)}`, { max: 8, windowMs: 10 * 60 * 1000 }).ok)
    return NextResponse.json({ error: "Please try again in a few minutes." }, { status: 429 });
  let b;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
  const email = String(b.email || "").trim().toLowerCase().slice(0, 120);
  if (!EMAIL.test(email)) return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  if (!isSupabaseConfigured) return NextResponse.json({ error: "Sign-ups are opening soon." }, { status: 503 });
  // already subscribed is fine — same friendly answer
  const { error } = await supabaseAdmin().from("newsletter_subscribers").upsert({ email }, { onConflict: "email", ignoreDuplicates: true });
  if (error) {
    console.error("[newsletter]", error.message);
    return NextResponse.json({ error: "Could not subscribe right now. Please try again." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
