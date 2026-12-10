import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import { assistantFiles } from "@/db/schema";
import { requireCtx } from "@/lib/session";
import { fmtDate } from "@/lib/format";

export const metadata = { title: "Apresentações" };

export default async function Page() {
  const ctx = await requireCtx();
  // sem baixar o conteúdo (as fotos pesam): só título, estado e quantidade de slides
  const lista = await db.select({
    id: assistantFiles.id, title: assistantFiles.title, at: assistantFiles.createdAt,
    status: sql<string>`coalesce(${assistantFiles.data}->>'status', 'pronto')`,
    slides: sql<number>`jsonb_array_length(${assistantFiles.data}->'slides')`,
    publico: sql<boolean>`(${assistantFiles.data}->>'publicToken') is not null`,
  }).from(assistantFiles).where(eq(assistantFiles.ownerId, ctx.user.id)).orderBy(desc(assistantFiles.createdAt)).limit(100);
  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div><h1>Apresentações</h1><p className="hint">Gere slides com a GizIA, edite, apresente na tela cheia ou baixe em PowerPoint.</p></div>
        <Link className="btn" href="/app/apresentacoes/nova">+ Nova apresentação</Link>
      </div>
      {lista.length === 0 ? (
        <div className="card text-center"><p>Você ainda não criou apresentações.</p><p className="hint mt-1">Conte o assunto e a duração da aula, e a GizIA monta os slides.</p><Link className="btn mt-3" href="/app/apresentacoes/nova">Criar a primeira</Link></div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {lista.map((a) => (
            <li key={a.id}><Link href={`/app/apresentacoes/${a.id}`} className="card hover-lift block !no-underline">
              <p className="font-semibold text-ink">{a.title}</p>
              <p className="hint mt-1">{a.status === "gerando" ? "Gerando…" : a.status === "erro" ? "Não foi possível gerar" : `${Number(a.slides) + 1} slides`} · {fmtDate(a.at)}{a.publico ? " · link público" : ""}</p>
            </Link></li>))}
        </ul>)}
    </div>
  );
}
