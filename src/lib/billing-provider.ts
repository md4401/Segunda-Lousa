import "server-only";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { subscriptions, invoices, billingEvents, memberships } from "@/db/schema";
import { env } from "@/lib/env";
import { notify } from "@/lib/audit";
import { PLANS, annualPriceCents, daysForPayment, type Interval } from "@/lib/core/plans";
import { rs } from "@/lib/rust";

export type ProviderName = "stripe" | "mercadopago" | "mock" | "none";
export function providerName(): ProviderName {
  const p = process.env.BILLING_PROVIDER;
  if (p === "stripe" && process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_PROFESSOR) return "stripe";
  if (p === "mercadopago" && process.env.MERCADOPAGO_ACCESS_TOKEN) return "mercadopago";
  if (p === "mock" && process.env.NODE_ENV !== "production") return "mock";
  if (p === "mock" && process.env.ALLOW_MOCK_BILLING === "1") return "mock";
  return "none";
}

const stripe = async (path: string, body?: Record<string, string>, method = "POST") => {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method, headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: body ? new URLSearchParams(body).toString() : undefined,
  });
  const j = await res.json();
  if (!res.ok) throw new Error(j?.error?.message ?? `Stripe ${res.status}`);
  return j;
};

/** Inicia a contratação do plano Professor. Mock ativa direto (somente fora de produção). */
export async function startCheckout(orgId: string, email: string, interval: Interval = "mensal"): Promise<{ url: string } | { activated: true } | { error: string }> {
  const prov = providerName();
  const annual = interval === "anual";
  const priceCents = annual ? annualPriceCents() : PLANS.teacher.priceCents!;
  if (prov === "none") return { error: "O pagamento online ainda não está disponível neste ambiente. Solicite a contratação e entraremos em contato." };
  if (prov === "mock") {
    const now = new Date();
    await db.update(subscriptions).set({ plan: "teacher", status: "active", periodStart: now, periodEnd: new Date(now.getTime() + (annual ? 365 : 30) * 864e5), cancelAtPeriodEnd: false, graceUntil: null, provider: "mock", limits: null }).where(eq(subscriptions.orgId, orgId));
    await db.insert(invoices).values({ orgId, amountCents: priceCents, status: "paid", description: annual ? "Plano Professor — anual (teste)" : "Plano Professor — mensal (teste)" });
    return { activated: true };
  }
  if (prov === "mercadopago") {
    // Checkout Pro: pagamento do mês (30 dias de acesso). O webhook confirma consultando o pagamento direto na API do Mercado Pago.
    const res = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST", headers: { Authorization: `Bearer ${process.env.MERCADOPAGO_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        items: [{ id: "plano-professor", title: annual ? "Segunda Lousa — Plano Professor (12 meses)" : "Segunda Lousa — Plano Professor (30 dias)", quantity: 1, currency_id: "BRL", unit_price: priceCents / 100 }],
        payer: { email }, external_reference: orgId, metadata: { orgId, interval },
        notification_url: `${env.appUrl()}/api/billing/mercadopago`,
        back_urls: { success: `${env.appUrl()}/app/plano?ok=1`, pending: `${env.appUrl()}/app/plano?ok=1`, failure: `${env.appUrl()}/app/plano?cancel=1` },
        auto_return: "approved", statement_descriptor: "SEGUNDA LOUSA",
      }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok || !j.init_point) { console.error("Mercado Pago falhou", res.status, JSON.stringify(j).slice(0, 300)); return { error: "Não foi possível abrir o pagamento agora. Tente novamente em instantes." }; }
    return { url: j.init_point as string };
  }
  const price = annual ? process.env.STRIPE_PRICE_PROFESSOR_ANUAL : process.env.STRIPE_PRICE_PROFESSOR;
  if (!price) return { error: "O plano anual ainda não está disponível. Use o plano mensal ou tente mais tarde." };
  const s = await stripe("checkout/sessions", {
    mode: "subscription", "line_items[0][price]": price, "metadata[interval]": interval, "subscription_data[metadata][interval]": interval, "line_items[0][quantity]": "1",
    customer_email: email, client_reference_id: orgId, "subscription_data[metadata][orgId]": orgId,
    success_url: `${env.appUrl()}/app/plano?ok=1`, cancel_url: `${env.appUrl()}/app/plano?cancel=1`, locale: "pt-BR",
    // chave de idempotência por org evita sessões duplicadas em cliques repetidos
  });
  return { url: s.url as string };
}

