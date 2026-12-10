import { z } from "zod";

/** Temas visuais das apresentações. A GizIA escolhe pelo assunto; cada um tem paleta e fontes que combinam entre si. */
export type Decor = "cantos" | "faixa" | "caderno";
export type TemaDeck = { id: string; nome: string; para: string; escuro: string; claro: string; primaria: string; secundaria: string; destaque: string; fonteTitulo: string; fonteCorpo: string; decor?: Decor };
export const TEMAS_DECK: TemaDeck[] = [
  { id: "ceu", nome: "Céu", para: "matemática, ciências exatas, tecnologia", escuro: "14213D", claro: "F4F7FF", primaria: "2F5BEA", secundaria: "DCE6FF", destaque: "F5A524", fonteTitulo: "Calibri", fonteCorpo: "Calibri" },
  { id: "folha", nome: "Folha", para: "biologia, ecologia, geografia física, ciências da natureza", escuro: "0F3D2E", claro: "F2FAF5", primaria: "1F7A5C", secundaria: "D6EFE3", destaque: "F2B134", fonteTitulo: "Calibri", fonteCorpo: "Calibri" },
  { id: "terra", nome: "Terra", para: "história, geografia humana, sociologia", escuro: "3B2417", claro: "FBF5EE", primaria: "9A4F2A", secundaria: "F0DFCB", destaque: "C9A227", fonteTitulo: "Georgia", fonteCorpo: "Calibri" },
  { id: "bordo", nome: "Bordô", para: "literatura, língua portuguesa, redação, filosofia", escuro: "2B0F1A", claro: "FBF4F6", primaria: "7A1F3D", secundaria: "F2D9E1", destaque: "E3B04B", fonteTitulo: "Georgia", fonteCorpo: "Calibri" },
  { id: "oceano", nome: "Oceano", para: "química, física, astronomia", escuro: "0B2E3A", claro: "F0FAFC", primaria: "0E7490", secundaria: "D3EFF5", destaque: "FF7A59", fonteTitulo: "Calibri", fonteCorpo: "Calibri" },
  { id: "lilas", nome: "Lilás", para: "arte, música, línguas estrangeiras, projeto de vida", escuro: "241A4D", claro: "F6F3FF", primaria: "6D4AFF", secundaria: "E4DCFF", destaque: "FF6FB1", fonteTitulo: "Calibri", fonteCorpo: "Calibri" },
  { id: "sol", nome: "Sol", para: "turmas do 6º e 7º ano, temas leves e lúdicos", escuro: "4A2C00", claro: "FFFBEB", primaria: "F59E0B", secundaria: "FDE9B8", destaque: "2563EB", fonteTitulo: "Calibri", fonteCorpo: "Calibri" },
  { id: "giz", nome: "Giz", para: "visual da Segunda Lousa: azul limpo, serve para qualquer assunto", escuro: "0A1A3F", claro: "FFFFFF", primaria: "1F4FE0", secundaria: "EAF0FF", destaque: "F5A524", fonteTitulo: "Calibri", fonteCorpo: "Calibri" },
  { id: "lousa", nome: "Lousa", para: "aula tradicional: verde de lousa com detalhes em giz", escuro: "17302A", claro: "F3F1E6", primaria: "2F7D6B", secundaria: "DDE8DF", destaque: "F2D16B", fonteTitulo: "Georgia", fonteCorpo: "Calibri", decor: "faixa" },
  { id: "caderno", nome: "Caderno", para: "turmas jovens, revisões e atividades com cara de caderno", escuro: "1B2B4B", claro: "FFFEFA", primaria: "E4572E", secundaria: "FDE7DF", destaque: "2E86DE", fonteTitulo: "Calibri", fonteCorpo: "Calibri", decor: "caderno" },
  { id: "confete", nome: "Confete", para: "temas lúdicos, séries iniciais, datas comemorativas", escuro: "3A1457", claro: "FFF8FD", primaria: "B83FD0", secundaria: "F6DDFB", destaque: "FFC83D", fonteTitulo: "Calibri", fonteCorpo: "Calibri", decor: "cantos" },
  { id: "noturno", nome: "Noturno", para: "salas escuras e projetor: fundo escuro com bom contraste", escuro: "070B1C", claro: "151C3A", primaria: "5B8CFF", secundaria: "9FB1F5", destaque: "FFB84D", fonteTitulo: "Calibri", fonteCorpo: "Calibri" },
  { id: "grafite", nome: "Grafite", para: "neutro e sóbrio, qualquer assunto", escuro: "111827", claro: "F9FAFB", primaria: "374151", secundaria: "E5E7EB", destaque: "10B981", fonteTitulo: "Calibri", fonteCorpo: "Calibri" },
];
export const temaPorId = (id?: string) => TEMAS_DECK.find((t) => t.id === id) ?? TEMAS_DECK[0];

