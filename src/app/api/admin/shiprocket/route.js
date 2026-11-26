import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/admin-auth";
import { pushToShiprocket } from "@/lib/shiprocket";

export const maxDuration = 45;

// { id } → (re)send this order to Shiprocket
export async function POST(req) {
  const denied = await guardAdmin(req, { mutating: true });
  if (denied) return denied;
  let b;
  try { b = await req.json(); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
  if (!b.id) return NextResponse.json({ error: "Missing order" }, { status: 400 });
  const r = await pushToShiprocket("id", b.id);
  if (!r.ok) return NextResponse.json({ error: r.error || "Shiprocket rejected the order." }, { status: 502 });
  return NextResponse.json({ ok: true, awb: r.awb || null, already: Boolean(r.already) });
}
