import { rs } from "../rust";
// Análise de desempenho e grupos de apoio no núcleo Rust (rust/core/src/analysis.rs).
export type AItem = { position: number; key: string; points: number; topics: string[] };
export type AResp = { studentId: string; position: number; value: string | null; status: string };

export type Analysis = {
  valid: number; absent: number; pending: number; smallSample: boolean;
  items: (AItem & { correct: number; wrong: number; blank: number; n: number; rate: number; dist: Record<string, number> })[];
  topics: { slug: string; items: number; n: number; rate: number }[];
  attention: { slug: string; items: number; n: number; rate: number }[];
};
export const analyze = (items: AItem[], resp: AResp[], absent: number, totalStudents: number) => rs<Analysis>("analyze", items, resp, absent, totalStudents);

/**
 * Grupos de apoio sugeridos (temporários e revisáveis): para cada conteúdo com baixo acerto, os alunos que erraram
 * a maioria dos itens daquele conteúdo. Só considera alunos com leitura completa.
 */
export const supportGroups = (items: AItem[], resp: AResp[], names: Map<string, string>, opts: { threshold?: number } = {}) =>
  rs<{ topic: string; students: string[]; rate: number; n: number }[]>("supportGroups", items, resp, Object.fromEntries(names), opts.threshold ?? null);
