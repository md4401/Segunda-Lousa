/**
 * Audita o banco de questões: acha problemas de extração nas liberadas (cabeçalho de página misturado, glifos quebrados,
 * enunciados gigantes/curtos, alternativas repetidas, gabarito inválido) e duplicatas.
 * Uso: pnpm db:auditar            → só relatório
 *      pnpm db:auditar --aplicar  → devolve as com problema (e as duplicatas) para "curation"
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();
import { neon, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { and, eq, inArray } from "drizzle-orm";
import { questions, questionImages } from "../src/db/schema";
import { isNull } from "drizzle-orm";
import { suspeitasDaQuestao, GRAVES, chaveDuplicata } from "../src/lib/core/suspeitas";
import { problemasDaQuestao, impressaoDigital } from "../src/lib/core/qualidade";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL ausente");
if (process.env.NEON_FETCH_ENDPOINT) neonConfig.fetchEndpoint = process.env.NEON_FETCH_ENDPOINT;
else if (process.env.NEON_FETCH_VIA_HOST === "1") neonConfig.fetchEndpoint = `https://${new URL(url).host}/sql`;
const db = drizzle(neon(url));
const aplicar = process.argv.includes("--aplicar");

const rows = await db.select({ id: questions.id, statement: questions.statement, alternatives: questions.alternatives, answer: questions.answer, origin: questions.origin, subject: questions.subject, stimulusId: questions.stimulusId, institution: questions.institution, year: questions.year, number: questions.number })
  .from(questions).where(and(eq(questions.status, "released"), eq(questions.voided, false)));
const ruins = new Map<string, string[]>(); const porMotivo: Record<string, number> = {};
const comFigura = new Set((await db.selectDistinct({ q: questionImages.questionId }).from(questionImages).where(isNull(questionImages.assessmentItemId))).map((x) => x.q));
for (const r of rows) {
  // problemas do núcleo + suspeitas graves (cabeçalho de caderno/área, texto corrompido, disciplina trocada, apoio ausente…)
  const extra = r.origin && r.origin !== "banco" ? [] : suspeitasDaQuestao({ statement: r.statement, alternatives: r.alternatives, subject: r.subject }, { temFigura: comFigura.has(r.id) || !!r.stimulusId }).filter((x) => GRAVES.includes(x)).map((x) => `suspeita:${x}`);
  const p = [...problemasDaQuestao(r), ...extra];
  if (p.length) { ruins.set(r.id, p); for (const m of p) porMotivo[m] = (porMotivo[m] ?? 0) + 1; }
}
const vistos = new Map<string, string>(); const dups: string[] = [];
for (const r of rows.filter((x) => !ruins.has(x.id) && (!x.origin || x.origin === "banco")).sort((a, b) => b.year - a.year)) {
  const k = impressaoDigital(r); const k2 = `c:${chaveDuplicata(r)}`;
  if (vistos.has(k) || vistos.has(k2)) dups.push(r.id); else { vistos.set(k, r.id); vistos.set(k2, r.id); }
}
console.log(`Liberadas: ${rows.length}`);
console.log(`Com problema: ${ruins.size}`, porMotivo);
console.log(`Duplicatas: ${dups.length}`);
if (aplicar) {
  const ids = [...ruins.keys(), ...dups];
  for (let i = 0; i < ids.length; i += 200) await db.update(questions).set({ status: "curation", reviewedBy: "auditoria-automatica", reviewedAt: new Date() }).where(inArray(questions.id, ids.slice(i, i + 200)));
  console.log(`Devolvidas para curadoria: ${ids.length}`);
} else console.log("Rode com --aplicar para devolvê-las para curadoria.");
process.exit(0);
