import "server-only";
import { supabaseAdmin } from "./supabase";

// A shopper finished checkout → their saved cart is no longer "abandoned".
export async function markCartConverted(sessionId) {
  const sid = String(sessionId || "").replace(/[^\w-]/g, "").slice(0, 64);
  if (!sid) return;
  try {
    await supabaseAdmin().from("abandoned_carts").update({ status: "converted", last_active_at: new Date().toISOString() }).eq("session_id", sid);
  } catch (e) {
    console.error("[cart converted]", e.message);
  }
}
