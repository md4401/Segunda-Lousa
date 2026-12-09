import type { Scope } from "@/db/schema";
import { rs } from "../rust";
// Integridade, escopo e ranking no núcleo Rust (rust/core/src/selection.rs).

export type QStatus = "curation" | "reference_only" | "released" | "in_review" | "blocked";

export type Candidate = {
  id: string;
  status: QStatus;
  voided: boolean;
  answer: string | null;
  statement: string | null;
  assessed: string[];
  prerequisites: string[];
  methods: string[]; // métodos alternativos válidos (slugs) que dispensam um requisito
  difficulty: number;
  estSeconds: number;
  institution: string;
  year: number;
  stimulusId?: string | null;
};

export type Verdict =
  | { ok: true; matched: string[] }
  | { ok: false; code: "integrity" | "excluded" | "out_of_scope" | "needs_confirmation"; reason: string; topics?: string[] };

export const checkIntegrity = (q: Candidate) => rs<Verdict | null>("checkIntegrity", q);

/** Regras 1–3 do PRD: integridade, conhecimento e exclusões. */
export const evaluate = (q: Candidate, scope: Scope) => rs<Verdict>("evaluate", q, scope);

export type RankOptions = {
  wanted: number;
  durationMin: number;
  filters?: { institutions?: string[]; yearFrom?: number; yearTo?: number; difficulty?: number[] };
  excludeIds?: string[]; // já usadas na turma ou nesta prova
  preferredInstitutions?: string[];
};

export type Pick = { id: string; reason: string; matched: string[] };

export type SelectionResult = {
  picks: Pick[];
  found: number;
  wanted: number;
  uncovered: string[];
  estimatedMinutes: number;
  rejected: { id: string; code: string; reason: string }[];
  shortfall: boolean;
};

/** Regra 4: ordena por lacunas de cobertura, fonte preferida, tempo e novidade; agrupa estímulos comuns. */
export const selectQuestions = (pool: Candidate[], scope: Scope, opt: RankOptions) => rs<SelectionResult>("selectQuestions", pool, scope, opt);

/** Conflito de escopo: itens fixados cujo conhecimento passou a ser excluído. */
export const scopeConflicts = (items: { id: string; q: Candidate; pinned: boolean }[], scope: Scope) =>
  rs<{ id: string; reason: string; topics: string[] }[]>("scopeConflicts", items.map((i) => ({ id: i.id, q: i.q })), scope);
