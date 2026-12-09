/**
 * Cria 3 professores de demonstração, cada um com turmas, alunos, notas, chamadas, registros, tarefas, agenda,
 * plano de aula e uma prova montada com questões reais do banco. É idempotente: pula quem já existe.
 * Uso: DATABASE_URL=... pnpm tsx scripts/seed-demo-professores.ts
 * Senhas: DEMO_SENHA_MARINA / DEMO_SENHA_RAFAEL / DEMO_SENHA_CAMILA (se ausentes, são geradas e impressas).
 */
import { config } from "dotenv";
config({ path: ".env.local" });
config();
import { randomBytes } from "node:crypto";
import { neon, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { and, eq, isNull, sql } from "drizzle-orm";
import * as S from "../src/db/schema";
import { hashPassword } from "../src/lib/crypto";
import { TERMS_VERSION } from "../src/lib/env";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL ausente");
if (process.env.NEON_FETCH_ENDPOINT) neonConfig.fetchEndpoint = process.env.NEON_FETCH_ENDPOINT;
const db = drizzle(neon(url), { schema: S });

/* gerador determinístico para notas e presenças parecerem reais, mas serem repetíveis */
let seed = 20261209;
const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)];

const NOMES = ["Ana", "Bruno", "Carlos", "Daniela", "Eduardo", "Fernanda", "Gabriel", "Helena", "Igor", "Julia", "Kaique", "Larissa", "Mateus", "Natália", "Otávio", "Paula", "Rafael", "Sofia", "Thiago", "Valentina", "Yasmin", "Lucas", "Beatriz", "Pedro", "Isabela", "João", "Laura", "Miguel", "Maria Clara", "Davi", "Heloísa", "Enzo", "Manuela", "Arthur", "Alice"];
const SOBRENOMES = ["Silva", "Santos", "Oliveira", "Souza", "Lima", "Pereira", "Costa", "Ribeiro", "Alves", "Carvalho", "Gomes", "Martins", "Rocha", "Nunes", "Barbosa", "Mendes", "Araújo", "Cardoso", "Teixeira", "Moreira", "Dias", "Freitas"];
function nomes(n: number) {
  const out = new Set<string>();
  while (out.size < n) out.add(`${pick(NOMES)} ${pick(SOBRENOMES)}`);
  return [...out].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

type Turma = { name: string; grade: string; alunos: number; topics: string[]; prova: string };
type Prof = {
  email: string; name: string; senhaEnv: string; escola: string; city: string; uf: string; subject: string; subjectLabel: string; turmas: Turma[];
};
const PROFS: Prof[] = [
  { email: "marina.demo@example.com", name: "Marina Souza", senhaEnv: "DEMO_SENHA_MARINA", escola: "Escola Estadual Prof. Antônio Carlos", city: "Campinas", uf: "SP", subject: "matematica", subjectLabel: "Matemática", turmas: [
    { name: "9º A", grade: "9", alunos: 28, topics: ["Equações do 2º grau", "Funções", "Porcentagem"], prova: "Avaliação bimestral · Equações do 2º grau" },
    { name: "9º B", grade: "9", alunos: 26, topics: ["Equações do 2º grau", "Teorema de Pitágoras"], prova: "Avaliação bimestral · Pitágoras" },
    { name: "8º C", grade: "8", alunos: 30, topics: ["Razão e proporção", "Regra de três"], prova: "Avaliação bimestral · Proporção" },
  ] },
  { email: "rafael.demo@example.com", name: "Rafael Oliveira", senhaEnv: "DEMO_SENHA_RAFAEL", escola: "Colégio Municipal Santos Dumont", city: "Belo Horizonte", uf: "MG", subject: "historia", subjectLabel: "História", turmas: [
    { name: "1º EM A", grade: "em1", alunos: 32, topics: ["Brasil Colônia", "Escravidão no Brasil"], prova: "Avaliação · Brasil Colônia" },
    { name: "2º EM B", grade: "em2", alunos: 29, topics: ["Brasil Império", "Revoluções e Iluminismo"], prova: "Avaliação · Brasil Império" },
  ] },
  { email: "camila.demo@example.com", name: "Camila Ferreira", senhaEnv: "DEMO_SENHA_CAMILA", escola: "Escola Municipal Cecília Meireles", city: "Recife", uf: "PE", subject: "lingua-portuguesa", subjectLabel: "Língua Portuguesa", turmas: [
    { name: "6º A", grade: "6", alunos: 27, topics: ["Gêneros textuais", "Leitura e interpretação"], prova: "Avaliação · Gêneros textuais" },
    { name: "7º B", grade: "7", alunos: 25, topics: ["Figuras de linguagem", "Classes gramaticais"], prova: "Avaliação · Figuras de linguagem" },
  ] },
];

const now = new Date();
const dayIso = (offset: number) => new Date(now.getTime() + offset * 864e5).toISOString().slice(0, 10);
const weekdays = (back: number, n: number) => { const out: string[] = []; for (let d = back; out.length < n; d--) { const dt = new Date(now.getTime() + d * 864e5); if (dt.getUTCDay() % 6 !== 0) out.push(dt.toISOString().slice(0, 10)); } return out; };
const nota = (perfil: number) => Math.max(0, Math.min(10, Math.round((perfil + (rnd() - 0.5) * 3) * 2) / 2));

const credenciais: string[] = [];

for (const prof of PROFS) {
  const [existe] = await db.select({ id: S.users.id }).from(S.users).where(eq(S.users.email, prof.email)).limit(1);
  if (existe) { console.log(`Já existe: ${prof.email} (senha original mantida)`); continue; }
  const senha = process.env[prof.senhaEnv] ?? `Aula-${randomBytes(4).toString("hex")}`;

  const [u] = await db.insert(S.users).values({
    email: prof.email, name: prof.name, passwordHash: await hashPassword(senha),
    emailVerifiedAt: now, termsVersion: TERMS_VERSION, termsAcceptedAt: now, onboardingDoneAt: now,
    prefs: { tours: ["inicio", "provas", "notas", "chamada"], materiais: [prof.subjectLabel] },
  }).returning();
  const [org] = await db.insert(S.orgs).values({ name: prof.escola, kind: "school", ownerId: u.id, city: prof.city, uf: prof.uf, schoolManual: true }).returning();
  await db.insert(S.memberships).values({ orgId: org.id, userId: u.id, role: "teacher" });
  await db.insert(S.subscriptions).values({ orgId: org.id, plan: "teacher", periodStart: new Date(now.getTime() - 40 * 864e5), periodEnd: new Date(now.getTime() + 325 * 864e5) });

  // questões reais liberadas da disciplina, para as provas
  const pool = await db.select({ id: S.questions.id, title: S.questions.title }).from(S.questions)
    .where(and(eq(S.questions.subject, prof.subject), eq(S.questions.status, "released"), eq(S.questions.voided, false), isNull(S.questions.ownerOrgId)))
    .orderBy(sql`random()`).limit(40);

  let provaFeita = false;
  for (const t of prof.turmas) {
    const [cls] = await db.insert(S.classes).values({ orgId: org.id, name: t.name, grade: t.grade, subject: prof.subject, year: now.getFullYear(), createdBy: u.id }).returning();
    await db.insert(S.classTeachers).values({ classId: cls.id, userId: u.id });
    const lista = nomes(t.alunos);
    const alunos = await db.insert(S.students).values(lista.map((n, i) => ({ orgId: org.id, name: n, registration: `${now.getFullYear()}${t.name.replace(/\W/g, "")}${String(i + 1).padStart(2, "0")}` }))).returning();
    await db.insert(S.enrollments).values(alunos.map((a) => ({ classId: cls.id, studentId: a.id })));
    const perfil = alunos.map(() => 3.5 + rnd() * 5); // desempenho de base de cada aluno

    // notas dos três primeiros bimestres; o 4º ainda sem lançamento
    const itens = await db.insert(S.gradeItems).values([
      { classId: cls.id, title: "Prova 1", category: "prova", period: "1º bimestre", weight: "2", maxPoints: "10" },
      { classId: cls.id, title: "Trabalho 1", category: "trabalho", period: "1º bimestre", weight: "1", maxPoints: "10" },
      { classId: cls.id, title: "Prova 2", category: "prova", period: "2º bimestre", weight: "2", maxPoints: "10" },
      { classId: cls.id, title: "Trabalho 2", category: "trabalho", period: "2º bimestre", weight: "1", maxPoints: "10" },
      { classId: cls.id, title: "Prova 3", category: "prova", period: "3º bimestre", weight: "2", maxPoints: "10" },
      { classId: cls.id, title: "Participação", category: "participacao", period: "3º bimestre", weight: "1", maxPoints: "10" },
      { classId: cls.id, title: "Prova 4", category: "prova", period: "4º bimestre", weight: "2", maxPoints: "10" },
    ]).returning();
    const rows = alunos.flatMap((a, i) => itens.slice(0, 6).map((it) => {
      if (rnd() < 0.03) return { gradeItemId: it.id, studentId: a.id, value: null, state: "absent" as const, source: "manual" as const, updatedBy: u.id };
      return { gradeItemId: it.id, studentId: a.id, value: String(nota(perfil[i])), state: "value" as const, source: "manual" as const, updatedBy: u.id };
    }));
    for (let k = 0; k < rows.length; k += 400) await db.insert(S.grades).values(rows.slice(k, k + 400));

    // chamadas: 10 dias úteis recentes
    for (const date of weekdays(-1, 10)) {
      const [sess] = await db.insert(S.attendanceSessions).values({ orgId: org.id, classId: cls.id, subject: prof.subject, date, takenBy: u.id }).returning();
      await db.insert(S.attendanceRecords).values(alunos.map((a, i) => ({ sessionId: sess.id, studentId: a.id, status: rnd() < (i % 9 === 0 ? 0.25 : 0.05) ? (rnd() < 0.4 ? "justified" : "absent") : "present", updatedBy: u.id })));
    }

    // registros da professora
    const obs = [
      ["Participou muito bem da correção no quadro.", ["participou"], 0], ["Dificuldade com a leitura do enunciado; combinei reforço.", ["dificuldade"], 1],
      ["Chegou atrasado duas vezes nesta semana.", ["atraso"], 2], ["Ajudou os colegas no trabalho em dupla.", ["colaboração"], 3],
    ] as const;
    await db.insert(S.observations).values(obs.map(([text, tags, k]) => ({ classId: cls.id, studentId: alunos[(k * 7 + 3) % alunos.length].id, authorId: u.id, text, tags: [...tags], visibility: "private", observedOn: dayIso(-3 - k * 4) })));

    // diário de aula
    await db.insert(S.lessonLogs).values(t.topics.slice(0, 3).map((tp, k) => ({ classId: cls.id, authorId: u.id, taughtOn: dayIso(-2 - k * 3), content: `Aula sobre ${tp.toLowerCase()}, com exemplos no quadro e exercícios em dupla.`, topics: [tp], planned: true })));

    // tarefas: uma aberta e uma encerrada
    await db.insert(S.tasks).values([
      { orgId: org.id, classId: cls.id, ownerId: u.id, kind: "assignment", title: `Lista de exercícios · ${t.topics[0]}`, description: "Resolva os exercícios e entregue até a data combinada.", dueAt: new Date(now.getTime() + 6 * 864e5), points: "10", status: "published", publishedAt: new Date(now.getTime() - 864e5) },
      { orgId: org.id, classId: cls.id, ownerId: u.id, kind: "assignment", title: `Pesquisa · ${t.topics[t.topics.length - 1]}`, description: "Pesquisa curta com fontes.", dueAt: new Date(now.getTime() - 5 * 864e5), points: "10", status: "closed", publishedAt: new Date(now.getTime() - 15 * 864e5) },
    ]);

    // agenda da turma
    await db.insert(S.calendarEvents).values([
      { orgId: org.id, scope: "class", classId: cls.id, ownerId: u.id, title: `Prova 4 · ${t.name}`, category: "prova", startsAt: new Date(now.getTime() + 8 * 864e5), allDay: true, reminderMin: 1440, createdBy: u.id },
      { orgId: org.id, scope: "class", classId: cls.id, ownerId: u.id, title: `Entrega da lista · ${t.name}`, category: "trabalho", startsAt: new Date(now.getTime() + 6 * 864e5), allDay: true, createdBy: u.id },
    ]);

    // plano de aula
    await db.insert(S.lessonPlans).values({ orgId: org.id, classId: cls.id, authorId: u.id, theme: t.topics[0], plannedFor: dayIso(2), durationMin: 50, content: {
      identificacao: { escola: prof.escola, turma: t.name, disciplina: prof.subjectLabel, professor: prof.name, data: dayIso(2), duracaoMin: 50 },
      tema: t.topics[0], objetivos: [`Compreender ${t.topics[0].toLowerCase()}`, "Resolver situações-problema do cotidiano"], habilidades: [], recursos: ["Quadro", "Lista de exercícios impressa"],
      momentos: [{ titulo: "Abertura", minutos: 10, descricao: "Retomada da aula anterior e pergunta disparadora." }, { titulo: "Desenvolvimento", minutos: 25, descricao: "Explicação com exemplos e resolução guiada." }, { titulo: "Prática", minutos: 15, descricao: "Exercícios em duplas, com correção coletiva." }],
      avaliacao: "Observação da participação e correção dos exercícios.", adaptacoes: "Apoio individual para quem precisar de mais tempo.", referencias: [], origem: "modelo",
    } });

    // uma prova (rascunho) por professor, com questões reais
    if (!provaFeita && pool.length >= 8) {
      provaFeita = true;
      const [prova] = await db.insert(S.assessments).values({ orgId: org.id, classId: cls.id, ownerId: u.id, title: t.prova, status: "draft", scope: { willFall: t.topics, prerequisite: [], notTaught: [], confirm: [] }, totalPoints: "10", durationMin: 50, wantedCount: 8 }).returning();
      await db.insert(S.assessmentItems).values(pool.slice(0, 8).map((q, i) => ({ assessmentId: prova.id, questionId: q.id, position: i + 1, points: "1.25" })));
    }
  }
  credenciais.push(`${prof.name.padEnd(18)} ${prof.email.padEnd(28)} ${senha}`);
  console.log(`Criado: ${prof.name} · ${prof.turmas.length} turmas`);
}

if (credenciais.length) console.log("\nNome               E-mail                       Senha\n" + credenciais.join("\n"));
