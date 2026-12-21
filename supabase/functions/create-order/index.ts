// Creates a Razorpay order for the customer's bag.
// The amount is worked out here from the products table, never taken from the browser.
//
// Secrets (Supabase dashboard → Edge Functions → Secrets):
//   RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET   from Razorpay → Account & Settings → API Keys
//   ALLOWED_ORIGIN (optional)              e.g. https://example.github.io ; defaults to *
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function istDate(offsetDays = 0) {
  // Today's date in India (UTC+5:30) as YYYY-MM-DD, shifted by offsetDays.
  const d = new Date(Date.now() + 5.5 * 3600_000 + offsetDays * 86400_000);
  return d.toISOString().slice(0, 10);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const keyId = Deno.env.get("RAZORPAY_KEY_ID");
  const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
  if (!keyId || !keySecret) return json({ error: "Payments are not configured" }, 503);

  let input: Record<string, unknown>;
  try {
    input = await req.json();
  } catch {
    return json({ error: "Invalid request" }, 400);
  }

  const order = {
    buyer_email: text(input.email, 254).toLowerCase(),
    buyer_phone: text(input.buyer_phone, 10),
    recipient_name: text(input.name, 100),
    recipient_phone: text(input.phone, 10),
    address: text(input.address, 500),
    pin: text(input.pin, 6),
    delivery_date: text(input.date, 10),
    note: text(input.note, 500) || null,
  };
  const problems: string[] = [];
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(order.buyer_email)) problems.push("email");
  if (!/^[6-9]\d{9}$/.test(order.buyer_phone)) problems.push("buyer_phone");
  if (!order.recipient_name) problems.push("name");
  if (!/^[6-9]\d{9}$/.test(order.recipient_phone)) problems.push("phone");
  if (order.address.length < 10) problems.push("address");
  if (!/^[1-9]\d{5}$/.test(order.pin)) problems.push("pin");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(order.delivery_date) || order.delivery_date < istDate(1) || order.delivery_date > istDate(60))
    problems.push("date");

  const items = Array.isArray(input.items) ? input.items : [];
  const wanted = new Map<number, number>();
  for (const item of items.slice(0, 50)) {
    const id = Number((item as { id?: unknown })?.id), qty = Number((item as { quantity?: unknown })?.quantity);
    if (!Number.isInteger(id) || !Number.isInteger(qty) || qty < 1 || qty > 20) {
      problems.push("items");
      break;
    }
    wanted.set(id, Math.min(20, (wanted.get(id) ?? 0) + qty));
  }
  if (!wanted.size) problems.push("items");
  if (problems.length) return json({ error: "Please check your details and try again.", fields: [...new Set(problems)] }, 400);

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  const { data: products, error: productError } = await db
    .from("products")
    .select("id, name, price")
    .in("id", [...wanted.keys()])
    .eq("active", true);
  if (productError) return json({ error: "Could not load products" }, 500);
  if (products.length !== wanted.size) return json({ error: "Some gifts are no longer available", fields: ["items"] }, 409);

  const lines = products.map((p) => ({ product_id: p.id, name: p.name, unit_price: p.price, quantity: wanted.get(p.id)! }));
  const amount = lines.reduce((sum, l) => sum + l.unit_price * l.quantity, 0) * 100; // paise
  // The shop page shows prices from products.json. If that file and this table disagree,
  // stop rather than charge a different total from the one the customer saw.
  if (typeof input.total === "number" && input.total * 100 !== amount) {
    return json({ error: "Prices have changed. Please refresh the page and check your bag.", fields: ["items"] }, 409);
  }

  const { data: saved, error: orderError } = await db
    .from("orders")
    .insert({ ...order, amount, currency: "INR" })
    .select("id, order_no")
    .single();
  if (orderError) return json({ error: "Could not save order" }, 500);

  const { error: itemsError } = await db.from("order_items").insert(lines.map((l) => ({ ...l, order_id: saved.id })));
  if (itemsError) {
    await db.from("orders").delete().eq("id", saved.id);
    return json({ error: "Could not save order" }, 500);
  }

  const rp = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { Authorization: "Basic " + btoa(`${keyId}:${keySecret}`), "Content-Type": "application/json" },
    body: JSON.stringify({ amount, currency: "INR", receipt: saved.order_no, notes: { order_no: saved.order_no } }),
  });
  if (!rp.ok) {
    console.error("Razorpay order failed", rp.status, await rp.text());
    await db.from("orders").delete().eq("id", saved.id);
    return json({ error: "Payment provider unavailable" }, 502);
  }
  const razorpayOrder = await rp.json();
  await db.from("orders").update({ razorpay_order_id: razorpayOrder.id }).eq("id", saved.id);

  return json({
    id: saved.order_no,
    key: keyId,
    order_id: razorpayOrder.id,
    amount,
    currency: "INR",
    prefill: { email: order.buyer_email, contact: order.buyer_phone },
  });
});
