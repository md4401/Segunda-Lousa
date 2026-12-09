import { rs } from "../rust";
/** Agenda e horários: recorrência, semana e conflitos. Funções puras; datas no fuso de São Paulo (UTC−3, sem horário de verão). */
export type Recurrence = { freq: "daily" | "weekly" | "monthly"; interval?: number; until: string } | null;
export type EventLike = { id: string; title: string; category: string; scope: string; classId?: string | null; startsAt: Date; endsAt?: Date | null; allDay: boolean; recurrence?: Recurrence; reminderMin?: number | null };
export type Occurrence = Omit<EventLike, "recurrence"> & { start: Date; end: Date | null; key: string };

export const SP_OFFSET_H = 3;
export const spISO = (d: Date) => new Date(d.getTime() - SP_OFFSET_H * 3600e3).toISOString().slice(0, 10);
export const fromSP = (iso: string, hhmm = "00:00") => new Date(`${iso}T${hhmm}:00-03:00`);

export function addDaysISO(iso: string, n: number) { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }
/** Segunda-feira da semana de `iso`. */
export function weekStart(iso: string) { const d = new Date(iso + "T12:00:00Z"); const dow = (d.getUTCDay() + 6) % 7; return addDaysISO(iso, -dow); }
/** 1 = segunda … 7 = domingo */
export function isoWeekday(iso: string) { const d = new Date(iso + "T12:00:00Z").getUTCDay(); return d === 0 ? 7 : d; }

/** Ocorrências entre `from` e `to` (inclusive). No máximo 400 por evento. Expansão no núcleo Rust (calendar.rs); datas trafegam como ms UTC. */
export function expand(events: EventLike[], from: Date, to: Date): Occurrence[] {
  const input = events.map((e) => ({ id: e.id, startsAt: +e.startsAt, endsAt: e.endsAt ? +e.endsAt : null, recurrence: e.recurrence ?? null }));
  return rs<{ idx: number; start: number; end: number | null; key: string }[]>("expand", input, +from, +to).map((o) => ({
    ...events[o.idx], start: new Date(o.start), end: o.end == null ? null : new Date(o.end), key: o.key,
  }));
}

/* ---------- Horários ---------- */
export type Slot = { id?: string; classId: string; teacherId: string | null; room: string | null; weekday: number; startTime: string; endTime: string; subject?: string };
export const validTime = (t: string) => rs<boolean>("validTime", t);
export const overlaps = (a: { startTime: string; endTime: string }, b: { startTime: string; endTime: string }) => rs<boolean>("overlaps", { startTime: a.startTime, endTime: a.endTime }, { startTime: b.startTime, endTime: b.endTime });

export type Conflict = { kind: "turma" | "professor" | "sala"; with: Slot };
/** Conflitos de um horário novo/alterado com os existentes (turma, professor ou sala no mesmo dia e horário). */
export const slotConflicts = (s: Slot, existing: Slot[]): Conflict[] =>
  rs<{ kind: Conflict["kind"]; withIdx: number }[]>("slotConflicts", s, existing).map((c) => ({ kind: c.kind, with: existing[c.withIdx] }));
export const WEEKDAY = ["", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
