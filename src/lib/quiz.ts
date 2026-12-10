import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { randomBytes } from "node:crypto";
import { db } from "@/db";
import { liveGames, livePlayers, liveAnswers } from "@/db/schema";
import { gerarCodigo, normalizarApelido, normalizarCodigo, pontosDaResposta, ranking } from "@/lib/core/quiz";
import { temSobrenome, encerradas, escolherTime, modoValido, placarTimes, sobrevivente, timePorId } from "@/lib/core/quiz-modos";

export async function novoCodigoLivre(): Promise<string> {
  for (let i = 0; i < 10; i++) {
    const c = gerarCodigo();
    const [x] = await db.select({ id: liveGames.id }).from(liveGames).where(eq(liveGames.code, c)).limit(1);
    if (!x) return c;
  }
  throw new Error("Não foi possível gerar um código.");
}

export async function entrar(codeRaw: string, nickRaw: string): Promise<{ ok: true; playerId: string; secret: string } | { ok: false; error: string }> {
  const code = normalizarCodigo(codeRaw); const nickname = normalizarApelido(nickRaw);
  if (code.length !== 6) return { ok: false, error: "O código tem 6 letras/números." };
  if (nickname.length < 2) return { ok: false, error: "Escolha um apelido com pelo menos 2 letras." };
  const [g] = await db.select().from(liveGames).where(eq(liveGames.code, code)).limit(1);
  if (!g || g.state === "ended") return { ok: false, error: "Jogo não encontrado ou já encerrado." };
  const modo = modoValido(g.mode);
  if (!g.allowAnon && !temSobrenome(nickname)) return { ok: false, error: "Este quiz pede nome e sobrenome. Digite seu nome completo." };
  if (modo === "sobrevivencia" && g.state !== "lobby") return { ok: false, error: "A partida de sobrevivência já começou. Peça ao professor para abrir outra sala." };
  const secret = randomBytes(12).toString("base64url");
  let team: string | null = null;
  if (modo === "times") {
    const atuais = await db.select({ team: livePlayers.team }).from(livePlayers).where(eq(livePlayers.gameId, g.id));
    const cont: Record<string, number> = {}; atuais.forEach((x) => { if (x.team) cont[x.team] = (cont[x.team] ?? 0) + 1; });
    team = escolherTime(cont);
  }
  try {
    const [p] = await db.insert(livePlayers).values({ gameId: g.id, nickname, secret, team }).returning({ id: livePlayers.id });
    return { ok: true, playerId: p.id, secret };
  } catch { return { ok: false, error: "Esse apelido já está em uso neste jogo. Escolha outro." }; }
}

/** Sobrevivência: quem continua vivo vem primeiro; dentro de cada grupo, por pontos e depois por nome. */
export function ordemSobrevivencia<T extends { id: string; score: number; nickname: string }>(jogadores: T[], vivos: Set<string>) {
  return [...jogadores].sort((a, b) => Number(vivos.has(b.id)) - Number(vivos.has(a.id)) || b.score - a.score || a.nickname.localeCompare(b.nickname, "pt-BR")).map((j, i) => ({ ...j, pos: i + 1 }));
}

/** Ids dos jogadores ainda vivos (modo sobrevivência): acertaram todas as perguntas já encerradas. */
export async function idsVivos(gameId: string, state: string, current: number, jogadorIds: string[]): Promise<Set<string>> {
  const n = encerradas(state, current);
  if (n === 0) return new Set(jogadorIds);
  const rs = await db.select({ playerId: liveAnswers.playerId, q: liveAnswers.q, correct: liveAnswers.correct }).from(liveAnswers).where(and(eq(liveAnswers.gameId, gameId), sql`${liveAnswers.q} < ${n}`));
  const por = new Map<string, { q: number; correct: boolean }[]>();
  rs.forEach((r) => { const a = por.get(r.playerId) ?? []; a.push(r); por.set(r.playerId, a); });
  return new Set(jogadorIds.filter((id) => sobrevivente(por.get(id) ?? [], n)));
}

async function jogoPorCodigo(code: string) {
  const [g] = await db.select().from(liveGames).where(eq(liveGames.code, normalizarCodigo(code))).limit(1);
  return g ?? null;
}

