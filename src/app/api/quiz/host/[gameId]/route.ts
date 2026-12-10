import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { liveGames, livePlayers, liveAnswers, classes } from "@/db/schema";
import { getStaffCtx } from "@/lib/session";
import { ranking } from "@/lib/core/quiz";
import { modoValido, placarTimes, timePorId } from "@/lib/core/quiz-modos";
import { idsVivos, ordemSobrevivencia } from "@/lib/quiz";

export const dynamic = "force-dynamic";
/** Estado do jogo para o professor (quem entrou, quantos responderam, placar). Só o dono do jogo. */
export async function GET(_: Request, { params }: { params: Promise<{ gameId: string }> }) {
  const { gameId } = await params;
  const ctx = await getStaffCtx();
  if (!ctx || !/^[0-9a-f-]{36}$/i.test(gameId)) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  const [g] = await db.select().from(liveGames).where(and(eq(liveGames.id, gameId), eq(liveGames.hostId, ctx.user.id))).limit(1);
  if (!g) return NextResponse.json({ error: "Jogo não encontrado." }, { status: 404 });
  const jogadores = await db.select({ id: livePlayers.id, nickname: livePlayers.nickname, score: livePlayers.score, team: livePlayers.team }).from(livePlayers).where(eq(livePlayers.gameId, g.id));
  const resp = g.current >= 0 ? await db.select({ choice: liveAnswers.choice }).from(liveAnswers).where(and(eq(liveAnswers.gameId, g.id), eq(liveAnswers.q, g.current))) : [];
  const p = g.perguntas[g.current];
  const contagem = p ? p.opcoes.map((_, i) => resp.filter((r) => r.choice === i).length) : [];
  const decorrido = g.questionStartedAt ? Date.now() - g.questionStartedAt.getTime() : 0;
  const modo = modoValido(g.mode);
  const vivos = modo === "sobrevivencia" ? await idsVivos(g.id, g.state, g.current, jogadores.map((j) => j.id)) : null;
  const ordenados = vivos ? ordemSobrevivencia(jogadores, vivos) : ranking(jogadores);
  const [turma] = g.classId ? await db.select({ name: classes.name }).from(classes).where(eq(classes.id, g.classId)).limit(1) : [];
  return NextResponse.json({
    imagem: !!g.imagens?.[g.current], anonimos: g.allowAnon, modo, turma: turma?.name ?? null, vivos: vivos ? vivos.size : null,
    times: modo === "times" ? placarTimes(jogadores) : null,
    state: g.state, current: g.current, total: g.perguntas.length, code: g.code,
    pergunta: p ? { texto: p.texto, opcoes: p.opcoes, segundos: p.segundos, restanteMs: g.state === "question" ? Math.max(0, p.segundos * 1000 - decorrido) : 0, certa: g.state === "question" ? null : p.certa } : null,
    respondidas: resp.length, contagem: g.state === "question" ? null : contagem,
    // sem pontos: nada de placar, só quem entrou
    jogadores: ordenados.map(({ id, nickname, score, pos, team }) => ({ nickname, score: modo === "sem_pontos" ? 0 : score, pos: modo === "sem_pontos" ? 0 : pos, time: timePorId(team)?.id ?? null, vivo: vivos ? vivos.has(id) : true })),
  }, { headers: { "cache-control": "no-store" } });
}
