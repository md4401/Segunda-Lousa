import "server-only";
import { and, asc, inArray, isNull } from "drizzle-orm";
import { db } from "@/db";
import { questionImages } from "@/db/schema";

export type Figura = { id: string; width: number; height: number; latex?: string | null; doItem?: boolean };

/** Figuras (só metadados) por questão, na ordem em que aparecem. Uma consulta para várias questões. */
export async function figurasPorQuestao(questionIds: string[]): Promise<Map<string, Figura[]>> {
  const out = new Map<string, Figura[]>();
  if (!questionIds.length) return out;
  const rows = await db.select({ id: questionImages.id, q: questionImages.questionId, width: questionImages.width, height: questionImages.height }).from(questionImages).where(and(inArray(questionImages.questionId, [...new Set(questionIds)]), isNull(questionImages.assessmentItemId))).orderBy(asc(questionImages.questionId), asc(questionImages.position));
  for (const r of rows) (out.get(r.q) ?? out.set(r.q, []).get(r.q)!).push({ id: r.id, width: r.width, height: r.height });
  return out;
}

type ItemRef = { itemId: string; questionId: string; ocultar?: string[] | null };

/** Figuras de cada questão da prova (por item): as do banco, menos as escondidas, mais as imagens e fórmulas do professor. */
export async function figurasPorItem(items: ItemRef[]): Promise<Map<string, Figura[]>> {
  const out = new Map<string, Figura[]>();
  if (!items.length) return out;
  const bank = await figurasPorQuestao(items.map((i) => i.questionId));
  const own = await db.select({ id: questionImages.id, item: questionImages.assessmentItemId, width: questionImages.width, height: questionImages.height, latex: questionImages.latex }).from(questionImages).where(inArray(questionImages.assessmentItemId, items.map((i) => i.itemId))).orderBy(asc(questionImages.position), asc(questionImages.createdAt));
  for (const it of items) {
    const hide = new Set(it.ocultar ?? []);
    out.set(it.itemId, [
      ...(bank.get(it.questionId) ?? []).filter((f) => !hide.has(f.id)),
      ...own.filter((o) => o.item === it.itemId).map((o) => ({ id: o.id, width: o.width, height: o.height, latex: o.latex, doItem: true })),
    ]);
  }
  return out;
}

/** Bytes das figuras de cada questão da prova (para PDF e Word), por item. */
export async function figurasComBytes(items: ItemRef[]): Promise<Map<string, { bytes: Buffer; width: number; height: number; latex?: boolean }[]>> {
  const out = new Map<string, { bytes: Buffer; width: number; height: number; latex?: boolean }[]>();
  const metas = await figurasPorItem(items);
  const ids = [...new Set([...metas.values()].flat().map((f) => f.id))];
  if (!ids.length) return out;
  const rows = await db.select({ id: questionImages.id, data: questionImages.data }).from(questionImages).where(inArray(questionImages.id, ids));
  const data = new Map(rows.map((r) => [r.id, r.data]));
  for (const [itemId, figs] of metas) out.set(itemId, figs.filter((f) => data.has(f.id)).map((f) => ({ bytes: data.get(f.id)!, width: f.width, height: f.height, latex: !!f.latex })));
  return out;
}

/** Tamanho em pontos (1/72") de uma figura cabendo na largura/altura máximas, sem ampliar além de 1 px = 0,5 pt. */
/** `cap` é o tamanho máximo por pixel; fórmulas são geradas em 3x e usam um terço do padrão. */
export function ajustar(w: number, h: number, maxW: number, maxH: number, cap = 0.5) {
  const s = Math.min(maxW / w, maxH / h, cap);
  return { w: w * s, h: h * s };
}

/** Copia as imagens e fórmulas de itens de uma prova para os itens correspondentes de outra (duplicar, versões adaptadas). */
export async function copiarFigurasDosItens(pares: { de: string; para: string }[]) {
  if (!pares.length) return;
  const rows = await db.select().from(questionImages).where(inArray(questionImages.assessmentItemId, pares.map((p) => p.de)));
  const alvo = new Map(pares.map((p) => [p.de, p.para]));
  const novas = rows.map(({ id: _id, createdAt: _c, ...r }) => { void _id; void _c; return { ...r, assessmentItemId: alvo.get(r.assessmentItemId!)! }; });
  if (novas.length) await db.insert(questionImages).values(novas);
}
