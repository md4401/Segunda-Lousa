import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { liveQuizzes } from "@/db/schema";
import { getStaffCtx } from "@/lib/session";
import { perguntasParaTexto } from "@/lib/core/quiz";

export const dynamic = "force-dynamic";
/** Baixa o quiz salvo em texto simples (uma pergunta por bloco, "*" marca a certa). Só o dono. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await getStaffCtx();
  if (!ctx || !/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  const [q] = await db.select().from(liveQuizzes).where(and(eq(liveQuizzes.id, id), eq(liveQuizzes.ownerId, ctx.user.id))).limit(1);
  if (!q) return NextResponse.json({ error: "Quiz não encontrado." }, { status: 404 });
  const nome = q.title.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "quiz";
  return new NextResponse(`${q.title}\n\n${perguntasParaTexto(q.perguntas)}\n`, { headers: { "content-type": "text/plain; charset=utf-8", "content-disposition": `attachment; filename="${nome}.txt"`, "cache-control": "no-store" } });
}
