import { describe, it, expect, vi } from "vitest";
import crypto from "node:crypto";
vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({ db: {} }));
import { verifyMercadoPagoSignature } from "@/lib/billing-provider";

const assina = (id: string, req: string, ts: string, secret: string) => crypto.createHmac("sha256", secret).update(`id:${id.toLowerCase()};request-id:${req};ts:${ts};`).digest("hex");

describe("Mercado Pago · assinatura do webhook", () => {
  it("aceita a assinatura correta e recusa adulterada ou de outro segredo", () => {
    const v1 = assina("123456", "req-1", "1700000000", "segredo");
    expect(verifyMercadoPagoSignature({ xSignature: `ts=1700000000,v1=${v1}`, xRequestId: "req-1", dataId: "123456", secret: "segredo" })).toBe(true);
    expect(verifyMercadoPagoSignature({ xSignature: `ts=1700000000,v1=${v1}`, xRequestId: "req-1", dataId: "999", secret: "segredo" })).toBe(false);
    expect(verifyMercadoPagoSignature({ xSignature: `ts=1700000000,v1=${v1}`, xRequestId: "req-1", dataId: "123456", secret: "outro" })).toBe(false);
    expect(verifyMercadoPagoSignature({ xSignature: "", xRequestId: "req-1", dataId: "123456", secret: "segredo" })).toBe(false);
  });
});
