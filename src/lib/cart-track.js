// Browser-side helpers that tell the server what is in the shopper's bag, so the admin
// "Abandoned Carts" tab can follow up. Never throws and never blocks shopping.
const SID_KEY = "bz-sid";

export function sessionId() {
  try {
    let id = window.localStorage.getItem(SID_KEY);
    if (!id) {
      id = (window.crypto?.randomUUID?.() || `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`).replace(/-/g, "");
      window.localStorage.setItem(SID_KEY, id);
    }
    return id;
  } catch {
    return "";
  }
}

// items: [{ slug, size, qty }]   customer: { name, phone, email } (any may be empty)
export function trackCart(items, customer = {}) {
  const id = sessionId();
  if (!id) return;
  fetch("/api/cart/track", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sessionId: id, items, customer: { name: customer.name, phone: customer.phone, email: customer.email } }),
    keepalive: true,
  }).catch(() => {});
}
