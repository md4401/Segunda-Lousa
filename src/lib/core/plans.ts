import { rs } from "../rust";
// Regras no núcleo Rust (rust/core/src/plans.rs). Datas trafegam como ms UTC.
export type PlanId = "free" | "teacher" | "school";

export const PLANS = rs<Record<PlanId, {
  name: string; priceCents: number | null; assemblies: number; classes: number; cards: number;
  features: { word: boolean; second: boolean; photoImport: boolean; advancedReports: boolean };
  blurb: string;
}>>("plans");

export type Limits = { assemblies: number; classes: number; cards: number };

export const effectiveLimits = (plan: PlanId, override?: Partial<Limits> | null): Limits => rs<Limits>("effectiveLimits", plan, override ?? null);

/** Ciclo mensal a partir da data de início da assinatura. */
export const cycleStart = (periodStart: Date, now = new Date()) => new Date(rs<number>("cycleStart", +new Date(periodStart), +now));
export const cycleEnd = (start: Date) => new Date(rs<number>("cycleEnd", +start));
export const canConsume = (used: number, limit: number, amount = 1) => rs<boolean>("canConsume", used, limit, amount);

/** Plano efetivo considerando status: pagamento atrasado volta ao gratuito após a carência. */
export const effectivePlan = (sub: { plan: PlanId; status: string; periodEnd: Date; graceUntil?: Date | null }, now = new Date()): PlanId =>
  rs<PlanId>("effectivePlan", { plan: sub.plan, status: sub.status, periodEnd: +sub.periodEnd, graceUntil: sub.graceUntil ? +sub.graceUntil : null }, +now);

export const brl = (cents: number) => (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export type Interval = "mensal" | "anual";
export const parseInterval = (v: unknown): Interval => (v === "anual" ? "anual" : "mensal");
/** Anual = 10 mensalidades por 12 meses (2 meses grátis, ~17% de desconto). */
export const ANNUAL_MONTHS_PAID = 10;
export const annualPriceCents = () => PLANS.teacher.priceCents! * ANNUAL_MONTHS_PAID;
/** Dias de acesso liberados por um pagamento (decidido pelo valor pago, nunca por metadados). */
export const daysForPayment = (amountCents: number) => (amountCents + 1 >= annualPriceCents() ? 365 : 30);
