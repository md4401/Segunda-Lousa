import { rs } from "../rust";
// Frequência no núcleo Rust (rust/core/src/attendance.rs).
export type AttStatus = "present" | "absent" | "justified";
export const ATT_LABEL: Record<AttStatus, string> = { present: "Presente", absent: "Falta", justified: "Falta justificada" };
export const DEFAULT_MIN_PCT = 75; // mínimo de frequência da LDB

/** Só conta aulas com chamada registrada: ausência de lançamento nunca vira falta. Falta justificada não é presença. */
export const summarize = (records: { status: string }[]) =>
  rs<{ total: number; present: number; absent: number; justified: number; pct: number | null }>("summarize", records.map((r) => r.status));
export const isLow = (pct: number | null, min = DEFAULT_MIN_PCT) => rs<boolean>("isLow", pct, min);
export const validStatus = (s: string): s is AttStatus => rs<boolean>("validStatus", s);
