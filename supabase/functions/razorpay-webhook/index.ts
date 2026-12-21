// Razorpay webhook: marks orders paid (or failed) even if the customer closed the tab
// before the checkout page could call verify-payment.
//
// In Razorpay → Account & Settings → Webhooks, add:
//   URL:    https://<project-ref>.supabase.co/functions/v1/razorpay-webhook
//   Events: payment.captured, order.paid, payment.failed
//   Secret: any long random string; store the same value as the RAZORPAY_WEBHOOK_SECRET secret.
import { createClient } from "npm:@supabase/supabase-js@2";

async function hmacHex(secret: string, message: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405 });
  const secret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET");
  if (!secret) return new Response("Webhook not configured", { status: 503 });

  const raw = await req.text(); // the signature covers the exact bytes sent
  const signature = req.headers.get("x-razorpay-signature") ?? "";
  if (!safeEqual(await hmacHex(secret, raw), signature)) return new Response("Invalid signature", { status: 400 });

  let event: { event?: string; payload?: { payment?: { entity?: { id?: string; order_id?: string; amount?: number } } } };
  try {
    event = JSON.parse(raw);
  } catch {
    return new Response("Invalid body", { status: 400 });
  }
  const payment = event.payload?.payment?.entity;
  if (!payment?.order_id) return new Response("ok"); // an event we don't use

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  if (event.event === "payment.captured" || event.event === "order.paid") {
    const { data: order } = await db.from("orders").select("amount").eq("razorpay_order_id", payment.order_id).maybeSingle();
    if (order && payment.amount !== undefined && payment.amount !== order.amount) {
      console.error("Amount mismatch", payment.order_id, payment.amount, order.amount);
      return new Response("ok");
    }
    await db
      .from("orders")
      .update({ status: "paid", razorpay_payment_id: payment.id, paid_at: new Date().toISOString() })
      .eq("razorpay_order_id", payment.order_id)
      .neq("status", "paid");
  } else if (event.event === "payment.failed") {
    // A customer can retry in the same checkout, so never overwrite a later success.
    await db.from("orders").update({ status: "failed" }).eq("razorpay_order_id", payment.order_id).eq("status", "created");
  }
  return new Response("ok");
});
