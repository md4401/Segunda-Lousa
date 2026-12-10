"use server";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { assessments, assessmentItems, questions } from "@/db/schema";
import { searchNormOf } from "@/lib/core/search";
import { evenPoints } from "@/lib/assessments";
import { requireCtx } from "@/lib/session";
import { loadAssessment } from "@/lib/access";
import { extractTextFromFile } from "@/lib/materials";
import { aiAvailable, aiExtrairQuestoes, type QuestaoLida } from "@/lib/ai";
import { SemCreditos } from "@/lib/credits";
import { rateLimit } from "@/lib/ratelimit";
import { audit } from "@/lib/audit";

const MAX_TEXTO = 40_000;

/** Passo 1: lê o PDF/DOCX e devolve as questões encontradas para o professor revisar. Nada é gravado ainda. */
export async function lerArquivoAction(assessmentId: string, fd: FormData): Promise<{ ok: true; questoes: QuestaoLida[]; ignoradas: number; cortado: boolean } | { ok: false; error: string }> {
  const ctx = await requireCtx();
  const a = await loadAssessment(ctx, assessmentId);
  if (a.ownerId !== ctx.user.id && ctx.org.role !== "coordinator") return { ok: false, error: "Só quem criou a prova (ou a coordenação) pode editar." };
  if (!aiAvailable()) return { ok: false, error: "A GizIA não está ativada nesta instalação, e ela é necessária para ler as questões do arquivo." };
  const f = fd.get("file");
  if (!(f instanceof File) || f.size === 0) return { ok: false, error: "Escolha um arquivo PDF ou DOCX." };
  if (!/\.(pdf|docx)$/i.test(f.name)) return { ok: false, error: "Formato não suportado. Envie PDF ou DOCX." };
  if (!(await rateLimit(`importar:${ctx.user.id}`, 10, 3600))) return { ok: false, error: "Muitas importações em pouco tempo. Tente de novo mais tarde." };
  const r = await extractTextFromFile(f);
  if ("error" in r) return { ok: false, error: r.error };
  const cortado = r.text.length > MAX_TEXTO;
  try {
    const out = await aiExtrairQuestoes(r.text.slice(0, MAX_TEXTO));
    if (!out.questoes.length) return { ok: false, error: "Não encontrei questões de múltipla escolha neste arquivo." };
    return { ok: true, questoes: out.questoes.slice(0, 60), ignoradas: out.ignoradas, cortado };
  } catch (e) {
    return { ok: false, error: e instanceof SemCreditos ? e.message : "Não consegui ler o arquivo com a GizIA agora. Tente de novo." };
  }
}

/** Passo 2: grava as questões revisadas (só da escola do professor) e as coloca no fim da prova. */
export async function adicionarImportadasAction(assessmentId: string, lista: QuestaoLida[], origem: string): Promise<{ ok: true; adicionadas: number } | { ok: false; error: string }> {
  const ctx = await requireCtx();
  const a = await loadAssessment(ctx, assessmentId);
  if (a.ownerId !== ctx.user.id && ctx.org.role !== "coordinator") return { ok: false, error: "Só quem criou a prova (ou a coordenação) pode editar." };
  const qs = lista.slice(0, 60).filter((q) => q && typeof q.enunciado === "string" && q.enunciado.trim() && Array.isArray(q.alternativas) && q.alternativas.length >= 2 && q.alternativas.length <= 5 && typeof q.gabarito === "string" && "ABCDE".indexOf(q.gabarito) >= 0 && "ABCDE".indexOf(q.gabarito) < q.alternativas.length);
  if (!qs.length) return { ok: false, error: "Marque o gabarito de cada questão que quiser adicionar." };
  const items = await db.select().from(assessmentItems).where(eq(assessmentItems.assessmentId, assessmentId));
  if (items.length + qs.length > 60) return { ok: false, error: "A prova passaria de 60 questões." };
  const ano = new Date().getFullYear(); const exam = `Importada de ${origem.slice(0, 80) || "arquivo"}`;
  let pos = items.length;
  for (const q of qs) {
    const alternatives = q.alternativas.map((t, n) => ({ key: "ABCDE"[n], text: String(t).slice(0, 1000) }));
    const statement = q.enunciado.trim().slice(0, 4000);
    const title = statement.replace(/\s+/g, " ").slice(0, 100);
    const [row] = await db.insert(questions).values({
      institution: "Professor", exam, year: ano, subject: "interdisciplinar", title, statement, alternatives, answer: q.gabarito, answerSource: "Conferido pelo professor na importação",
      status: "released", origin: "professor", licenseNote: "Importada de arquivo do professor; visível só para a escola.", ownerOrgId: ctx.org.id,
      searchNorm: searchNormOf({ title, statement, alternatives, institution: "Professor", exam, year: ano }),
    }).returning({ id: questions.id });
    await db.insert(assessmentItems).values({ assessmentId, questionId: row.id, position: ++pos, points: "1", manual: true, pinned: true, reason: `Importada do arquivo “${origem.slice(0, 80)}”. Gabarito conferido por você.` });
  }
  const rows = (await db.select().from(assessmentItems).where(eq(assessmentItems.assessmentId, assessmentId))).sort((x, y) => x.position - y.position);
  const pts = evenPoints(Number(a.totalPoints), rows.length);
  for (let k = 0; k < rows.length; k++) await db.update(assessmentItems).set({ points: String(pts[k]) }).where(eq(assessmentItems.id, rows[k].id));
  await db.update(assessments).set({ revision: a.revision + 1, updatedAt: new Date() }).where(eq(assessments.id, assessmentId));
  await audit(ctx.user.id, a.orgId, "assessment.questions_imported", assessmentId, { n: qs.length });
  revalidatePath(`/app/provas/${assessmentId}`);
  return { ok: true, adicionadas: qs.length };
}
