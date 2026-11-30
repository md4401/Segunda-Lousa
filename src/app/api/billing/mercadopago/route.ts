import { NextResponse } from "next/server";
import { handleMercadoPagoPayment, verifyMercadoPagoSignature } from "@/lib/billing-provider";

export const runtime = "nodejs";

/** Notificações do Mercado Pago. O pagamento é sempre reconsultado na API antes de liberar o plano. */
async function tratar(req: Request) {
  if (!process.env.MERCADOPAGO_ACCESS_TOKEN) return new NextResponse("Não configurado", { status: 503 });
  const url = new URL(req.url);
  let body: { type?: string; action?: string; data?: { id?: string | number } } = {};
  if (req.method === "POST") { try { body = JSON.parse(await req.text()); } catch { /* corpo vazio */ } }
  const tipo = body.type ?? url.searchParams.get("type") ?? url.searchParams.get("topic") ?? "";
  const dataId = String(body.data?.id ?? url.searchParams.get("data.id") ?? url.searchParams.get("id") ?? "");
  if (tipo !== "payment" || !dataId) return NextResponse.json({ ignored: true });
  const secret = process.env.MERCADOPAGO_WEBHOOK_SECRET;
  if (secret && !verifyMercadoPagoSignature({ xSignature: req.headers.get("x-signature") ?? "", xRequestId: req.headers.get("x-request-id") ?? "", dataId, secret })) return new NextResponse("Assinatura inválida", { status: 400 });
  try { return NextResponse.json(await handleMercadoPagoPayment(dataId)); }
  catch (e) { console.error("webhook Mercado Pago falhou", e); return new NextResponse("Erro", { status: 500 }); } // o Mercado Pago reenvia; o processamento é idempotente
}
export const POST = tratar;
export const GET = tratar;
