import "server-only";
import { db } from "@/db";
import { events } from "@/db/schema";
import { rs } from "@/lib/rust";

/** Aceita o remetente colado com aspas ou espaços extras no painel (ex.: "Nome <a@b.com>") e valida o formato. */
export function remetente() {
  const raw = (process.env.EMAIL_FROM ?? "").trim().replace(/^["'`]+|["'`]+$/g, "").trim();
  const ok = rs<string | null>("normalizeSender", raw);
  if (ok) return ok;
  if (raw) console.error(`EMAIL_FROM inválido ("${raw}"). Use: Nome <usuario@dominio-verificado.com>`);
  return "Segunda Lousa <onboarding@resend.dev>";
}

export async function sendMail(opts: { to: string; subject: string; html: string; text?: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`[email:sem-provedor] para=${opts.to} assunto="${opts.subject}"`);
    if (process.env.DEV_EMAIL_OUTBOX === "1") {
      await db.insert(events).values({ name: "dev_email", meta: { to: opts.to, subject: opts.subject, text: opts.text ?? opts.html } });
    }
    return { sent: false as const };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: remetente(), to: opts.to, subject: opts.subject, html: opts.html, text: opts.text }),
  });
  if (!res.ok) { console.error("Resend falhou", res.status, await res.text()); return { sent: false as const }; }
  return { sent: true as const };
}

export const emailEnabled = () => !!process.env.RESEND_API_KEY;

export const layoutMail = (title: string, bodyHtml: string, cta?: { href: string; label: string }) =>
  rs<string>("layoutMail", title, bodyHtml, cta ? [cta.href, cta.label] : null); // template no núcleo Rust (servicos.rs)
