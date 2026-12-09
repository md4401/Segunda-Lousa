import { rs } from "../rust";

/** Busca do banco de questões: sem acento, por frase, por palavras e por assuntos relacionados (ex.: autor → obras e movimento). */
// Normalização, interpretação da consulta, pontuação e destaque rodam no núcleo Rust (rust/core/src/search.rs).
export const norm = (s: string) => rs<string>("norm", s);

export type Entity = { id: string; label: string; names: string[]; related: string[] };
/** Conhecimento curado: o professor busca o autor ou tema e encontra questões que falam das obras e do contexto. */
export const ENTITIES: Entity[] = [
  { id: "machado", label: "Machado de Assis", names: ["machado de assis", "machado"], related: ["dom casmurro", "memorias postumas", "bras cubas", "quincas borba", "capitu", "bentinho", "escobar", "o alienista", "simao bacamarte", "missa do galo", "realismo", "humanitismo", "ao vencedor as batatas", "itaguai"] },
  { id: "clarice", label: "Clarice Lispector", names: ["clarice lispector", "clarice"], related: ["a hora da estrela", "macabea", "perto do coracao selvagem", "paixao segundo g h", "modernismo", "geracao de 45", "fluxo de consciencia"] },
  { id: "rosa", label: "Guimarães Rosa", names: ["guimaraes rosa", "joao guimaraes rosa"], related: ["grande sertao veredas", "riobaldo", "diadorim", "sagarana", "sertao", "regionalismo", "terceira geracao modernista"] },
  { id: "drummond", label: "Carlos Drummond de Andrade", names: ["carlos drummond de andrade", "drummond"], related: ["no meio do caminho", "sentimento do mundo", "a rosa do povo", "modernismo", "poesia", "pedra"] },
  { id: "alencar", label: "José de Alencar", names: ["jose de alencar", "alencar"], related: ["iracema", "o guarani", "senhora", "romantismo", "indianismo", "lucíola"] },
  { id: "graciliano", label: "Graciliano Ramos", names: ["graciliano ramos", "graciliano"], related: ["vidas secas", "fabiano", "sinha vitoria", "baleia", "sao bernardo", "regionalismo", "romance de 30"] },
  { id: "camoes", label: "Luís de Camões", names: ["luis de camoes", "camoes"], related: ["os lusiadas", "classicismo", "epopeia", "vasco da gama", "soneto"] },
  { id: "pessoa", label: "Fernando Pessoa", names: ["fernando pessoa"], related: ["alberto caeiro", "alvaro de campos", "ricardo reis", "heteronimo", "mensagem", "modernismo portugues"] },
  { id: "lima", label: "Lima Barreto", names: ["lima barreto"], related: ["triste fim de policarpo quaresma", "policarpo quaresma", "pre modernismo", "clara dos anjos"] },
  { id: "realismo", label: "Realismo", names: ["realismo", "naturalismo"], related: ["machado de assis", "eca de queiros", "aluisio azevedo", "o cortico", "analise psicologica", "critica social"] },
  { id: "modernismo", label: "Modernismo", names: ["modernismo", "semana de 22"], related: ["mario de andrade", "oswald de andrade", "manuel bandeira", "drummond", "macunaima", "antropofagia", "verso livre"] },
  { id: "revfr", label: "Revolução Francesa", names: ["revolucao francesa"], related: ["iluminismo", "1789", "bastilha", "robespierre", "napoleao", "liberdade igualdade fraternidade", "jacobinos"] },
  { id: "iluminismo", label: "Iluminismo", names: ["iluminismo"], related: ["voltaire", "rousseau", "montesquieu", "enciclopedia", "contrato social", "razao"] },
  { id: "fotossintese", label: "Fotossíntese", names: ["fotossintese"], related: ["clorofila", "cloroplasto", "glicose", "luz solar", "respiracao celular"] },
];

export type EntityN = Entity & { namesN: string[]; relatedN: string[] };
export type Parsed = { raw: string; entities: EntityN[]; tokens: string[]; phrase: string };
export const parseQuery = (q: string) => rs<Parsed>("parseQuery", q);

export type Doc = { title: string; statement: string | null; alternatives?: { text: string }[]; institution: string; exam: string; year: number; extra?: string };
export type Match = { score: number; reasons: { kind: "cita" | "relacionada" | "palavra"; text: string }[]; terms: string[] };

/** Singular/plural simples do português: "funções"→"funcoes"↔"funcao", "triângulos"↔"triangulo", "raízes"↔"raiz". */
export const variantes = (t: string) => rs<string[]>("variantes", t);
export const scoreDoc = (d: Doc, p: Parsed) => rs<Match>("scoreDoc", d, p);
/** Divide o texto em trechos, marcando os que contêm algum termo (comparando sem acento). */
export const highlight = (text: string, terms: string[]) => rs<{ t: string; hit: boolean }[]>("highlight", text, terms);
/** Texto de busca de uma questão (título, enunciado, alternativas, banca, prova, ano), já normalizado. */
export const searchNormOf = (q: { title: string; statement?: string | null; alternatives?: { text: string }[] | null; institution: string; exam: string; year: number; extra?: string }) => rs<string>("searchNormOf", q);
