"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { liveQuizzes, liveGames, classes } from "@/db/schema";
import { requireCtx } from "@/lib/session";
import { validarPerguntas } from "@/lib/core/quiz";
import { alinharImagens, modoValido } from "@/lib/core/quiz-modos";
import { extractTextFromFile } from "@/lib/materials";
import { DIFICULDADES, IDIOMAS, lerQuizGerado, promptDoQuiz, QUANTIDADES } from "@/lib/core/quiz-gerar";
import { aiAvailable, aiComplete } from "@/lib/ai";
import { exigirCreditos, SemCreditos } from "@/lib/credits";
import { rateLimit } from "@/lib/ratelimit";
import { gradeLabel, GRADES } from "@/lib/taxonomy";
import { novoCodigoLivre } from "@/lib/quiz";
import type { FormState } from "@/components/form";

export async function salvarQuizAction(id: string | null, _: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  const title = String(fd.get("title") ?? "").trim().slice(0, 120);
  if (title.length < 2) return { error: "Dê um nome ao quiz." };
  let bruto: unknown = []; try { bruto = JSON.parse(String(fd.get("perguntas") ?? "[]")); } catch { /* inválido */ }
  const { perguntas, erros } = validarPerguntas(bruto);
  if (erros.length) return { error: erros.slice(0, 3).join(" ") };
  if (!perguntas.length) return { error: "Adicione ao menos uma pergunta com 2 a 4 opções e a resposta certa marcada." };
  let bi: unknown = []; try { bi = JSON.parse(String(fd.get("imagens") ?? "[]")); } catch { /* sem imagens */ }
  const imagens = alinharImagens(bi, perguntas.length);
  if (id) {
    const r = await db.update(liveQuizzes).set({ title, perguntas, imagens }).where(and(eq(liveQuizzes.id, id), eq(liveQuizzes.ownerId, ctx.user.id))).returning({ id: liveQuizzes.id });
    if (!r.length) return { error: "Quiz não encontrado." };
    revalidatePath(`/app/quiz/${id}`); return { ok: "Quiz salvo." };
  }
  const [q] = await db.insert(liveQuizzes).values({ orgId: ctx.org.id, ownerId: ctx.user.id, title, perguntas, imagens }).returning({ id: liveQuizzes.id });
  redirect(`/app/quiz/${q.id}`);
}

export async function excluirQuizAction(id: string) {
  const ctx = await requireCtx();
  await db.delete(liveQuizzes).where(and(eq(liveQuizzes.id, id), eq(liveQuizzes.ownerId, ctx.user.id)));
  redirect("/app/quiz");
}

/** Abre a sala: grava o jogo com o modo escolhido e, se pedido, a turma vinculada. */
export async function iniciarJogoAction(quizId: string, fd: FormData) {
  const ctx = await requireCtx();
  const [q] = await db.select().from(liveQuizzes).where(and(eq(liveQuizzes.id, quizId), eq(liveQuizzes.ownerId, ctx.user.id))).limit(1);
  if (!q || !q.perguntas.length) redirect("/app/quiz");
  const mode = modoValido(fd.get("mode"));
  const turma = String(fd.get("classId") ?? "");
  let classId: string | null = null;
  if (/^[0-9a-f-]{36}$/i.test(turma)) {
    const [c] = await db.select({ id: classes.id }).from(classes).where(and(eq(classes.id, turma), eq(classes.orgId, ctx.org.id))).limit(1);
    classId = c?.id ?? null;
  }
  const [g] = await db.insert(liveGames).values({ quizId, hostId: ctx.user.id, code: await novoCodigoLivre(), perguntas: q.perguntas, imagens: alinharImagens(q.imagens, q.perguntas.length), mode, classId, allowAnon: fd.get("allowAnon") === "on" }).returning({ id: liveGames.id });
  redirect(`/app/quiz/jogo/${g.id}`);
}

