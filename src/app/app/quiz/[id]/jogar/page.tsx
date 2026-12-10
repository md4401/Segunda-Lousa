import { notFound } from "next/navigation";
import Link from "next/link";
import { and, asc, eq } from "drizzle-orm";
import { requireCtx } from "@/lib/session";
import { db } from "@/db";
import { liveQuizzes, classes } from "@/db/schema";
import { ModoForm } from "./modo-form";

export const metadata = { title: "Como vai ser a partida?" };
export default async function Jogar({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const ctx = await requireCtx();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [q] = await db.select().from(liveQuizzes).where(and(eq(liveQuizzes.id, id), eq(liveQuizzes.ownerId, ctx.user.id))).limit(1);
  if (!q) notFound();
  const turmas = await db.select({ id: classes.id, name: classes.name }).from(classes).where(and(eq(classes.orgId, ctx.org.id), eq(classes.archived, false))).orderBy(asc(classes.name));
  return (
    <div className="qmodo">
      <p className="hint mb-2"><Link href={`/app/quiz/${id}`}>‹ Editor</Link> · <b>{q.title}</b> · {q.perguntas.length} pergunta(s)</p>
      <h1 className="mb-3 text-2xl">Como vai ser a partida?</h1>
      {q.perguntas.length ? <ModoForm quizId={id} turmas={turmas} /> : <p className="card">Este quiz ainda não tem perguntas. <Link className="link-btn" href={`/app/quiz/${id}`}>Voltar ao editor</Link></p>}
    </div>
  );
}
