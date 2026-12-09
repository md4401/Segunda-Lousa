import { rs } from "../rust";
/** Indicadores de atenção (núcleo Rust: rust/core/src/analytics.rs). Apoio à decisão do professor: nunca diagnóstico nem aprovação automática. */
export type Thresholds = { minAttendance: number; minAverage: number; maxLateTasks: number };
export const DEFAULT_THRESHOLDS: Thresholds = { minAttendance: 75, minAverage: 6, maxLateTasks: 2 };
export const thresholdsFrom = (r: { minAttendance?: number; minAverage?: number; maxLateTasks?: number } | undefined, passMark?: number): Thresholds =>
  rs<Thresholds>("thresholdsFrom", r ?? null, passMark ?? null);

export type Signals = { average: number | null; averagePartial: boolean; attendancePct: number | null; lateTasks: number };
export type Risk = { level: "ok" | "atencao" | "alerta" | "sem_dados"; reasons: string[] };

/** Cada alerta cita o critério e o valor. Sem dado, não se infere nada ("sem dados suficientes"). */
export const riskOf = (s: Signals, t: Thresholds) => rs<Risk>("riskOf", s, t);

/** Distribuição de notas em faixas iguais da escala. */
export const distribution = (values: number[], scaleMax: number, buckets = 5) => rs<{ from: number; to: number; n: number }[]>("distribution", values, scaleMax, buckets);
export const mean = (v: number[]) => rs<number | null>("mean", v);
