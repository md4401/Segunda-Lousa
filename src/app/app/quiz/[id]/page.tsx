import { notFound } from "next/navigation";
import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { requireCtx } from "@/lib/session";
import { db } from "@/db";
import { liveQuizzes } from "@/db/schema";
import { ConfirmButton } from "@/components/form";
import { QuizBuilder } from "../builder";
import { excluirQuizAction } from "../actions";

export const metadata = { title: "Quiz" };
export default async function QuizPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params; const ctx = await requireCtx();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [q] = await db.select().from(liveQuizzes).where(and(eq(liveQuizzes.id, id), eq(liveQuizzes.ownerId, ctx.user.id))).limit(1);
  if (!q) notFound();
  return (
    <div className="qe-wrap">
      <p className="hint mb-2"><Link href="/app/quiz">‹ Meus quizzes</Link></p>
      <h1 className="sr-only">{q.title}</h1>
      <QuizBuilder id={id} titulo={q.title} inicial={q.perguntas} imagens={q.imagens} />
      <form action={excluirQuizAction.bind(null, id)} className="mt-3"><ConfirmButton message="Excluir este quiz?" className="link-btn text-danger">Excluir quiz</ConfirmButton></form>
    </div>
  );
}