export const TRANSICOES = [{ id: "nenhuma", nome: "Nenhuma" }, { id: "esmaecer", nome: "Esmaecer" }, { id: "deslizar", nome: "Deslizar" }, { id: "zoom", nome: "Zoom" }] as const;
export const CAPAS = [{ id: "lateral", nome: "Foto ao lado" }, { id: "centro", nome: "Centralizada" }, { id: "foto", nome: "Foto de fundo" }] as const;
export const FUNDOS = [{ id: "", nome: "Padrão do tema" }, { id: "FFFFFF", nome: "Branco" }, { id: "FBF7EE", nome: "Papel" }, { id: "EEF2F7", nome: "Cinza claro" }, { id: "E3EDFF", nome: "Azul claro" }, { id: "E4F4EA", nome: "Verde claro" }, { id: "FFF1D6", nome: "Amarelo claro" }, { id: "1A2238", nome: "Escuro" }] as const;
const hex = z.string().regex(/^[0-9A-Fa-f]{6}$/);

/** Luminância percebida (0 a 1) de uma cor hex. */
export const luz = (h: string) => { const c = (i: number) => parseInt(h.slice(i, i + 2), 16) / 255; return 0.2126 * c(0) + 0.7152 * c(2) + 0.0722 * c(4); };
const misturar = (a: string, b: string, t: number) => { const f = (i: number) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0"); return `${f(0)}${f(2)}${f(4)}`.toUpperCase(); };
/** Tema para slides de fundo claro com o fundo escolhido: se o fundo for escuro, o texto vira claro. */
/** Fundo do slide de citação: o tom secundário do tema, ou um tom um pouco mais claro que o fundo quando o tema é escuro. */
export const fundoCitacao = (T: TemaDeck) => (luz(T.claro) < 0.45 ? misturar(T.claro, "FFFFFF", 0.1) : T.secundaria);
export function temaComFundo(t: TemaDeck, fundo?: string): TemaDeck {
  const bg = (fundo && /^[0-9A-Fa-f]{6}$/.test(fundo) ? fundo : t.claro).toUpperCase();
  if (luz(bg) >= 0.45) return { ...t, claro: bg };
  return { ...t, claro: bg, escuro: "F5F7FF", secundaria: bg === t.claro.toUpperCase() ? t.secundaria : misturar(bg, "FFFFFF", 0.14) };
}

const txt = (max: number) => z.string().trim().min(1).max(max);
const imagem = z.object({ busca: txt(80).describe("termos de busca em inglês para achar uma foto livre"), legenda: z.string().trim().max(120).optional() }).optional();
const topicos = (n: number, max: number) => z.array(txt(max)).max(n).default([]);
const nt = { notas: z.string().max(1500).optional(), id: z.string().max(16).optional(), fundo: hex.optional() };

/** Slides: cada `layout` tem só os campos que ele usa. Texto curto de propósito (um slide = uma ideia). */
export const slideSchema = z.discriminatedUnion("layout", [
  z.object({ layout: z.literal("topicos"), titulo: txt(70), topicos: topicos(5, 95), imagem, ...nt }),
  z.object({ layout: z.literal("secao"), titulo: txt(70), subtitulo: z.string().trim().max(110).optional(), ...nt }),
  z.object({ layout: z.literal("destaque"), titulo: txt(130), apoio: z.string().trim().max(140).optional(), ...nt }),
  z.object({ layout: z.literal("numero"), numero: txt(14), titulo: txt(90), apoio: z.string().trim().max(140).optional(), ...nt }),
  z.object({ layout: z.literal("citacao"), texto: txt(220), autor: z.string().trim().max(90).optional(), ...nt }),
  z.object({ layout: z.literal("comparacao"), titulo: txt(70), esquerda: z.object({ titulo: txt(40), topicos: topicos(4, 80) }), direita: z.object({ titulo: txt(40), topicos: topicos(4, 80) }), ...nt }),
  z.object({ layout: z.literal("linha_do_tempo"), titulo: txt(70), eventos: z.array(z.object({ quando: txt(22), texto: txt(80) })).min(2).max(5), ...nt }),
  z.object({ layout: z.literal("imagem"), titulo: z.string().trim().max(70).optional(), imagem: z.object({ busca: txt(80), legenda: z.string().trim().max(120).optional() }), ...nt }),
  z.object({ layout: z.literal("atividade"), titulo: txt(60), enunciado: txt(220), passos: topicos(4, 90), ...nt }),
  z.object({ layout: z.literal("encerramento"), titulo: txt(70), apoio: z.string().trim().max(160).optional(), ...nt }),
]);
export type Slide = z.infer<typeof slideSchema>;

export const deckSchema = z.object({
  titulo: txt(100), subtitulo: z.string().trim().max(120).optional(), tema: z.string().max(20).default("ceu"),
  capaImagem: z.object({ busca: txt(80) }).optional(),
  fundo: hex.optional(), capaEstilo: z.enum(["lateral", "centro", "foto"]).optional(), transicao: z.enum(["nenhuma", "esmaecer", "deslizar", "zoom"]).optional(),
  slides: z.array(slideSchema).min(3).max(16),
});
export type DeckEntrada = z.infer<typeof deckSchema>;
export type Credito = { slide: number; texto: string };
export type ImagemBaixada = { dataUrl: string; credito: string };
/** Deck pronto para renderizar: entrada + imagens já baixadas (índice do slide → imagem; "capa" para a capa). */
export type Deck = Omit<DeckEntrada, "tema"> & { tema: string; imagens?: Record<string, ImagemBaixada> };

/** Chave da imagem de um slide: o id estável (ou a posição, em apresentações antigas). */
export const chaveDe = (s: { id?: string }, i: number) => s.id ?? String(i);

/** Busca de imagem de cada slide (a chave é o id do slide, para sobreviver a reordenações). */
export function pedidosDeImagem(d: DeckEntrada): { chave: string; busca: string }[] {
  const out: { chave: string; busca: string }[] = [];
  if (d.capaImagem) out.push({ chave: "capa", busca: d.capaImagem.busca });
  d.slides.forEach((s, i) => { if ("imagem" in s && s.imagem) out.push({ chave: chaveDe(s, i), busca: s.imagem.busca }); });
  return out.slice(0, 6);
}

type SlideLegado = { titulo: string; topicos: string[]; notas?: string };
export type Meta = { disciplina?: string; ano?: string; assunto?: string; minutos?: number; densidade?: string; bncc?: string[]; idioma?: string; detalhes?: string; anexo?: string };
/** O que fica guardado no banco: o deck novo ou o formato antigo (só título e tópicos). `status` ausente = pronto. */
export type DeckSalvo = Omit<Deck, "slides" | "tema"> & {
  tema?: string; slides: (Slide | SlideLegado)[];
  status?: "gerando" | "pronto" | "erro"; etapa?: string; erro?: string; iniciadoEm?: number; publicToken?: string; meta?: Meta;
};
export function paraRender(d: DeckSalvo): Deck {
  return normalizar({ ...d, tema: d.tema ?? "ceu", slides: d.slides.map((s) => ("layout" in s ? s : { layout: "topicos" as const, titulo: s.titulo, topicos: s.topicos.slice(0, 5), notas: s.notas })) } as Deck);
}

/** Dá um id estável a cada slide e passa imagens antigas (chaveadas pela posição) para o id. Idempotente. */
export function normalizar<T extends { slides: Slide[]; imagens?: Record<string, ImagemBaixada> }>(d: T): T {
  const usados = new Set(d.slides.map((s) => s.id).filter(Boolean) as string[]);
  const imagens: Record<string, ImagemBaixada> = {};
  const antigas = d.imagens ?? {};
  if (antigas.capa) imagens.capa = antigas.capa;
  let seq = 0;
  const novoId = () => { let id: string; do { id = `s${++seq}`; } while (usados.has(id)); usados.add(id); return id; };
  const slides = d.slides.map((s, i) => {
    const id = s.id ?? novoId();
    const img = antigas[id] ?? (s.id ? undefined : antigas[String(i)]);
    if (img) imagens[id] = img;
    return s.id ? s : { ...s, id };
  });
  return { ...d, slides, imagens: Object.keys(imagens).length ? imagens : undefined };
}

export const LAYOUTS = [
  { id: "topicos", nome: "Tópicos" }, { id: "secao", nome: "Divisória" }, { id: "destaque", nome: "Destaque" }, { id: "numero", nome: "Número" }, { id: "citacao", nome: "Citação" },
  { id: "comparacao", nome: "Comparação" }, { id: "linha_do_tempo", nome: "Linha do tempo" }, { id: "imagem", nome: "Imagem" }, { id: "atividade", nome: "Atividade" }, { id: "encerramento", nome: "Encerramento" },
] as const;
export type LayoutId = (typeof LAYOUTS)[number]["id"];

/** Slide novo de um modelo, com texto de exemplo para o professor trocar. */
export function slideNovo(layout: LayoutId, id: string): Slide {
  switch (layout) {
    case "topicos": return { layout, id, titulo: "Título do slide", topicos: ["Primeira ideia", "Segunda ideia", "Terceira ideia"] };
    case "secao": return { layout, id, titulo: "Nova seção", subtitulo: "Do que vamos falar agora" };
    case "destaque": return { layout, id, titulo: "A ideia principal em uma frase" };
    case "numero": return { layout, id, numero: "100", titulo: "O que esse número mostra", apoio: "Contexto do dado" };
    case "citacao": return { layout, id, texto: "Escreva aqui a citação.", autor: "Autor" };
    case "comparacao": return { layout, id, titulo: "Duas ideias lado a lado", esquerda: { titulo: "Lado A", topicos: ["Ponto 1", "Ponto 2"] }, direita: { titulo: "Lado B", topicos: ["Ponto 1", "Ponto 2"] } };
    case "linha_do_tempo": return { layout, id, titulo: "Linha do tempo", eventos: [{ quando: "Início", texto: "Primeiro marco" }, { quando: "Meio", texto: "Segundo marco" }, { quando: "Fim", texto: "Terceiro marco" }] };
    case "imagem": return { layout, id, titulo: "Título da imagem", imagem: { busca: "classroom" } };
    case "atividade": return { layout, id, titulo: "Atividade", enunciado: "Explique a tarefa para a turma.", passos: ["Primeiro passo", "Segundo passo"] };
    case "encerramento": return { layout, id, titulo: "Obrigado!", apoio: "Perguntas?" };
  }
}

/** Troca o modelo de um slide aproveitando o título, os tópicos e as notas. */
export function trocarModelo(s: Slide, layout: LayoutId): Slide {
  if (s.layout === layout) return s;
  const titulo = "titulo" in s && s.titulo ? s.titulo : "texto" in s ? s.texto.slice(0, 70) : "Título do slide";
  const lista: string[] = "topicos" in s ? s.topicos : "passos" in s ? s.passos : [];
  const base = slideNovo(layout, s.id ?? "x");
  const out = { ...base, id: s.id, notas: s.notas, fundo: s.fundo } as Slide;
  if ("titulo" in out) (out as { titulo: string }).titulo = titulo.slice(0, 60);
  if (out.layout === "topicos") out.topicos = lista.length ? lista.slice(0, 5) : out.topicos;
  if (out.layout === "atividade") { out.passos = lista.slice(0, 4).length ? lista.slice(0, 4) : out.passos; if ("apoio" in s && s.apoio) out.enunciado = s.apoio; }
  if (out.layout === "destaque" || out.layout === "encerramento") { const ap = "apoio" in s ? s.apoio : "subtitulo" in s ? s.subtitulo : undefined; if (ap) out.apoio = ap; }
  if (out.layout === "citacao") out.texto = titulo.slice(0, 200);
  return out;
}

/** Sequência de ids para novos slides: maior `sN` existente + 1. */
export function proximoId(slides: { id?: string }[]): string {
  const n = Math.max(0, ...slides.map((s) => Number(/^s(\d+)$/.exec(s.id ?? "")?.[1] ?? 0)));
  return `s${n + 1}`;
}
