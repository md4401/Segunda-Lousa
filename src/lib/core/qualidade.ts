import { rs } from "../rust";
/** Checagem de qualidade das questões do banco (extraídas de PDFs). Questões com problema voltam para "curadoria" e não entram em provas. */
export type QuestaoQ = { statement: string | null; alternatives: { key: string; text: string }[]; answer: string | null; origin?: string | null };

export type Problema = "cabecalho-de-pagina" | "glifo-quebrado" | "enunciado-curto" | "enunciado-longo" | "alternativas-duplicadas" | "alternativa-vazia" | "alternativa-gigante" | "gabarito-invalido" | "poucas-alternativas";

// Regras no núcleo Rust (rust/core/src/qualidade.rs).
export const problemasDaQuestao = (q: QuestaoQ) => rs<Problema[]>("problemasDaQuestao", q);

/** Impressão digital do enunciado + alternativas, para achar duplicatas (mesma questão em provas/ano diferentes ou extraída duas vezes). */
export const impressaoDigital = (q: Pick<QuestaoQ, "statement" | "alternatives">) => rs<string>("impressaoDigital", q);
