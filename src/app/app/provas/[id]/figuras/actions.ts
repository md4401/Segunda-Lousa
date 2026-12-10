"use server";
import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import sharp from "sharp";
import { db } from "@/db";
import { assessmentItems, questionImages, type ItemOverride } from "@/db/schema";
import { requireCtx } from "@/lib/session";
import { loadAssessment } from "@/lib/access";
import { renderFormula, LATEX_MAX } from "@/lib/formula";
import { rateLimit } from "@/lib/ratelimit";

type R = { ok: true } | { ok: false; error: string };
const MAX_BYTES = 4 * 1024 * 1024;
const MAX_POR_QUESTAO = 8;

async function guard(assessmentId: string, itemId: string) {
  const ctx = await requireCtx();
  const a = await loadAssessment(ctx, assessmentId);
  if (a.ownerId !== ctx.user.id && ctx.org.role !== "coordinator") return { error: "Só quem criou a prova (ou a coordenação) pode editar." } as const;
  const [item] = await db.select().from(assessmentItems).where(and(eq(assessmentItems.id, itemId), eq(assessmentItems.assessmentId, assessmentId))).limit(1);
  if (!item) return { error: "Questão não encontrada nesta prova." } as const;
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(questionImages).where(eq(questionImages.assessmentItemId, itemId));
  return { error: undefined, ctx, a, item, n } as const;
}
const done = (id: string) => { revalidatePath(`/app/provas/${id}`); revalidatePath(`/app/provas/${id}/previa`); revalidatePath(`/app/provas/${id}/editar`); };

/** Envia uma imagem (PNG, JPG, WEBP ou GIF) para a questão. Vira PNG de até 1600 px de largura. */
export async function adicionarImagemAction(assessmentId: string, itemId: string, fd: FormData): Promise<R> {
  const g = await guard(assessmentId, itemId);
  if (g.error !== undefined) return { ok: false, error: g.error };
  if (g.n >= MAX_POR_QUESTAO) return { ok: false, error: `Cada questão aceita até ${MAX_POR_QUESTAO} imagens e fórmulas.` };
  const f = fd.get("file");
  if (!(f instanceof File) || f.size === 0) return { ok: false, error: "Escolha uma imagem." };
  if (f.size > MAX_BYTES) return { ok: false, error: "A imagem passa de 4 MB. Reduza e tente de novo." };
  if (!/^image\/(png|jpe?g|webp|gif)$/.test(f.type)) return { ok: false, error: "Formato não suportado. Use PNG, JPG, WEBP ou GIF." };
  if (!(await rateLimit(`figura:${g.ctx.user.id}`, 60, 3600))) return { ok: false, error: "Muitos envios em pouco tempo. Tente de novo mais tarde." };
  try {
    // Remove metadados (EXIF/GPS), corrige a rotação, limita o tamanho e achata a transparência sobre branco.
    const { data, info } = await sharp(Buffer.from(await f.arrayBuffer()), { limitInputPixels: 40_000_000 }).rotate().resize({ width: 1600, withoutEnlargement: true }).flatten({ background: "#ffffff" }).png().toBuffer({ resolveWithObject: true });
    await db.insert(questionImages).values({ questionId: g.item.questionId, assessmentItemId: itemId, position: g.n, mime: "image/png", width: info.width, height: info.height, data });
  } catch { return { ok: false, error: "Não consegui ler essa imagem. Tente outro arquivo." }; }
  done(assessmentId);
  return { ok: true };
}

/** Prévia da fórmula (PNG em data URL) enquanto o professor digita. */
export async function previaFormulaAction(latex: string): Promise<{ ok: true; src: string; width: number } | { ok: false; error: string }> {
  const ctx = await requireCtx();
  if (!(await rateLimit(`formula-previa:${ctx.user.id}`, 240, 3600))) return { ok: false, error: "Muitas prévias em pouco tempo. Aguarde um pouco." };
  try { const r = await renderFormula(String(latex ?? "")); return { ok: true, src: `data:image/png;base64,${r.png.toString("base64")}`, width: r.width }; }
  catch (e) { return { ok: false, error: e instanceof Error ? e.message : "Fórmula inválida." }; }
}

/** Insere uma fórmula nova ou, com `figuraId`, troca a fórmula de uma já existente. */
export async function salvarFormulaAction(assessmentId: string, itemId: string, latex: string, figuraId?: string): Promise<R> {
  const g = await guard(assessmentId, itemId);
  if (g.error !== undefined) return { ok: false, error: g.error };
  const src = String(latex ?? "").trim().slice(0, LATEX_MAX + 1);
  if (!figuraId && g.n >= MAX_POR_QUESTAO) return { ok: false, error: `Cada questão aceita até ${MAX_POR_QUESTAO} imagens e fórmulas.` };
  try {
    const r = await renderFormula(src);
    if (figuraId) {
      const up = await db.update(questionImages).set({ latex: src, data: r.png, width: r.width, height: r.height }).where(and(eq(questionImages.id, figuraId), eq(questionImages.assessmentItemId, itemId))).returning({ id: questionImages.id });
      if (!up.length) return { ok: false, error: "Fórmula não encontrada." };
    } else await db.insert(questionImages).values({ questionId: g.item.questionId, assessmentItemId: itemId, latex: src, position: g.n, mime: "image/png", width: r.width, height: r.height, data: r.png });
  } catch (e) { return { ok: false, error: e instanceof Error ? e.message : "Fórmula inválida." }; }
  done(assessmentId);
  return { ok: true };
}

/** Remove uma figura desta questão. Se for do banco, ela só some desta prova (o banco não muda). */
export async function removerFiguraAction(assessmentId: string, itemId: string, figuraId: string): Promise<R> {
  const g = await guard(assessmentId, itemId);
  if (g.error !== undefined) return { ok: false, error: g.error };
  const del = await db.delete(questionImages).where(and(eq(questionImages.id, figuraId), eq(questionImages.assessmentItemId, itemId))).returning({ id: questionImages.id });
  if (!del.length) {
    const [bank] = await db.select({ id: questionImages.id }).from(questionImages).where(and(eq(questionImages.id, figuraId), eq(questionImages.questionId, g.item.questionId), sql`${questionImages.assessmentItemId} is null`)).limit(1);
    if (!bank) return { ok: false, error: "Figura não encontrada." };
    const ov: ItemOverride = { ...(g.item.override ?? {}), ocultarFiguras: [...new Set([...(g.item.override?.ocultarFiguras ?? []), figuraId])] };
    await db.update(assessmentItems).set({ override: ov }).where(eq(assessmentItems.id, itemId));
  }
  done(assessmentId);
  return { ok: true };
}

/** Traz de volta as figuras do banco escondidas nesta questão. */
export async function restaurarFigurasAction(assessmentId: string, itemId: string): Promise<R> {
  const g = await guard(assessmentId, itemId);
  if (g.error !== undefined) return { ok: false, error: g.error };
  if (g.item.override?.ocultarFiguras?.length) {
    const { ocultarFiguras: _o, ...rest } = g.item.override;
    void _o;
    await db.update(assessmentItems).set({ override: Object.keys(rest).length ? rest : null }).where(eq(assessmentItems.id, itemId));
  }
  done(assessmentId);
  return { ok: true };
}
