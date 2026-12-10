import { rs } from "../rust";
import { isChaveSomatorio, normalizeSomatorio } from "../somatorio";
// Gabarito e pontuação no núcleo Rust (rust/core/src/answerkey.rs).
export type Rubric = { name: string; points: number }[];
export type ParsedKey = { key: string[]; points: number[]; rubrics: Record<number, Rubric> } | { error: string };

/** Gabarito externo: "A,C,B,D(Conclusão=1;Justificativa=2),E". Discursivas usam critérios observáveis com pontos explícitos. */
export const parseAnswerKey = (input: string, total: number) => rs<ParsedKey>("parseAnswerKey", input, total);

export type ScoreInput = { key: string; points: number; value: string | null; status: string };

/** Pontuação de uma resposta objetiva; discursivas usam o valor numérico lançado pelo professor. */
export const scoreResponse = (i: ScoreInput) => rs<{ points: number | null; status: "answered" | "blank" | "pending" }>("scoreResponse", i);

export const normalizeResponse = (raw: string, key: string): { value: string; error?: string } =>
  isChaveSomatorio(key) ? normalizeSomatorio(raw) : rs<{ value: string; error?: string }>("normalizeResponse", raw, key);
