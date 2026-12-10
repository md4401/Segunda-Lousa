import Link from "next/link";
import { PageHead } from "@/components/page-head";
import { and, eq, desc, inArray, sql } from "drizzle-orm";
import { requireCtx } from "@/lib/session";
import { db } from "@/db";
import { assessments, assessmentItems, classes } from "@/db/schema";
import { fmtDateTime, fmtNum } from "@/lib/format";
import { visibleClasses } from "@/lib/access";
import { duplicateAssessmentAction } from "./actions";

export const metadata = { title: "Provas" };

export default async function Provas({ searchParams }: { searchParams: Promise<{ q?: string; situacao?: string; turma?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireCtx();
  const [mine, cls] = await Promise.all([
    db.select({ a: assessments, cname: classes.name }).from(assessments).leftJoin(classes, eq(classes.id, assessments.classId)).where(and(eq(assessments.orgId, ctx.org.id), eq(assessments.ownerId, ctx.user.id))).orderBy(desc(assessments.updatedAt)),
    visibleClasses(ctx),
  ]);
  const allowed = new Set(cls.map((c) => c.id));
  const base = mine.filter((m) => !m.a.classId || allowed.has(m.a.classId));
  const counts = base.length
    ? await db.select({ id: assessmentItems.assessmentId, n: sql<number>`count(*)::int`, pts: sql<string>`coalesce(sum(${assessmentItems.points}), 0)` }).from(assessmentItems).where(inArray(assessmentItems.assessmentId, base.map((b) => b.a.id))).groupBy(assessmentItems.assessmentId)
    : [];
  const cnt = new Map(counts.map((c) => [c.id, c]));

  const q = (sp.q ?? "").trim().toLowerCase();
  const list = base.filter(({ a }) =>
    (!q || a.title.toLowerCase().includes(q)) &&
    (!sp.situacao || (sp.situacao === "applied" ? a.status === "applied" : a.status !== "applied")) &&
    (!sp.turma || (sp.turma === "sem" ? !a.classId : a.classId === sp.turma)));
  const nDraft = base.filter((b) => b.a.status !== "applied").length;
  const nApplied = base.length - nDraft;
  const filtering = !!(q || sp.situacao || sp.turma);

  return (
    <div>
      <PageHead icon="prova" title="Provas" sub="Rascunhos, provas aplicadas e correção" actions={<><Link className="btn btn-ghost" href="/app/provas/listas">Lista A/B</Link><Link className="btn btn-ghost" href="/app/provas/corrigir-foto">Corrigir por foto</Link><Link className="btn btn-ghost" href="/app/banco">Busca no banco</Link><Link className="btn" href="/app/provas/montar">Montar prova</Link></>} />
      {base.length === 0 ? <div className="card empty"><p>Você ainda não tem provas. Descreva o que ensinou e a Segunda Lousa monta um rascunho com questões reais.</p><p className="mt-3"><Link className="btn" href="/app/provas/montar">Montar primeira prova</Link></p></div> : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
            <Link className={`badge ${!sp.situacao ? "" : "badge-gray"} no-underline`} href="/app/provas">Todas · {base.length}</Link>
            <Link className={`badge ${sp.situacao === "draft" ? "" : "badge-gray"} no-underline`} href="/app/provas?situacao=draft">Rascunhos · {nDraft}</Link>
            <Link className={`badge ${sp.situacao === "applied" ? "" : "badge-gray"} no-underline`} href="/app/provas?situacao=applied">Aplicadas · {nApplied}</Link>
          </div>
          <form method="get" className="mb-4 flex flex-wrap items-end gap-2" role="search">
            {sp.situacao && <input type="hidden" name="situacao" value={sp.situacao} />}
            <div className="field !mb-0 min-w-[12rem] flex-1"><label htmlFor="q" className="sr-only">Buscar prova</label><input id="q" name="q" type="search" defaultValue={sp.q ?? ""} placeholder="Buscar pelo título" className="input" /></div>
            <div className="field !mb-0"><label htmlFor="turma" className="sr-only">Turma</label>
              <select id="turma" name="turma" className="input" defaultValue={sp.turma ?? ""}><option value="">Todas as turmas</option>{cls.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}<option value="sem">Sem turma</option></select></div>
            <button className="btn btn-ghost" type="submit">Filtrar</button>
            {filtering && <Link className="link-btn" href="/app/provas">Limpar</Link>}
          </form>
          {list.length === 0 ? <div className="card empty"><p>Nenhuma prova com esses filtros.</p></div> : (
            <div className="card overflow-x-auto"><table className="t"><thead><tr><th>Prova</th><th>Turma</th><th>Questões</th><th>Situação</th><th>Atualizada</th><th><span className="sr-only">Ações</span></th></tr></thead><tbody>
              {list.map(({ a, cname }) => { const c = cnt.get(a.id); return (
                <tr key={a.id}><td><Link href={`/app/provas/${a.id}`}>{a.title}</Link></td><td>{cname ?? "—"}</td>
                  <td>{c ? <>{c.n} · <span className="hint">{fmtNum(Number(c.pts))} pts</span></> : <span className="hint">vazia</span>}</td>
                  <td><span className={`badge ${a.status === "applied" ? "" : "badge-gray"}`}>{a.status === "applied" ? "Aplicada" : "Rascunho"}</span>{a.parentId && <span className="badge badge-amber ml-1">2ª chamada</span>}{a.layout?.adaptation && <span className="badge badge-amber ml-1">Adaptada</span>}</td><td>{fmtDateTime(a.updatedAt)}</td>
                  <td className="whitespace-nowrap text-right"><form action={duplicateAssessmentAction.bind(null, a.id)}><button className="link-btn" type="submit" title="Cria um rascunho igual a esta prova">Duplicar</button></form></td></tr>); })}
            </tbody></table></div>)}
        </>)}
    </div>
  );
}
