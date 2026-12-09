import { describe, it, expect, vi } from "vitest";
import crypto from "node:crypto";
vi.mock("server-only", () => ({}));
vi.mock("@/db", () => ({ db: {} }));
import { verifyStripeSignature, verifyMercadoPagoSignature } from "@/lib/billing-provider";
import { passwordProblem } from "@/lib/crypto";
import { slug } from "@/lib/export-helpers";
import { layoutMail, remetente } from "@/lib/email";
import { splitMinutes } from "@/lib/core/lesson-plan";

// ---- originais (copiados do commit anterior) ----
const oStripe = (payload: string, header: string, secret: string, toleranceSec = 300) => {
  const parts = Object.fromEntries(header.split(",").map((p) => p.split("=") as [string, string]));
  const t = parts.t; const v1 = header.split(",").filter((p) => p.startsWith("v1=")).map((p) => p.slice(3));
  if (!t || !v1.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > toleranceSec) return false;
  const expected = crypto.createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex");
  return v1.some((sig) => sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected)));
};
const oMP = (o: { xSignature: string; xRequestId: string; dataId: string; secret: string }) => {
  const parts = Object.fromEntries(o.xSignature.split(",").map((p) => p.trim().split("=") as [string, string]));
  if (!parts.ts || !parts.v1) return false;
  const manifest = `id:${o.dataId.toLowerCase()};request-id:${o.xRequestId};ts:${parts.ts};`;
  const expected = crypto.createHmac("sha256", o.secret).update(manifest).digest("hex");
  return parts.v1.length === expected.length && crypto.timingSafeEqual(Buffer.from(parts.v1), Buffer.from(expected));
};
const oPw = (pw: string) => { if (pw.length < 8) return "A senha precisa ter pelo menos 8 caracteres."; if (!/[a-zA-Z]/.test(pw) || !/\d/.test(pw)) return "Use letras e números na senha."; return null; };
const oSlug = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase().slice(0, 50) || "prova";
const oLayout = (title: string, bodyHtml: string, cta?: { href: string; label: string }) => `<div style="font-family:system-ui,sans-serif;max-width:520px;margin:auto;color:#0A1A3F">
  <h2 style="font-family:Georgia,serif;color:#1F4FE0">Segunda Lousa</h2><h3>${title}</h3>${bodyHtml}
  ${cta ? `<p><a href="${cta.href}" style="background:#1F4FE0;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;display:inline-block">${cta.label}</a></p><p style="font-size:12px;color:#666">Se o botão não funcionar, copie: ${cta.href}</p>` : ""}
  </div>`;
const oRem = (env: string) => { const raw = env.trim().replace(/^["'`]+|["'`]+$/g, "").trim(); if (/^[^<>]+<[^<>\s@]+@[^<>\s@]+\.[^<>\s@]+>$/.test(raw) || /^[^<>\s@]+@[^<>\s@]+\.[^<>\s@]+$/.test(raw)) return raw; return "Segunda Lousa <onboarding@resend.dev>"; };
const oSplit = (total: number) => { const parts = [0.1, 0.2, 0.4, 0.2, 0.1]; const m = parts.map((p) => Math.max(2, Math.round(total * p))); m[2] += total - m.reduce((a, b) => a + b, 0); return m; };

describe("diferencial serviços", () => {
  it("assinaturas", () => {
    const now = Math.floor(Date.now() / 1000);
    for (const secret of ["s", "outro"]) for (const ts of [String(now), String(now - 1000), "abc", "", String(now + 200)]) {
      const sig = crypto.createHmac("sha256", "s").update(`${ts}.corpo`).digest("hex");
      for (const h of [`t=${ts},v1=${sig}`, `t=${ts},v1=${sig.slice(1)}`, `t=${ts}`, `v1=${sig}`, `t=${ts},v1=x,v1=${sig}`, `t=${ts},v1=${sig}=extra`, ""]) {
        expect(verifyStripeSignature("corpo", h, secret)).toBe(oStripe("corpo", h, secret));
        expect(verifyStripeSignature("corpo", h, secret, 5000)).toBe(oStripe("corpo", h, secret, 5000));
      }
      const mp = crypto.createHmac("sha256", "s").update(`id:abc;request-id:r1;ts:${ts};`).digest("hex");
      for (const h of [`ts=${ts},v1=${mp}`, ` ts=${ts} , v1=${mp} `, `ts=${ts}`, `v1=${mp}`, `ts=${ts},v1=${mp}00`, ""]) for (const id of ["ABC", "abc", "x"]) {
        const o = { xSignature: h, xRequestId: "r1", dataId: id, secret };
        expect(verifyMercadoPagoSignature(o)).toBe(oMP(o));
      }
    }
  });
  it("senha, slug, e-mail, minutos", () => {
    for (const p of ["", "abc", "abcdefgh", "12345678", "abc12345", "Ábcdéfg1", "𝒜𝒜𝒜𝒜1111", "senha segura 1"]) expect(passwordProblem(p)).toBe(oPw(p));
    for (const s of ["Prova de Matemática — 2º Bimestre", "  --Olá, Mundo!-- ", "", "!!!", "Avaliação ÇÃO/ü", "a".repeat(80), "x-y_z", "ção"]) expect(slug(s)).toBe(oSlug(s));
    const cta = { href: "https://x.com/a?b=1&c=2", label: "Abrir" };
    expect(layoutMail("T", "<p>c</p>", cta)).toBe(oLayout("T", "<p>c</p>", cta)); expect(layoutMail("T", "<p>c</p>")).toBe(oLayout("T", "<p>c</p>"));
    for (const e of ['"Segunda Lousa <nao@x.com>"', "  a@b.com ", "Nome <a@b>", "lixo", "", "'x@y.co'", "Nome <a@b.com> extra"]) { process.env.EMAIL_FROM = e; expect(remetente()).toBe(oRem(e)); }
    for (const t of [45, 50, 90, 10, 7, 100, 1, 0]) expect(splitMinutes(t)).toEqual(oSplit(t));
  });
});
