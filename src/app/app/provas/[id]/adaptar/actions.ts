"use server";
import { revalidatePath } from "next/cache";
import { db } from "@/db";
import { assessments, assessmentItems, type ItemOverride } from "@/db/schema";
import { requireCtx } from "@/lib/session";
import { loadAssessment } from "@/lib/access";
import { getItems } from "@/lib/assessments";
import { extractTextFromFile } from "@/lib/materials";
import { aiAvailable, aiSugerirVersoes, aiAdaptarQuestoes, type QuestaoParaAdaptar } from "@/lib/ai";
import { SemCreditos } from "@/lib/credits";
import { rateLimit } from "@/lib/ratelimit";
import { audit } from "@/lib/audit";
import { copiarFigurasDosItens } from "@/lib/figuras";
import { tagValida, TAGS_PADRAO, type VersaoSugerida } from "@/lib/adaptar";
import { plain } from "@/lib/core/richtext";

async function dono(assessmentId: string) {
  const ctx = await requireCtx();
  const a = await loadAssessment(ctx, assessmentId);
  if (a.ownerId !== ctx.user.id && ctx.org.role !== "coordinator") throw new Error("Só quem criou a prova (ou a coordenação) pode adaptá-la.");
  return { ctx, a };
}

/** Passo 1 → 2: lê o que o professor contou (e documentos, que são lidos e descartados) e sugere as versões. Nada é gravado. */
export async function sugerirVersoesAction(assessmentId: string, fd: FormData): Promise<{ ok: true; versoes: VersaoSugerida[] } | { ok: false; error: string }> {
  let ctx;
  try { ({ ctx } = await dono(assessmentId)); } catch (e) { return { ok: false, error: e instanceof Error ? e.message : "Sem permissão." }; }
  const alunos = String(fd.get("alunos") ?? "").trim().slice(0, 3000);
  const files = fd.getAll("docs").filter((f): f is File => f instanceof File && f.size > 0).slice(0, 3);
  if (!alunos && !files.length) return { ok: true, versoes: [{ id: "v1", nome: "Versão 1", para: "Turma", tags: TAGS_PADRAO, pedidos: [] }] }; // sem alunos específicos: adaptações que ajudam qualquer leitor
  if (!aiAvailable()) return { ok: false, error: "A GizIA não está ativada nesta instalação, e ela é necessária para ler sobre os alunos." };
  if (!(await rateLimit(`adaptar-sug:${ctx.user.id}`, 20, 3600))) return { ok: false, error: "Muitas tentativas em pouco tempo. Tente de novo mais tarde." };
  let documentos = "";
  for (const f of files) {
    if (!/\.(pdf|docx)$/i.test(f.name)) return { ok: false, error: "Documentos sobre os alunos: envie PDF ou DOCX." };
    const r = await extractTextFromFile(f);
    if ("error" in r) return { ok: false, error: r.error };
    documentos += `\n${r.text.slice(0, 6000)}`;
  }
  try { return { ok: true, versoes: await aiSugerirVersoes({ alunos, documentos }) }; }
  catch (e) { return { ok: false, error: e instanceof SemCreditos ? e.message : "Não consegui ler sobre os alunos com a GizIA agora. Tente de novo." }; }
}

export type VersaoEscolhida = { nome: string; para: string; tags: string[]; pedidos: string[]; fonteGrande: boolean };