/** Gera o quiz com a GizIA a partir do formulário (tema, série, dificuldade, quantidade, contexto, idioma) e abre no editor. */
export async function gerarQuizAction(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  if (!aiAvailable()) return { error: "A GizIA ainda não foi ativada nesta instalação (falta configurar a chave de IA)." };
  const tema = String(fd.get("tema") ?? "").trim().slice(0, 200);
  if (tema.length < 3) return { error: "Escreva o tema do quiz." };
  const serieV = String(fd.get("serie") ?? "");
  if (!GRADES.some((g) => g.value === serieV)) return { error: "Escolha o ano/série." };
  const dificuldade = DIFICULDADES.some((d) => d.value === fd.get("dificuldade")) ? String(fd.get("dificuldade")) : "medio";
  const q = Number(fd.get("quantidade")); const quantidade = (QUANTIDADES as readonly number[]).includes(q) ? q : 8;
  const idioma = (IDIOMAS as readonly string[]).includes(String(fd.get("idioma"))) ? String(fd.get("idioma")) : IDIOMAS[0];
  const contexto = String(fd.get("contexto") ?? "").trim().slice(0, 600);
  let anexo: { nome: string; texto: string } | undefined;
  const arq = fd.get("anexo");
  if (arq instanceof File && arq.size > 0) {
    const r = await extractTextFromFile(arq);
    if ("error" in r) return { error: `${arq.name}: ${r.error}` };
    anexo = { nome: arq.name.slice(0, 120), texto: r.text.slice(0, 8000) };
  }
  try { await exigirCreditos(ctx.user.id); } catch (e) { if (e instanceof SemCreditos) return { error: e.message }; throw e; }
  if (!(await rateLimit(`quiz-gerar:${ctx.user.id}`, 15, 3600))) return { error: "Muitos quizzes gerados em pouco tempo. Tente de novo em alguns minutos." };
  const { system, user } = promptDoQuiz({ tema, serie: gradeLabel(serieV), dificuldade, quantidade, contexto, idioma, anexo });
  let saida = "";
  try { saida = await aiComplete(system, user, Math.min(7000, 800 + quantidade * 320), 110_000); } catch { return { error: "A GizIA não respondeu agora. Tente de novo em instantes." }; }
  const lido = lerQuizGerado(saida);
  if (!lido) return { error: "Não consegui montar o quiz a partir da resposta da GizIA. Tente de novo." };
  const { perguntas } = validarPerguntas(lido.perguntas);
  if (!perguntas.length) return { error: "As perguntas geradas vieram inválidas. Tente de novo." };
  const [novo] = await db.insert(liveQuizzes).values({ orgId: ctx.org.id, ownerId: ctx.user.id, title: lido.titulo || tema.slice(0, 80), perguntas }).returning({ id: liveQuizzes.id });
  redirect(`/app/quiz/${novo.id}`);
}

/** Avança o jogo: sala → pergunta 1 → (resultado) → pergunta 2 … → fim. */
export async function avancarAction(gameId: string) {
  const ctx = await requireCtx();
  const [g] = await db.select().from(liveGames).where(and(eq(liveGames.id, gameId), eq(liveGames.hostId, ctx.user.id))).limit(1);
  if (!g || g.state === "ended") return;
  if (g.state === "question") { await db.update(liveGames).set({ state: "results" }).where(eq(liveGames.id, gameId)); return; }
  const next = g.current + 1;
  if (next >= g.perguntas.length) { await db.update(liveGames).set({ state: "ended" }).where(eq(liveGames.id, gameId)); return; }
  await db.update(liveGames).set({ state: "question", current: next, questionStartedAt: new Date() }).where(eq(liveGames.id, gameId));
}
export async function encerrarJogoAction(gameId: string) {
  const ctx = await requireCtx();
  await db.update(liveGames).set({ state: "ended" }).where(and(eq(liveGames.id, gameId), eq(liveGames.hostId, ctx.user.id)));
}
