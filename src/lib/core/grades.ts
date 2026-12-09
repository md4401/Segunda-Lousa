import { rs } from "../rust";
// Regras de média/arredondamento/situação no núcleo Rust (rust/core/src/grades.ts → grades.rs).
export type GradeState = "value" | "zero" | "absent" | "not_delivered" | "pending";

export type GradeCell = { itemId: string; state: GradeState; value: number | null };
export type GradeItemMeta = { id: string; title: string; weight: number; maxPoints: number; period: string; recovery: boolean };

export type Rules = {
  scaleMax: number;
  passMark: number;
  rounding: "none" | "half" | "tenth" | "up_half";
  absenceCounts: "zero" | "exclude";
  notDeliveredCounts: "zero" | "exclude";
  recovery: "none" | "replace_if_higher" | "average" | "independent";
};

export const DEFAULT_RULES: Rules = rs<Rules>("defaultRules");

export const applyRounding = (v: number, r: Rules["rounding"]) => rs<number>("applyRounding", v, r);

/** Normaliza o valor para a escala da escola (0..scaleMax). */
export function normalized(cell: GradeCell, item: GradeItemMeta, rules: Rules) {
  if (cell.state === "value" && cell.value != null) return (cell.value / item.maxPoints) * rules.scaleMax;
  return null;
}

export type Computed = {
  partial: boolean;
  raw: number | null;
  average: number | null;
  considered: { itemId: string; title: string; value: number; weight: number }[];
  ignored: { itemId: string; title: string; why: string }[];
  formula: string;
  before?: number | null;
  recoveryApplied?: boolean;
  totalWeight: number;
};

/** Média ponderada do período com origem dos valores (PRD cap. 19). */
export const computeAverage = (cells: GradeCell[], items: GradeItemMeta[], rules: Rules, opts: { expectedItems?: number } = {}): Computed =>
  rs<Computed>("computeAverage", cells, items, rules, opts.expectedItems ?? null);

export const validateWeights = (items: { weight: number }[]) => rs<{ ok: boolean; message: string }>("validateWeights", items.map((i) => i.weight));

/** Converte texto de nota pt-BR ("7,5") ou estados ("F", "A", "N") em célula. */
export const parseGradeInput = (raw: string, maxPoints: number) =>
  rs<{ state: GradeState; value: number | null } | { error: string }>("parseGradeInput", raw, maxPoints);

/** Situação do aluno no período: aprovado (média ≥ mínima), recuperação (até 2 pontos abaixo) ou reprovado. */
export const situation = (average: number | null, passMark: number) =>
  rs<"sem_notas" | "aprovado" | "recuperacao" | "reprovado">("situation", average, passMark);
