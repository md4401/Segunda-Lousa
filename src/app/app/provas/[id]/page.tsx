import Link from "next/link";
import { EditorTabs } from "@/components/editor-tabs";
import { eq, desc } from "drizzle-orm";
import { reflowEnunciado } from "@/lib/core/reflow";
import { figurasPorItem } from "@/lib/figuras";
import { ItemFiguras } from "@/components/item-figuras";
import { Figuras } from "@/components/figuras";
import { requireCtx } from "@/lib/session";
import { loadAssessment } from "@/lib/access";
import { getItems, effective, examSubject, buildMap, conflictsFor, swapAlternatives, loadPool, toCandidate } from "@/lib/assessments";
import { db } from "@/db";
import { assessmentHistory, classes } from "@/db/schema";
import { Form, Field, SubmitButton, ConfirmButton } from "@/components/form";
import { pinAction, moveAction, removeItemAction, replaceItemAction, addManualFormAction, pointsAction, redistributePointsAction, updateMetaAction, undoAction, restoreAction, deleteAssessmentAction } from "../actions";
import { topicName } from "@/lib/taxonomy";
import { fmtNum, fmtDateTime } from "@/lib/format";
import { evaluate } from "@/lib/core/selection";
import { toHtml } from "@/lib/core/richtext";
import { aiAvailable } from "@/lib/ai";
import { QuestionEditor } from "@/components/question-editor";
import { isSomatorio } from "@/lib/somatorio";

export const metadata = { title: "Editor da prova" };

