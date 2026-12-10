"use server";
import { randomBytes } from "node:crypto";
import { after } from "next/server";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db";
import { assistantFiles } from "@/db/schema";
import { requireCtx } from "@/lib/session";
import { aiAvailable } from "@/lib/ai";
import { exigirCreditos, SemCreditos } from "@/lib/credits";
import { rateLimit } from "@/lib/ratelimit";
import { track } from "@/lib/audit";
import { extractTextFromFile } from "@/lib/materials";
import { baixarImagens, buscarImagem } from "@/lib/assistente/imagens";
import { deckSchema, normalizar, pedidosDeImagem, slideSchema, TEMAS_DECK, type DeckSalvo, type ImagemBaixada } from "@/lib/core/deck";
import { DENSIDADES, gerarDeck, metaDe, type PedidoDeck } from "@/lib/apresentacoes/gerar";
import { gradeLabel, subjectLabel } from "@/lib/taxonomy";
import type { FormState } from "@/components/form";

const TEXTO_ANEXO = 20_000;

async function meu(id: string, ownerId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [f] = await db.select().from(assistantFiles).where(and(eq(assistantFiles.id, id), eq(assistantFiles.ownerId, ownerId))).limit(1);
  return f ?? null;
}
const gravar = (id: string, data: DeckSalvo, title?: string) => db.update(assistantFiles).set({ data, ...(title ? { title } : {}) }).where(eq(assistantFiles.id, id));

const Form = z.object({
  disciplina: z.string().trim().min(1, "Escolha a disciplina.").max(60),
  ano: z.string().trim().min(1, "Escolha o ano escolar.").max(20),
  assunto: z.string().trim().min(3, "Escreva o assunto da aula.").max(200),
  minutos: z.coerce.number().int().min(10, "A duração mínima é de 10 minutos.").max(240, "A duração máxima é de 240 minutos."),
  densidade: z.enum(DENSIDADES).default("padrao"),
  idioma: z.string().trim().min(2).max(40).default("Português do Brasil"),
  detalhes: z.string().trim().max(1500).default(""),
  tema: z.string().refine((t) => t === "auto" || TEMAS_DECK.some((x) => x.id === t), "Tema inválido.").default("auto"),
});

/** Cria a apresentação a partir do formulário: grava um registro "gerando", abre a tela de acompanhamento e gera em segundo plano. */
export async function criarApresentacaoAction(_: FormState, fd: FormData): Promise<FormState> {
  const ctx = await requireCtx();
  if (!aiAvailable()) return { error: "A GizIA ainda não foi ativada nesta instalação (falta configurar a chave de IA)." };
  const p = Form.safeParse(Object.fromEntries(fd));
  if (!p.success) return { error: p.error.issues[0].message };
  try { await exigirCreditos(ctx.user.id); } catch (e) { if (e instanceof SemCreditos) return { error: e.message }; throw e; }
  if (!(await rateLimit(`apresentacao:${ctx.user.id}`, 12, 3600))) return { error: "Muitas apresentações em pouco tempo. Tente de novo em alguns minutos." };
  const bncc = fd.getAll("bncc").map((x) => String(x).trim()).filter(Boolean).slice(0, 12).map((x) => x.slice(0, 200));
  let anexo: PedidoDeck["anexo"];
  const arq = fd.get("anexo");
  if (arq instanceof File && arq.size > 0) {
    const r = await extractTextFromFile(arq);
    if ("error" in r) return { error: `${arq.name}: ${r.error}` };
    anexo = { nome: arq.name.slice(0, 120), texto: r.text.slice(0, TEXTO_ANEXO) };
  }
  const pedido: PedidoDeck = { ...p.data, disciplina: subjectLabel(p.data.disciplina), ano: gradeLabel(p.data.ano), bncc, anexo };
  const [f] = await db.insert(assistantFiles).values({
    orgId: ctx.org.id, ownerId: ctx.user.id, kind: "pptx", title: pedido.assunto,
    data: { titulo: pedido.assunto, slides: [], tema: pedido.tema === "auto" ? "giz" : pedido.tema, status: "gerando", etapa: "Entendendo o pedido", iniciadoEm: Date.now(), meta: metaDe(pedido) },
  }).returning({ id: assistantFiles.id });
  await track("deck_create", ctx.user.id, ctx.org.id, { minutos: pedido.minutos, anexo: !!anexo });
  after(() => gerarEmSegundoPlano(f.id, pedido));
  redirect(`/app/apresentacoes/${f.id}`);
}

async function gerarEmSegundoPlano(id: string, pedido: PedidoDeck) {
  const [f] = await db.select().from(assistantFiles).where(eq(assistantFiles.id, id)).limit(1);
  if (!f) return;
  const base = f.data;
  const etapa = async (e: string) => { await gravar(id, { ...base, etapa: e }); };
  try {
    const entrada = await gerarDeck(pedido, etapa);
    await etapa("Buscando as fotos");
    const imagens = await baixarImagens(pedidosDeImagem(entrada));
    const pronto = normalizar({ ...entrada, imagens });
    await gravar(id, { ...pronto, status: "pronto", etapa: undefined, meta: base.meta }, entrada.titulo);
  } catch (e) {
    await gravar(id, { ...base, status: "erro", etapa: undefined, erro: e instanceof Error ? e.message.slice(0, 300) : "Falha ao gerar." });
  }
}

