import "server-only";
import { markPaid } from "./orders";

const auth = () => {
  const id = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID;
  const secret = process.env.RAZORPAY_KEY_SECRET;
  if (!id || !secret) throw new Error("Razorpay keys are not set on the server.");
  return "Basic " + Buffer.from(`${id}:${secret}`).toString("base64");
};
async function rzp(path) {
  const res = await fetch(`https://api.razorpay.com/v1${path}`, { headers: { Authorization: auth() }, signal: AbortSignal.timeout(20000) });
  const d = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(d?.error?.description || `Razorpay error ${res.status}`);
  return d;
}

// Looks at the last 30 days of captured Razorpay payments and marks any order that is still "pending" as paid.
export async function syncRazorpay() {
  const from = Math.floor(Date.now() / 1000) - 30 * 24 * 3600;
  const list = await rzp(`/payments?count=100&from=${from}`);
  let fixed = 0, checked = 0;
  for (const p of list.items || []) {
    if (p.status !== "captured" || !p.order_id) continue;
    checked++;
    const r = await markPaid(p.order_id, p.id, "admin-sync").catch(() => null);
    if (r === "paid") fixed++;
  }
  return { checked, fixed };
}

// For a customer who paid but whose order never turned "paid": enter their payment id (pay_XXXX).
export async function recoverPayment(paymentId) {
  if (!/^pay_[A-Za-z0-9]{6,30}$/.test(paymentId)) throw new Error("A payment ID looks like pay_AbC123…");
  const p = await rzp(`/payments/${paymentId}`);
  if (p.status !== "captured") throw new Error(`That payment is "${p.status}", not captured — nothing to recover.`);
  if (!p.order_id) throw new Error("That payment isn't linked to a shop order.");
  const r = await markPaid(p.order_id, p.id, "admin-recover");
  return { result: r, amount: p.amount / 100 };
}
