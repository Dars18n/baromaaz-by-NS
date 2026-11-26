import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/admin-auth";
import { supabaseAdmin } from "@/lib/supabase";

// A cart counts as abandoned once nothing has happened for 30 minutes and no order followed.
export async function GET(req) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const cutoff = new Date(Date.now() - 30 * 60 * 1000).toISOString();
  const { data, error } = await supabaseAdmin().from("abandoned_carts").select("*").eq("status", "open").lt("updated_at", cutoff).order("updated_at", { ascending: false }).limit(500);
  return error ? NextResponse.json({ error: error.message }, { status: 500 }) : NextResponse.json({ carts: data });
}
export async function PATCH(req) {
  const denied = await guardAdmin(req, { mutating: true });
  if (denied) return denied;
  const { id, contacted } = await req.json().catch(() => ({}));
  const { error } = await supabaseAdmin().from("abandoned_carts").update({ contacted: Boolean(contacted) }).eq("id", id);
  return error ? NextResponse.json({ error: error.message }, { status: 500 }) : NextResponse.json({ ok: true });
}
export async function DELETE(req) {
  const denied = await guardAdmin(req, { mutating: true });
  if (denied) return denied;
  const { error } = await supabaseAdmin().from("abandoned_carts").delete().eq("id", new URL(req.url).searchParams.get("id"));
  return error ? NextResponse.json({ error: error.message }, { status: 500 }) : NextResponse.json({ ok: true });
}