export default async function Editor({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ achou?: string; pedido?: string; faltam?: string; trocar?: string; editar?: string; erro?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const ctx = await requireCtx();
  const a = await loadAssessment(ctx, id);
  const items = await getItems(id);
  const map = buildMap(items, a);
  await conflictsFor(id, a.scope); // itens fora do escopo entram no escopo automaticamente
  const inExam = new Set(items.map((i) => i.q.id));
  const cls0 = !items.length && a.classId ? (await db.select({ subject: classes.subject }).from(classes).where(eq(classes.id, a.classId)).limit(1))[0] : undefined;
  // Consultas independentes em paralelo (cada uma é uma ida e volta ao banco).
  const [hist, [cls], swaps, pool, figMap, pitems] = await Promise.all([
    await db.select().from(assessmentHistory).where(eq(assessmentHistory.assessmentId, id)).orderBy(desc(assessmentHistory.createdAt)).limit(8),
    a.classId ? await db.select().from(classes).where(eq(classes.id, a.classId)).limit(1) : [],
    sp.trocar ? await swapAlternatives(id, sp.trocar, a) : [],
    await loadPool(examSubject(items, cls0?.subject), ctx.org.id),
    await figurasPorItem(items.map((i) => ({ itemId: i.item.id, questionId: i.q.id, ocultar: i.item.override?.ocultarFiguras }))),
    a.parentId ? getItems(a.parentId) : Promise.resolve(null),
  ]);
  // Conteúdos etiquetados só existem para matemática; nas demais disciplinas a lista vem do acervo liberado, com gabarito.
  const tagged = items.some(({ q }) => q.assessed.length > 0);
  const addable = pool.filter((q) => !inExam.has(q.id) && (tagged ? evaluate(toCandidate(q), { ...a.scope, willFall: a.scope.willFall }).ok : q.status === "released" && !q.voided && !!q.statement && !!q.answer)).slice(0, 40);

  let parentCompare: { title: string; n: number; minutes: number; avgDiff: number } | null = null;
  if (pitems) {
    parentCompare = { title: "Original", n: pitems.length, minutes: Math.round(pitems.reduce((s, i) => s + i.q.estSeconds, 0) / 60), avgDiff: pitems.reduce((s, i) => s + i.q.difficulty, 0) / (pitems.length || 1) };
  }
  const myDiff = items.reduce((s, i) => s + i.q.difficulty, 0) / (items.length || 1);
  const checks: [string, boolean][] = [
    ["Tem questões", items.length > 0],
    ["Pontos somam o total da prova", items.length > 0 && Math.abs(map.points - Number(a.totalPoints)) <= 0.009],
    ["Todas as questões têm gabarito", items.length > 0 && items.every(({ item, q }) => !!effective(item, q).answer)],
    ["Cabe no tempo planejado", items.length > 0 && map.minutes <= a.durationMin],
    ["Turma definida", !!a.classId],
  ];
  const ready = checks.every(([, ok]) => ok);
  const found = sp.achou ? Number(sp.achou) : null;
  const wanted = sp.pedido ? Number(sp.pedido) : null;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="hint">{cls ? `${cls.name} · ` : ""}{items.length} questão(ões) · {fmtNum(map.points)} pts · {map.minutes} min <span role="status" className="ok" title={`Revisão ${a.revision}`}>· ✓ Salvo</span></p>
        </div>
        <div className="flex items-center gap-2">
          <details className="relative">
            <summary className="btn btn-ghost btn-sm cursor-pointer list-none [&::-webkit-details-marker]:hidden" aria-label="Mais ações">⋯ Mais</summary>
            <div className="absolute right-0 z-30 mt-2 grid min-w-[13rem] gap-1 rounded-xl border border-line bg-white p-2 shadow-xl">
              <form action={undoAction.bind(null, id)}><button className="link-btn w-full !justify-start" type="submit" disabled={!hist.length}>Desfazer última alteração</button></form>
              <Link className="link-btn w-full !justify-start no-underline" href={`/app/provas/${id}/escopo`}>Refazer sugestões</Link>
              <form action={deleteAssessmentAction.bind(null, id)}><ConfirmButton className="link-btn w-full !justify-start text-danger" message="Excluir este rascunho?">Excluir prova</ConfirmButton></form>
            </div>
          </details>
          <Link className="btn" href={`/app/provas/${id}/previa`}>Ver prévia</Link>
        </div>
      </div>

      {sp.erro && <p className="card-danger mb-4" role="alert">{sp.erro}</p>}
      {found !== null && wanted !== null && found < wanted && (
        <div className="card-amber mb-4" role="status">
          <p className="font-bold">Encontramos {found} de {wanted} questões compatíveis.</p>
          {sp.faltam && <p className="text-sm">Temas ainda descobertos: {sp.faltam.split(",").map(topicName).join(", ")}.</p>}
          <p className="mt-1 text-sm">Itens que exigem conteúdo fora do escopo confirmado ficaram de fora. O escopo só muda quando você confirmar a alteração.</p>
          <div className="mt-2 flex flex-wrap gap-3 text-sm"><Link className="btn btn-sm" href={`/app/provas/${id}`}>Usar as {found}</Link><Link className="btn btn-ghost btn-sm" href={`/app/provas/${id}/escopo#fontes`}>Ampliar fontes</Link><Link className="btn btn-ghost btn-sm" href={`/app/provas/${id}/escopo`}>Ajustar conteúdos</Link></div>
        </div>)}
      {found === 0 && <p className="card-amber mb-4">Nenhuma questão liberada e compatível foi encontrada. Ajuste os conteúdos ou adicione manualmente pelo <Link href="/app/banco">banco</Link>.</p>}
      {parentCompare && (
        <div className="card-tint mb-4 text-sm"><strong>Comparação com a prova original:</strong> {parentCompare.n} vs {items.length} itens · {parentCompare.minutes} vs {map.minutes} min · dificuldade média {fmtNum(parentCompare.avgDiff, 1)} vs {fmtNum(myDiff, 1)}. Os itens são diferentes dos originais.</div>)}

      <EditorTabs count={items.length} main={<>
          {items.length === 0 && <div className="card"><p>A prova ainda não tem questões. Refaça a busca ou adicione manualmente.</p></div>}
          {items.map(({ item, q }, idx) => { const eff = effective(item, q); const ov = item.override; const editing = sp.editar === item.id; return (
            <article key={item.id} className="card !p-5" aria-label={`Questão ${idx + 1}`}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-xs font-bold text-ink-soft">QUESTÃO {String(idx + 1).padStart(2, "0")} · {q.institution === "Segunda Lousa" ? "Exemplo Segunda Lousa (autoral)" : `${q.institution} ${q.exam !== q.institution ? q.exam : ""} ${q.year}`} · {fmtNum(item.points)} pt{item.pinned && <span className="badge ml-2">fixada</span>}{item.manual && <span className="badge badge-gray ml-1">manual</span>}</p>
                <div className="flex flex-wrap items-center gap-2 text-sm">
                  {!editing && !isSomatorio(q.alternatives) && <Link className="btn btn-sm" href={`/app/provas/${id}?editar=${item.id}#q-${item.id}`} data-testid="editar-questao">Editar</Link>}
                  <Link className="link-btn" href={`/app/provas/${id}?trocar=${item.id}#alt-${item.id}`}>Trocar</Link>
                  <form action={pinAction.bind(null, id, item.id, !item.pinned)}><button className="link-btn" type="submit">{item.pinned ? "Desafixar" : "Fixar"}</button></form>
                  <form action={moveAction.bind(null, id, item.id, "up")}><button className="link-btn" type="submit" disabled={idx === 0} aria-label={`Mover questão ${idx + 1} para cima`}>↑</button></form>
                  <form action={moveAction.bind(null, id, item.id, "down")}><button className="link-btn" type="submit" disabled={idx === items.length - 1} aria-label={`Mover questão ${idx + 1} para baixo`}>↓</button></form>
                  <form action={removeItemAction.bind(null, id, item.id)}><ConfirmButton message="Remover esta questão da prova?">Remover</ConfirmButton></form>
                </div>
              </div>
              {editing ? (
                <div id={`q-${item.id}`} className="mt-3"><QuestionEditor key={item.id} assessmentId={id} itemId={item.id} number={idx + 1}
                  statement={ov?.statement ?? reflowEnunciado(q.statement).replace(/\{/g, "{lb}")} alternatives={(ov?.alternatives ?? q.alternatives.map((a) => ({ key: a.key, text: a.text.replace(/\{/g, "{lb}") }))).map((a) => a.text)}
                  answerIndex={Math.max(0, (ov?.alternatives ?? q.alternatives).findIndex((a) => a.key === eff.answer))} difficulty={eff.difficulty} points={Number(item.points)} justify={!!ov?.justify} resolution={ov?.resolution ?? ""} iaOk={aiAvailable()} />
                  <ItemFiguras assessmentId={id} itemId={item.id} figs={figMap.get(item.id) ?? []} ocultas={ov?.ocultarFiguras?.length ?? 0} /></div>
              ) : (<>
              {ov?.statement ? <p className="statement mt-2" dangerouslySetInnerHTML={{ __html: toHtml(ov.statement) }} /> : <p className="statement mt-2 whitespace-pre-line">{reflowEnunciado(q.statement)}</p>}
              <Figuras figs={figMap.get(item.id)} />
              <ol className="mt-2 space-y-1">{(ov?.alternatives ?? q.alternatives).map((alt) => <li key={alt.key} className={`statement text-base ${alt.key === eff.answer ? "font-semibold text-[#0f7a6b]" : ""}`}><strong>{alt.key})</strong> {ov?.alternatives ? <span dangerouslySetInnerHTML={{ __html: toHtml(alt.text) }} /> : alt.text}{alt.key === eff.answer ? <span className="sr-only"> (correta)</span> : null}</li>)}</ol>
              {(ov?.resolution || ov?.justify) && <div className="mt-2 rounded-md bg-surface-2 p-2 text-sm">{ov?.justify && <p><strong>Exige justificativa</strong> (sai com linhas para o aluno escrever).</p>}{ov?.resolution && <><p className="font-semibold">Resolução (só professor)</p><p dangerouslySetInnerHTML={{ __html: toHtml(ov.resolution) }} /></>}</div>}
              <details className="mt-2 text-sm"><summary className="cursor-pointer font-semibold text-brand">Ver detalhes</summary>
                <dl className="mt-2 grid gap-1 md:grid-cols-2">
                  <div className="md:col-span-2"><dt className="label">Por que entrou</dt><dd>{item.reason}</dd></div>
                  <div><dt className="label">Fonte</dt><dd>{q.exam} · {q.year}{q.booklet ? ` · caderno ${q.booklet}` : ""}{q.number ? ` · questão ${q.number}` : ""}{q.page ? ` · p. ${q.page}` : ""}</dd></div>
                  <div><dt className="label">Gabarito (só professor)</dt><dd><strong>{eff.answer}</strong> <span className="hint">({ov?.answer ? "definido por você nesta prova" : q.answerSource})</span></dd></div>
                  <div><dt className="label">Avalia</dt><dd>{q.assessed.map(topicName).join(", ")}</dd></div>
                  <div><dt className="label">Pré-requisitos</dt><dd>{q.prerequisites.length ? q.prerequisites.map(topicName).join(", ") : "—"}</dd></div>
                  <div><dt className="label">Tempo e dificuldade (estimados)</dt><dd>{Math.round(q.estSeconds / 60 * 10) / 10} min · nível {eff.difficulty}/5</dd></div>
                  <div><dt className="label">Referência original</dt><dd>{q.sourceUrl ? <a href={q.sourceUrl} target="_blank" rel="noreferrer">Abrir fonte</a> : "Banco autoral da Segunda Lousa"}</dd></div>
                </dl></details>
              </>)}
              {sp.trocar === item.id && (
                <div id={`alt-${item.id}`} className="mt-3 rounded-lg border border-line bg-brand-tint p-3">
                  <p className="font-bold">Alternativas para trocar</p>
                  {swaps.length === 0 && <p className="text-sm">Não há outra questão elegível no escopo atual.</p>}
                  <ul className="mt-2 space-y-2">{swaps.map(({ q: s, diff }) => (
                    <li key={s.id} className="rounded bg-white p-2 text-sm"><p className="statement text-base">{s.statement}</p><p className="hint">{diff}</p>
                      <form action={replaceItemAction.bind(null, id, item.id, s.id)}><button className="btn btn-sm mt-1" type="submit">Usar esta</button></form></li>))}</ul>
                  <Link className="link-btn" href={`/app/provas/${id}`}>Cancelar</Link>
                </div>)}
            </article>
          ); })}

          <details className="card" aria-labelledby="add-h">
            <summary id="add-h" className="cursor-pointer text-base font-bold">Adicionar questão manualmente</summary><div className="mt-3">
            {addable.length === 0 ? <p className="text-sm text-ink-soft">Nenhuma outra questão elegível no escopo atual. Veja o <Link href="/app/banco">banco</Link>.</p> : (
              <ul className="max-h-72 space-y-2 overflow-auto text-sm">{addable.map((q) => (
                <li key={q.id} className="flex items-start justify-between gap-3 border-b border-line pb-2"><span><strong>{q.title}</strong> <span className="hint">· {q.assessed.map(topicName).join(", ")} · nível {q.difficulty}</span></span>
                  <form action={addManualFormAction.bind(null, id, q.id)}><button className="link-btn" type="submit">Adicionar</button></form></li>))}</ul>)}
            <Link className="link-btn mt-2 inline-block" href="/app/banco">Abrir busca completa do banco</Link>
          </div></details>
        </>} side={<>
          <section className={ready ? "card-tint" : "card"} aria-labelledby="pronta-h">
            <h2 id="pronta-h" className="mb-2 text-lg">{ready ? "Pronta para aplicar" : "Falta pouco"} <span className="hint">· {checks.filter(([, ok]) => ok).length}/{checks.length}</span></h2>
            <ul className="space-y-1 text-sm">{checks.map(([t, ok]) => <li key={t} className={ok ? "" : "text-amber"}>{ok ? "✓" : "○"} {t}</li>)}</ul>
            <div className="mt-3 flex flex-wrap gap-2">
              <Link className="btn btn-sm" href={`/app/provas/${id}/previa`}>{ready ? "Gerar prova e gabarito" : "Ver prévia"}</Link>
              {!checks[1][1] && items.length > 0 && <form action={redistributePointsAction.bind(null, id)}><button className="btn btn-ghost btn-sm" type="submit">Ajustar pontos</button></form>}
            </div>
          </section>
          <section className="card-tint" aria-labelledby="mapa-h">
            <h2 id="mapa-h" className="mb-2 text-lg">Mapa da prova</h2>
            <p className="text-sm font-bold">Por conteúdo</p>
            <ul className="mb-2 text-sm">{[...map.byTopic].map(([s, n]) => <li key={s}>{n} × {topicName(s)}</li>)}{map.byTopic.size === 0 && <li className="text-ink-soft">—</li>}</ul>
            <p className="text-sm font-bold">Por área</p>
            <ul className="mb-2 text-sm">{[...map.byArea].map(([s, n]) => <li key={s}>{n} × {s}</li>)}</ul>
            <p className="text-sm">Formato: {map.format.multipla} múltipla escolha · {map.format.discursiva} discursiva(s)</p>
            {map.alerts.map((al) => <p key={al} className="mt-2 rounded bg-amber-tint p-2 text-sm text-amber" role="alert">⚠ {al}</p>)}
          </section>
          <details className="card" open><summary className="cursor-pointer text-base font-bold">Título, duração e total</summary>
            <Form className="mt-3" action={updateMetaAction.bind(null, id)}>
              <Field label="Título" name="title" defaultValue={a.title} required />
              <Field label="Duração (min)" name="durationMin" type="number" defaultValue={a.durationMin} />
              <Field label="Total de pontos" name="totalPoints" defaultValue={String(Number(a.totalPoints)).replace(".", ",")} />
              <SubmitButton>Salvar</SubmitButton></Form></details>
          <details className="card"><summary className="cursor-pointer text-base font-bold">Valor de cada questão</summary>
            <Form className="mt-3" action={pointsAction.bind(null, id)}>
              {items.map(({ item }, i) => <div key={item.id} className="field"><label htmlFor={`pts_${item.id}`}>Questão {i + 1}</label><input id={`pts_${item.id}`} name={`pts_${item.id}`} defaultValue={String(Number(item.points)).replace(".", ",")} className="input" inputMode="decimal" /></div>)}
              <SubmitButton>Salvar valores</SubmitButton></Form>
            <form action={redistributePointsAction.bind(null, id)} className="mt-2"><button className="link-btn" type="submit">Distribuir igualmente</button></form></details>
          <details className="card"><summary className="cursor-pointer text-base font-bold">Histórico</summary><div className="mt-3">
            {hist.length === 0 ? <p className="text-sm text-ink-soft">Sem alterações registradas.</p> : <ul className="space-y-1 text-sm">{hist.map((h) => <li key={h.id} className="flex items-center justify-between gap-2"><span>{h.label} <span className="hint">{fmtDateTime(h.createdAt)}</span></span><form action={restoreAction.bind(null, id, h.id)}><button className="link-btn" type="submit">Restaurar</button></form></li>)}</ul>}</div></details>
        </>} />
    </div>
  );
}