export async function cancelAtPeriodEnd(orgId: string) {
  const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.orgId, orgId)).limit(1);
  if (!sub || sub.plan === "free") return;
  if (sub.provider === "stripe" && sub.providerRef) await stripe(`subscriptions/${sub.providerRef}`, { cancel_at_period_end: "true" });
  await db.update(subscriptions).set({ cancelAtPeriodEnd: true, status: "canceling" }).where(eq(subscriptions.orgId, orgId));
}

export async function reactivate(orgId: string) {
  const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.orgId, orgId)).limit(1);
  if (!sub || !sub.cancelAtPeriodEnd) return; // reativar sem duplicar assinatura/cobrança
  if (sub.provider === "stripe" && sub.providerRef) await stripe(`subscriptions/${sub.providerRef}`, { cancel_at_period_end: "false" });
  await db.update(subscriptions).set({ cancelAtPeriodEnd: false, status: "active" }).where(eq(subscriptions.orgId, orgId));
}

export const verifyStripeSignature = (payload: string, header: string, secret: string, toleranceSec = 300) =>
  rs<boolean>("verifyStripeSignature", payload, header, secret, toleranceSec, Date.now()); // HMAC no núcleo Rust (servicos.rs)

type StripeEvent = { id: string; type: string; data: { object: Record<string, unknown> } };

/** Processa eventos de forma idempotente: o mesmo evento nunca duplica benefício ou fatura. */
export async function handleStripeEvent(ev: StripeEvent) {
  const inserted = await db.insert(billingEvents).values({ id: ev.id, type: ev.type, payload: ev as unknown as object }).onConflictDoNothing().returning({ id: billingEvents.id });
  if (!inserted.length) return { duplicate: true };
  const o = ev.data.object as Record<string, any>;  
  const orgIdOf = async (): Promise<string | null> => {
    if (o.client_reference_id) return String(o.client_reference_id);
    if (o.metadata?.orgId) return String(o.metadata.orgId);
    const ref = String(o.subscription ?? o.id ?? "");
    if (ref) { const [s] = await db.select().from(subscriptions).where(eq(subscriptions.providerRef, ref)).limit(1); if (s) return s.orgId; }
    return null;
  };
  const orgId = await orgIdOf();
  if (!orgId) return { ignored: true };
  const owner = async () => (await db.select({ u: memberships.userId }).from(memberships).where(eq(memberships.orgId, orgId)).limit(1))[0]?.u;
  switch (ev.type) {
    case "checkout.session.completed": {
      const now = new Date();
      await db.update(subscriptions).set({ plan: "teacher", status: "active", provider: "stripe", providerRef: String(o.subscription ?? ""), periodStart: now, periodEnd: new Date(now.getTime() + (o.metadata?.interval === "anual" ? 366 : 31) * 864e5), cancelAtPeriodEnd: false, graceUntil: null, limits: null }).where(eq(subscriptions.orgId, orgId));
      const u = await owner(); if (u) await notify(u, "pagamento", "Pagamento confirmado", "Seu plano Professor está ativo.", "/app/plano");
      break;
    }
    case "invoice.paid": {
      const end = o.lines?.data?.[0]?.period?.end; const start = o.lines?.data?.[0]?.period?.start;
      await db.update(subscriptions).set({ status: "active", graceUntil: null, ...(end ? { periodEnd: new Date(end * 1000) } : {}), ...(start ? { periodStart: new Date(start * 1000) } : {}) }).where(eq(subscriptions.orgId, orgId));
      await db.insert(invoices).values({ orgId, amountCents: Number(o.amount_paid ?? 0), status: "paid", description: "Plano Professor — mensal" });
      break;
    }
    case "invoice.payment_failed": {
      await db.update(subscriptions).set({ status: "past_due", graceUntil: new Date(Date.now() + 7 * 864e5) }).where(eq(subscriptions.orgId, orgId));
      await db.insert(invoices).values({ orgId, amountCents: Number(o.amount_due ?? 0), status: "failed", description: "Falha no pagamento" });
      const u = await owner(); if (u) await notify(u, "pagamento", "Falha no pagamento", "Atualize a forma de pagamento. Você tem 7 dias de regularização.", "/app/plano");
      break;
    }
    case "customer.subscription.deleted": {
      await db.update(subscriptions).set({ plan: "free", status: "canceled", cancelAtPeriodEnd: false }).where(eq(subscriptions.orgId, orgId));
      break;
    }
    case "customer.subscription.updated": {
      const end = o.current_period_end;
      await db.update(subscriptions).set({ cancelAtPeriodEnd: !!o.cancel_at_period_end, status: o.cancel_at_period_end ? "canceling" : o.status === "past_due" ? "past_due" : "active", ...(end ? { periodEnd: new Date(end * 1000) } : {}) }).where(eq(subscriptions.orgId, orgId));
      break;
    }
  }
  return { ok: true };
}

