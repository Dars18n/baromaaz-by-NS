import "server-only";

// Small helper for Razorpay's REST API (server only).
export async function rzp(path, { method = "GET", body } = {}) {
  const id = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!id || !secret) throw new Error("Razorpay keys are not set on the server (NEXT_PUBLIC_RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET).");
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method,
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
    headers: { Authorization: "Basic " + Buffer.from(`${id}:${secret}`).toString("base64"), ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data?.error?.description || `Razorpay replied ${res.status}`);
  return data;
}
