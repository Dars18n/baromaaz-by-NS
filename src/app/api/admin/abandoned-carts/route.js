import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase";

export async function GET(req) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const { data, error } = await supabaseAdmin().from("abandoned_carts").select("*").order("last_active_at", { ascending: false }).limit(1000);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ carts: data });
}

// { id, status: "active" | "contacted" | "recovered" }  ("converted" is set automatically when the shopper orders)
export async function PATCH(req) {
  const denied = await guardAdmin(req, { mutating: true });
  if (denied) return denied;
  let b;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
  if (!b.id || !["active", "contacted", "recovered"].includes(b.status)) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { error } = await supabaseAdmin().from("abandoned_carts").update({ status: b.status }).eq("id", b.id);
  return error ? NextResponse.json({ error: error.message }, { status: 500 }) : NextResponse.json({ ok: true });
}