/** Passo 3: cria uma cópia da prova para cada versão, com os textos adaptados pela GizIA. A prova original não muda. */
export async function gerarVersoesAction(assessmentId: string, versoes: VersaoEscolhida[]): Promise<{ ok: true; criadas: { id: string; nome: string; adaptadas: number; total: number }[]; aviso?: string } | { ok: false; error: string }> {
  let ctx, a;
  try { ({ ctx, a } = await dono(assessmentId)); } catch (e) { return { ok: false, error: e instanceof Error ? e.message : "Sem permissão." }; }
  if (!aiAvailable()) return { ok: false, error: "A GizIA não está ativada nesta instalação." };
  const lista = (Array.isArray(versoes) ? versoes : []).slice(0, 4);
  if (!lista.length) return { ok: false, error: "Escolha ao menos uma versão." };
  if (!(await rateLimit(`adaptar-ger:${ctx.user.id}`, 12, 3600))) return { ok: false, error: "Muitas adaptações em pouco tempo. Tente de novo mais tarde." };
  const items = await getItems(assessmentId);
  if (!items.length) return { ok: false, error: "A prova não tem questões para adaptar." };
  const base: QuestaoParaAdaptar[] = items.map(({ item, q }, k) => ({
    n: k + 1,
    enunciado: item.override?.statement ? plain(item.override.statement) : (q.statement ?? ""),
    alternativas: (item.override?.alternatives ?? q.alternatives).map((x) => ("key" in x && item.override?.alternatives ? plain(x.text) : x.text)),
  }));
  const criadas: { id: string; nome: string; adaptadas: number; total: number }[] = [];
  let aviso: string | undefined;
  for (const [vi, v] of lista.entries()) {
    const tags = (v.tags ?? []).filter(tagValida);
    if (!tags.length) { aviso = "Uma versão ficou sem adaptações e foi ignorada."; continue; }
    const nome = String(v.nome ?? "").trim().slice(0, 40) || `Versão ${vi + 1}`;
    const adaptadas = new Map<number, { enunciado: string; alternativas: string[] }>();
    try {
      for (let k = 0; k < base.length; k += 8) {
        const out = await aiAdaptarQuestoes({ questoes: base.slice(k, k + 8), tags, pedidos: (v.pedidos ?? []).map(String).slice(0, 4), para: String(v.para ?? "").slice(0, 80) });
        for (const o of out) adaptadas.set(o.n, o);
      }
    } catch (e) {
      aviso = e instanceof SemCreditos ? e.message : "A GizIA não conseguiu terminar uma das versões.";
      if (e instanceof SemCreditos) break;
      continue;
    }
    if (!adaptadas.size) { aviso = "A GizIA não conseguiu adaptar as questões de uma versão. Tente de novo."; continue; }
    const [b] = await db.insert(assessments).values({
      orgId: a.orgId, classId: a.classId, ownerId: ctx.user.id, title: `${a.title} — ${nome}`.slice(0, 140), scope: a.scope, totalPoints: a.totalPoints, durationMin: a.durationMin, wantedCount: a.wantedCount, filters: a.filters,
      layout: { ...(a.layout ?? {}), adaptation: { de: a.id, nome, para: String(v.para ?? "").slice(0, 60) || undefined, tags, bigFont: !!v.fonteGrande } },
    }).returning();
    const novos = await db.insert(assessmentItems).values(items.map(({ item }, k) => {
      const ad = adaptadas.get(k + 1);
      const override: ItemOverride | null = ad ? { ...(item.override ?? {}), statement: ad.enunciado, alternatives: ad.alternativas.map((text, n) => ({ key: "ABCDE"[n], text })) } : item.override ?? null;
      return { assessmentId: b.id, questionId: item.questionId, position: item.position, points: item.points, pinned: item.pinned, reason: item.reason, manual: item.manual, scopeAck: item.scopeAck, override };
    })).returning({ id: assessmentItems.id, position: assessmentItems.position });
    const porPos = new Map(novos.map((n) => [n.position, n.id]));
    await copiarFigurasDosItens(items.filter(({ item }) => porPos.has(item.position)).map(({ item }) => ({ de: item.id, para: porPos.get(item.position)! })));
    await audit(ctx.user.id, ctx.org.id, "assessment.adapted", b.id, { from: a.id, tags, adaptadas: adaptadas.size });
    criadas.push({ id: b.id, nome, adaptadas: adaptadas.size, total: items.length });
  }
  if (!criadas.length) return { ok: false, error: aviso ?? "Não foi possível criar as versões." };
  if (criadas.some((c) => c.adaptadas < c.total)) aviso = "Algumas questões não puderam ser adaptadas e ficaram como no original. Confira cada versão.";
  revalidatePath("/app/provas");
  return { ok: true, criadas, aviso };
}