/** Gera de novo uma apresentação que falhou, com o mesmo pedido. */
export async function tentarDeNovoAction(id: string): Promise<{ erro?: string }> {
  const ctx = await requireCtx();
  const f = await meu(id, ctx.user.id);
  if (!f || f.data.status !== "erro" || !f.data.meta) return { erro: "Não foi possível tentar de novo." };
  try { await exigirCreditos(ctx.user.id); } catch (e) { if (e instanceof SemCreditos) return { erro: e.message }; throw e; }
  const m = f.data.meta;
  const pedido: PedidoDeck = { disciplina: m.disciplina ?? "", ano: m.ano ?? "", assunto: m.assunto ?? f.title, minutos: m.minutos ?? 50, densidade: (DENSIDADES as readonly string[]).includes(m.densidade ?? "") ? (m.densidade as PedidoDeck["densidade"]) : "padrao", bncc: m.bncc ?? [], idioma: m.idioma ?? "Português do Brasil", detalhes: m.detalhes ?? "", tema: f.data.tema ?? "auto" };
  await gravar(id, { ...f.data, status: "gerando", etapa: "Entendendo o pedido", erro: undefined, iniciadoEm: Date.now() });
  after(() => gerarEmSegundoPlano(id, pedido));
  return {};
}

export type Estado = { status: "gerando" | "pronto" | "erro"; etapa?: string; erro?: string };
/** Estado da geração, para a tela de acompanhamento. Uma geração parada há mais de 6 minutos conta como erro. */
export async function estadoAction(id: string): Promise<Estado | null> {
  const ctx = await requireCtx();
  const f = await meu(id, ctx.user.id);
  if (!f) return null;
  const d = f.data;
  const status = d.status ?? "pronto";
  if (status === "gerando" && Date.now() - (d.iniciadoEm ?? 0) > 6 * 60_000) return { status: "erro", erro: "A geração demorou demais. Tente de novo." };
  return { status, etapa: d.etapa, erro: d.erro };
}

const Salvar = deckSchema.pick({ titulo: true, subtitulo: true, tema: true, capaImagem: true, fundo: true, capaEstilo: true, transicao: true }).extend({ slides: z.array(slideSchema).min(1).max(40) });
export type Edicao = z.input<typeof Salvar>;

/** Salva o que o professor editou. As fotos ficam no servidor (só as dos slides que ainda existem). */
export async function salvarApresentacaoAction(id: string, edicao: Edicao): Promise<{ ok?: true; erro?: string }> {
  const ctx = await requireCtx();
  const f = await meu(id, ctx.user.id);
  if (!f) return { erro: "Apresentação não encontrada." };
  if (f.data.status === "gerando") return { erro: "A apresentação ainda está sendo gerada." };
  const p = Salvar.safeParse(edicao);
  if (!p.success) return { erro: p.error.issues[0].path.join(".") + ": " + p.error.issues[0].message };
  const novo = normalizar({ ...p.data, imagens: f.data.imagens } as Parameters<typeof normalizar>[0]);
  const ids = new Set(novo.slides.map((s) => s.id));
  const imagens = Object.fromEntries(Object.entries(novo.imagens ?? {}).filter(([k]) => k === "capa" ? !!p.data.capaImagem : ids.has(k)));
  await gravar(id, { ...f.data, ...novo, imagens: Object.keys(imagens).length ? imagens : undefined }, p.data.titulo);
  return { ok: true };
}

/** Busca outra foto livre (Wikimedia) para a capa ou para um slide. */
export async function trocarFotoAction(id: string, chave: string, busca: string): Promise<{ imagem?: ImagemBaixada; erro?: string }> {
  const ctx = await requireCtx();
  if (!/^[\w-]{1,16}$/.test(chave) || busca.trim().length < 2 || busca.length > 80) return { erro: "Descreva a foto em poucas palavras (em inglês funciona melhor)." };
  if (!(await rateLimit(`foto:${ctx.user.id}`, 60, 3600))) return { erro: "Muitas buscas de foto seguidas. Espere um pouco." };
  const f = await meu(id, ctx.user.id);
  if (!f) return { erro: "Apresentação não encontrada." };
  const im = await buscarImagem(busca.trim());
  if (!im) return { erro: "Não achei uma foto livre para essa busca. Tente outros termos (em inglês)." };
  await gravar(id, { ...f.data, imagens: { ...(f.data.imagens ?? {}), [chave]: im } });
  return { imagem: im };
}

/** Liga ou desliga o link público (só leitura, sem login). */
export async function compartilharAction(id: string, ligar: boolean): Promise<{ token?: string | null; erro?: string }> {
  const ctx = await requireCtx();
  const f = await meu(id, ctx.user.id);
  if (!f || f.data.status === "gerando") return { erro: "Apresentação não encontrada." };
  const token = ligar ? (f.data.publicToken ?? randomBytes(9).toString("base64url")) : undefined;
  await gravar(id, { ...f.data, publicToken: token });
  return { token: token ?? null };
}

export async function duplicarApresentacaoAction(id: string): Promise<void> {
  const ctx = await requireCtx();
  const f = await meu(id, ctx.user.id);
  if (!f || f.data.status === "gerando") return;
  const [n] = await db.insert(assistantFiles).values({ orgId: f.orgId, ownerId: ctx.user.id, kind: f.kind, title: `${f.title} (cópia)`.slice(0, 100), data: { ...f.data, titulo: `${f.title} (cópia)`.slice(0, 100), publicToken: undefined } }).returning({ id: assistantFiles.id });
  redirect(`/app/apresentacoes/${n.id}`);
}

export async function excluirApresentacaoAction(id: string): Promise<void> {
  const ctx = await requireCtx();
  if (!(await meu(id, ctx.user.id))) return;
  await db.delete(assistantFiles).where(and(eq(assistantFiles.id, id), eq(assistantFiles.ownerId, ctx.user.id)));
  redirect("/app/apresentacoes");
}