export async function estadoDoJogador(codeRaw: string, playerId: string, secret: string) {
  const g = await jogoPorCodigo(codeRaw);
  if (!g) return null;
  const [me] = await db.select().from(livePlayers).where(and(eq(livePlayers.id, playerId), eq(livePlayers.gameId, g.id))).limit(1);
  if (!me || me.secret !== secret) return null;
  const modo = modoValido(g.mode); const comPontos = modo !== "sem_pontos";
  const jogadores = await db.select({ id: livePlayers.id, nickname: livePlayers.nickname, score: livePlayers.score, team: livePlayers.team }).from(livePlayers).where(eq(livePlayers.gameId, g.id));
  const t = timePorId(me.team);
  const vivos = modo === "sobrevivencia" ? await idsVivos(g.id, g.state, g.current, jogadores.map((j) => j.id)) : null;
  const eliminado = vivos ? !vivos.has(me.id) : false;
  const total = g.perguntas.length;
  const base = { modo, state: g.state, total, current: g.current, jogadores: jogadores.length, meuApelido: me.nickname, meuTotal: comPontos ? me.score : 0, imagem: !!g.imagens?.[g.current], time: t ? { id: t.id, nome: t.nome, cor: t.cor, fundo: t.fundo, texto: t.texto } : null, eliminado, vivos: vivos ? vivos.size : null };
  if (g.state === "lobby") return base;
  const p = g.perguntas[g.current];
  const meu = p ? (await db.select().from(liveAnswers).where(and(eq(liveAnswers.gameId, g.id), eq(liveAnswers.playerId, me.id), eq(liveAnswers.q, g.current))).limit(1))[0] : undefined;
  if (g.state === "question" && p) {
    const decorrido = Date.now() - (g.questionStartedAt?.getTime() ?? Date.now());
    return { ...base, pergunta: { texto: p.texto, opcoes: p.opcoes, segundos: p.segundos, restanteMs: Math.max(0, p.segundos * 1000 - decorrido) }, respondi: meu ? meu.choice : null };
  }
  const ordenados = vivos ? ordemSobrevivencia(jogadores, vivos) : ranking(jogadores);
  const pos = comPontos ? (ordenados.find((r) => r.id === me.id)?.pos ?? null) : null;
  const top = comPontos ? ordenados.slice(0, g.state === "ended" ? 10 : 5).map(({ nickname, score, pos: ps }) => ({ nickname, score, pos: ps })) : [];
  const times = modo === "times" ? placarTimes(jogadores).map(({ id, nome, cor, media, pos: ps }) => ({ id, nome, cor, media, pos: ps })) : null;
  if (g.state === "results" && p) {
    const contagem = p.opcoes.map(() => 0);
    (await db.select({ choice: liveAnswers.choice }).from(liveAnswers).where(and(eq(liveAnswers.gameId, g.id), eq(liveAnswers.q, g.current)))).forEach((a) => { if (contagem[a.choice] !== undefined) contagem[a.choice]++; });
    return { ...base, pergunta: { texto: p.texto, opcoes: p.opcoes, segundos: p.segundos, restanteMs: 0 }, certa: p.certa, contagem, respondi: meu ? meu.choice : null, acertei: meu?.correct ?? false, meusPontos: comPontos ? (meu?.points ?? 0) : 0, pos, top, times };
  }
  return { ...base, pos, top, times };
}

export async function responder(codeRaw: string, playerId: string, secret: string, choice: number): Promise<{ ok: true } | { ok: false; error: string }> {
  const g = await jogoPorCodigo(codeRaw);
  if (!g || g.state !== "question") return { ok: false, error: "Esta pergunta já terminou." };
  const [me] = await db.select().from(livePlayers).where(and(eq(livePlayers.id, playerId), eq(livePlayers.gameId, g.id))).limit(1);
  if (!me || me.secret !== secret) return { ok: false, error: "Jogador inválido." };
  const p = g.perguntas[g.current];
  if (!p || !Number.isInteger(choice) || choice < 0 || choice >= p.opcoes.length) return { ok: false, error: "Opção inválida." };
  const ms = Date.now() - (g.questionStartedAt?.getTime() ?? Date.now());
  if (ms > p.segundos * 1000 + 1500) return { ok: false, error: "Tempo esgotado." };
  const modo = modoValido(g.mode);
  if (modo === "sobrevivencia" && g.current > 0) {
    const vivos = await idsVivos(g.id, g.state, g.current, [me.id]);
    if (!vivos.has(me.id)) return { ok: false, error: "Você foi eliminado. Assista até o fim!" };
  }
  const correct = choice === p.certa; const points = modo === "sem_pontos" ? 0 : pontosDaResposta(correct, ms, p.segundos);
  const ins = await db.insert(liveAnswers).values({ gameId: g.id, playerId: me.id, q: g.current, choice, ms, correct, points }).onConflictDoNothing().returning({ q: liveAnswers.q });
  if (!ins.length) return { ok: false, error: "Você já respondeu." };
  if (points) await db.update(livePlayers).set({ score: sql`${livePlayers.score} + ${points}` }).where(eq(livePlayers.id, me.id));
  return { ok: true };
}

