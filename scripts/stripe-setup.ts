/**
 * Creates Gompilot's Stripe products, monthly prices and Customer Portal, and stores the price ids in `plans`.
 *   npm run stripe:setup              # shows what it would do, writes nothing
 *   npm run stripe:setup -- --apply   # does it
 * Safe to repeat: everything is found by lookup key or metadata first. The Stripe account is shared with other apps,
 * so this only ever touches objects carrying metadata.app = "gompilot".
 */
import "dotenv/config";
import Stripe from "stripe";
import mysql from "mysql2/promise";

const APPLY = process.argv.includes("--apply");
const APP = "gompilot";

async function main() {
  const key = process.env.STRIPE_SECRET_KEY || "";
  if (!key) throw new Error("STRIPE_SECRET_KEY is missing");
  const stripe = new Stripe(key);
  console.log(`${/^(sk|rk)_live_/.test(key) ? "LIVE" : "TEST"} mode · ${APPLY ? "applying" : "dry run (add --apply to write)"}\n`);
  const db = await mysql.createConnection({ host: process.env.DB_HOST, port: Number(process.env.DB_PORT || 4000), user: process.env.DB_USER, password: process.env.DB_PASSWORD, database: process.env.DB_NAME, ssl: process.env.DB_SSL === "false" ? undefined : { minVersion: "TLSv1.2" } });
  try {
    const [plans] = (await db.query("SELECT plan_key, name, price_cents, currency, stripe_price_id FROM plans WHERE plan_key IN ('pro', 'agency') ORDER BY sort_order")) as any;
    const items: Array<{ product: string; price: string }> = [];
    for (const p of plans) {
      const lookup = `${APP}_${p.plan_key}_monthly`;
      const amount = Number(p.price_cents);
      let price: Stripe.Price | undefined = (await stripe.prices.list({ lookup_keys: [lookup], active: true, limit: 1 })).data[0];
      if (price && price.metadata.app !== APP) throw new Error(`${lookup} belongs to something else; not touching it`);
      const matches = price && price.unit_amount === amount && price.currency === p.currency;
      console.log(`${p.name}: ${amount / 100} ${p.currency}/month · ${matches ? `ok (${price!.id})` : price ? "price changed, will create a new one (current subscribers keep theirs)" : "will create"}`);
      if (!APPLY) continue;
      if (!matches) {
        const product = price ? (typeof price.product === "string" ? price.product : price.product.id) : (await stripe.products.create({ name: `Gompilot ${p.name}`, metadata: { app: APP, plan: p.plan_key } }, { idempotencyKey: `${lookup}_product` })).id;
        price = await stripe.prices.create({ product, unit_amount: amount, currency: p.currency, recurring: { interval: "month" }, lookup_key: lookup, transfer_lookup_key: true, metadata: { app: APP, plan: p.plan_key } });
      }
      if (p.stripe_price_id !== price!.id) await db.execute("UPDATE plans SET stripe_price_id = ? WHERE plan_key = ?", [price!.id, p.plan_key]);
      items.push({ product: typeof price!.product === "string" ? price!.product : price!.product.id, price: price!.id });
    }
    if (!APPLY) return;
    const base = (process.env.PUBLIC_APP_URL || "https://gompilot.com").replace(/\/+$/, "");
    const params = {
      business_profile: { headline: "Gompilot", privacy_policy_url: `${base}/privacy`, terms_of_service_url: `${base}/terms` },
      features: {
        invoice_history: { enabled: true },
        payment_method_update: { enabled: true },
        customer_update: { enabled: true, allowed_updates: ["email", "address", "tax_id"] },
        subscription_cancel: { enabled: true, mode: "at_period_end" },
        subscription_update: { enabled: true, default_allowed_updates: ["price"], proration_behavior: "create_prorations", products: items.map((i) => ({ product: i.product, prices: [i.price] })) },
      },
      metadata: { app: APP },
    } satisfies Stripe.BillingPortal.ConfigurationCreateParams;
    const found = (await stripe.billingPortal.configurations.list({ limit: 100 })).data.find((c) => c.metadata?.app === APP);
    const cfg = found ? await stripe.billingPortal.configurations.update(found.id, params) : await stripe.billingPortal.configurations.create(params);
    console.log(`\nPortal ready. Set STRIPE_PORTAL_CONFIG_ID=${cfg.id}`);
    console.log(`Webhook: ${base}/api/webhooks/stripe with customer.subscription.created/updated/deleted, invoice.paid, invoice.payment_failed → STRIPE_WEBHOOK_SECRET`);
  } finally {
    await db.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
