import { NextResponse } from "next/server";
import { guardAdmin } from "@/lib/admin-auth";
import { buildCustomers } from "@/lib/admin-orders";
import { supabaseAdmin } from "@/lib/supabase";

// Unique buyers, worked out from the orders table.
export async function GET(req) {
  const denied = await guardAdmin(req);
  if (denied) return denied;
  const { data, error } = await supabaseAdmin()
    .from("orders")
    .select("id,status,total,created_at,customer_name,customer_email,customer_phone")
    .order("created_at", { ascending: false })
    .limit(5000);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ customers: buildCustomers(data) });
}
