import { rs } from "../rust";
// Indicadores do painel no núcleo Rust (rust/core/src/indicadores.rs). Datas trafegam como ms UTC.
/** Atividade pendente = atividade de notas (grade_items) em que ainda falta lançar a nota de algum aluno ativo da turma. */
export const atividadesPendentes = (itens: { id: string; classId: string }[], ativosPorTurma: Map<string, number>, lancadasPorItem: Map<string, number>) =>
  rs<number>("atividadesPendentes", itens, Object.fromEntries(ativosPorTurma), Object.fromEntries(lancadasPorItem));

/** Contagem por semana (segunda a domingo) nas últimas `n` semanas, da mais antiga para a mais recente. */
export const semanasRecentes = (datas: Date[], hoje: Date, n = 8) => rs<number[]>("semanasRecentes", datas.map(Number), +hoje, n);

/** Total acumulado ao fim de cada um dos últimos `n` meses (inclui o que veio antes da janela). */
export const acumuladoMensal = (datas: Date[], hoje: Date, n = 6) => rs<number[]>("acumuladoMensal", datas.map(Number), +hoje, n);

export const mediaDe = (v: number[]) => rs<number | null>("mean", v);

/** Texto do cartão de desempenho conforme a média geral (0–10) e a nota de aprovação da escola. */
export const mensagemDesempenho = (media: number | null, passMark = 6) =>
  rs<{ titulo: string; apoio: string; tom: "ok" | "atencao" | "risco" | "vazio" }>("mensagemDesempenho", media, passMark);