/* ---------- Mercado Pago ---------- */
export const verifyMercadoPagoSignature = (o: { xSignature: string; xRequestId: string; dataId: string; secret: string }) =>
  rs<boolean>("verifyMercadoPagoSignature", o.xSignature, o.xRequestId, o.dataId, o.secret);

/** Confirma um pagamento consultando a API (não confia no corpo da notificação) e libera 30 dias (ou 12 meses, no pagamento anual) do plano Professor. Idempotente por pagamento. */
export async function handleMercadoPagoPayment(paymentId: string) {
  const res = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, { headers: { Authorization: `Bearer ${process.env.MERCADOPAGO_ACCESS_TOKEN}` } });
  if (!res.ok) throw new Error(`Mercado Pago ${res.status}`);
  const pay = await res.json() as { id: number; status: string; external_reference?: string; transaction_amount?: number; currency_id?: string };
  const orgId = pay.external_reference;
  if (!orgId || !/^[0-9a-f-]{36}$/i.test(orgId)) return { ignored: true };
  if (pay.status !== "approved") return { pending: pay.status };
  const paidCents = Math.round((pay.transaction_amount ?? 0) * 100);
  if (paidCents + 1 < PLANS.teacher.priceCents!) return { ignored: "valor menor que o plano" };
  const days = daysForPayment(paidCents);
  const inserted = await db.insert(billingEvents).values({ id: `mp-pay-${pay.id}`, orgId, type: "mercadopago.payment.approved", payload: pay as unknown as object }).onConflictDoNothing().returning({ id: billingEvents.id });
  if (!inserted.length) return { duplicate: true };
  const [sub] = await db.select().from(subscriptions).where(eq(subscriptions.orgId, orgId)).limit(1);
  if (!sub) return { ignored: "sem assinatura" };
  const now = new Date();
  // Renovação antecipada soma 30 dias ao fim do período atual, sem perder dias já pagos.
  const base = sub.plan === "teacher" && sub.status !== "canceled" && sub.periodEnd > now ? sub.periodEnd : now;
  await db.update(subscriptions).set({ plan: "teacher", status: "active", provider: "mercadopago", providerRef: String(pay.id), periodStart: base === now ? now : sub.periodStart, periodEnd: new Date(base.getTime() + days * 864e5), cancelAtPeriodEnd: false, graceUntil: null, limits: null }).where(eq(subscriptions.orgId, orgId));
  await db.insert(invoices).values({ orgId, amountCents: Math.round((pay.transaction_amount ?? 0) * 100), status: "paid", description: days === 365 ? "Plano Professor — 12 meses (Mercado Pago)" : "Plano Professor — 30 dias (Mercado Pago)" });
  const u = (await db.select({ u: memberships.userId }).from(memberships).where(eq(memberships.orgId, orgId)).limit(1))[0]?.u;
  if (u) await notify(u, "pagamento", "Pagamento confirmado", days === 365 ? "Seu plano Professor está ativo por mais 12 meses." : "Seu plano Professor está ativo por mais 30 dias.", "/app/plano");
  return { ok: true };
}
