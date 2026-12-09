import { rs } from "../rust";
/** Radar de alunos em risco: queda brusca de nota, faltas seguidas e frequência baixa. Apoio à decisão do professor, nunca diagnóstico. */
export type RadarThresholds = { minAttendance: number; dropPoints: number; consecutiveAbsences: number; passMark: number };
export const DEFAULT_RADAR: RadarThresholds = { minAttendance: 75, dropPoints: 2, consecutiveAbsences: 3, passMark: 6 };
export const radarThresholdsFrom = (r?: { minAttendance?: number; minAverage?: number }, passMark?: number): RadarThresholds => ({
  ...DEFAULT_RADAR, minAttendance: r?.minAttendance ?? DEFAULT_RADAR.minAttendance, passMark: r?.minAverage ?? passMark ?? DEFAULT_RADAR.passMark,
});

/** Notas já normalizadas para 0–10, em ordem cronológica. Compara a última com a média das até 3 anteriores. (Núcleo Rust: radar.rs) */
export const gradeDrop = (scores: number[], t: RadarThresholds) => rs<{ last: number; prevAvg: number; drop: number } | null>("gradeDrop", scores, t);

/** Faltas seguidas contando do registro mais recente para trás. Falta justificada não conta nem interrompe; presença interrompe. */
export const consecutiveAbsences = (statuses: string[]) => rs<number>("consecutiveAbsences", statuses);

export type RadarInput = { scores: number[]; attendance: string[] }; // attendance: cronológico (present|absent|justified)
export type RadarResult = { level: "ok" | "atencao" | "alerta"; reasons: string[]; flags: { drop: boolean; streak: boolean; lowAttendance: boolean } };

export const radarOf = (i: RadarInput, t: RadarThresholds) => rs<RadarResult>("radarOf", i, t);
