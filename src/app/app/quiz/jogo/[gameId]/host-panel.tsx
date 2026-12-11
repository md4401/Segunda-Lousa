"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { avancarAction, encerrarJogoAction } from "../../actions";
import { rotuloDoModo, TIMES, type Modo } from "@/lib/core/quiz-modos";

type Time = { id: string; nome: string; cor: string; fundo: string; texto: string; membros: number; media: number; pos: number };
type Jog = { nickname: string; score: number; pos: number; time: string | null; vivo: boolean };
type Estado = { imagem: boolean; anonimos: boolean; modo: Modo; turma: string | null; vivos: number | null; times: Time[] | null; state: "lobby" | "question" | "results" | "ended"; current: number; total: number; code: string; pergunta: { texto: string; opcoes: string[]; segundos: number; restanteMs: number; certa: number | null } | null; respondidas: number; contagem: number[] | null; jogadores: Jog[] };
const COR = ["#1F4FE0", "#0E7A45", "#B45309", "#9333EA"]; const FORMA = ["▲", "◆", "●", "■"];
const timeDe = (id: string | null) => TIMES.find((t) => t.id === id);

/** Tela do professor (projetável): sala com código e QR, perguntas, contagem de respostas e placar conforme o modo. Atualiza a cada 1,5 s. */
export function HostPanel({ gameId, code, titulo }: { gameId: string; code: string; titulo: string }) {
  const [s, setS] = useState<Estado | null>(null); const [rest, setRest] = useState(0); const [busy, setBusy] = useState(false);
  const [qr, setQr] = useState(""); const [copiado, setCopiado] = useState(false); const [cheia, setCheia] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const load = useCallback(async () => {
    try { const r = await fetch(`/api/quiz/host/${gameId}`, { cache: "no-store" }); if (r.ok) { const j = (await r.json()) as Estado; setS(j); setRest(j.pergunta?.restanteMs ?? 0); } } catch { /* tenta de novo */ }
  }, [gameId]);
  useEffect(() => { load(); const t = setInterval(load, 1500); return () => clearInterval(t); }, [load]);
  useEffect(() => { if (s?.state !== "question") return; const t = setInterval(() => setRest((r) => Math.max(0, r - 250)), 250); return () => clearInterval(t); }, [s?.state, s?.current]);
  const link = typeof window !== "undefined" ? `${window.location.origin}/jogar?codigo=${code}` : `/jogar?codigo=${code}`;
  const base = typeof window !== "undefined" ? `${window.location.origin}/jogar` : "/jogar";
  useEffect(() => { QRCode.toDataURL(link, { margin: 1, width: 280, errorCorrectionLevel: "M" }).then(setQr).catch(() => setQr("")); }, [link]);
  useEffect(() => { const f = () => setCheia(!!document.fullscreenElement); document.addEventListener("fullscreenchange", f); return () => document.removeEventListener("fullscreenchange", f); }, []);
  async function go(fn: () => Promise<unknown>) { setBusy(true); await fn(); await load(); setBusy(false); }
  async function copiar() { try { await navigator.clipboard.writeText(link); setCopiado(true); setTimeout(() => setCopiado(false), 2000); } catch { /* sem permissão */ } }
  function tela() { if (document.fullscreenElement) void document.exitFullscreen(); else void raiz.current?.requestFullscreen?.(); }
  if (!s) return <p className="p-6 text-ink-soft">Carregando…</p>;
  const nJog = s.jogadores.length; const modo = s.modo; const comPontos = modo !== "sem_pontos";
  return (
    <div className="quiz-host" ref={raiz}>
      <div className="qh-bar">
        <div className="qh-title"><b>{titulo}</b><span className="qh-badge">{rotuloDoModo(modo)}</span>{s.turma && <span className="qh-badge">Turma: {s.turma}</span>}</div>
        <div className="qh-acts"><button type="button" className="btn btn-ghost btn-sm" onClick={tela} aria-label={cheia ? "Sair da tela cheia" : "Tela cheia"} title="Tela cheia">⛶</button>
          {s.state !== "ended" && <button type="button" className="btn btn-ghost btn-sm" onClick={() => go(() => encerrarJogoAction(gameId))}>✕ Encerrar quiz</button>}</div>
      </div>
      {s.state === "lobby" && (
        <div className="qh-lobby">
          <div className="qh-side">
            <section className="card qh-code">
              <p className="hint">Entre em <b>{base.replace(/^https?:\/\//, "")}</b> com o código</p>
              <p className="quiz-code" data-testid="codigo-jogo" aria-label={`Código ${code}`}>{code}</p>
              <button type="button" className="link-btn" onClick={copiar}>{copiado ? "Link copiado ✓" : "Copiar link"}</button>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {qr && <img className="qh-qr" src={qr} width={140} height={140} alt={`QR code para entrar no quiz com o código ${code}`} />}
            </section>
            {modo === "times" && (
              <section className="card"><h2 className="mb-2 text-base">Times</h2>
                <div className="qh-times">{TIMES.map((t) => <span key={t.id} style={{ background: t.fundo, color: t.texto }}><i style={{ background: t.cor }} />{t.nome}<b>{s.jogadores.filter((j) => j.time === t.id).length}</b></span>)}</div></section>)}
            <button className="btn w-full" disabled={busy} onClick={() => go(() => avancarAction(gameId))} data-testid="comecar">▶ Começar ({s.total} pergunta(s))</button>
            <p className="hint text-center">Você pode começar sem ninguém na sala; quem entrar depois participa a partir da próxima pergunta{modo === "sobrevivencia" ? " (no modo Sobrevivência a sala fecha ao começar)" : ""}.</p>
          </div>
          <section className="qh-wait"><h2 className="text-xl" aria-live="polite">{nJog === 0 ? "Aguardando jogadores…" : `${nJog} jogador(es) na sala`}</h2>
            {nJog === 0 ? <p className="qh-empty hint">Assim que entrarem, os alunos aparecem aqui{modo === "times" ? " com a cor do time" : ""}.</p> : (
              <ul className="quiz-chips qh-players">{s.jogadores.map((j) => { const t = timeDe(j.time); return <li key={j.nickname} style={t ? { background: t.fundo, color: t.texto } : undefined}>{t && <i className="qh-dot" style={{ background: t.cor }} />}{j.nickname}</li>; })}</ul>)}
          </section>
        </div>)}
      {s.state !== "lobby" && <p className="quiz-count" aria-live="polite"><b>{nJog}</b> jogador(es){modo === "sobrevivencia" && s.vivos !== null && <> · <b>{s.vivos}</b> vivo(s)</>} · código <b data-testid="codigo-jogo">{code}</b></p>}
      {(s.state === "question" || s.state === "results") && s.pergunta && (
        <section className="card">
          <div className="flex items-center justify-between"><p className="hint">Pergunta {s.current + 1} de {s.total}</p>{s.state === "question" && <p className={`quiz-timer${rest <= 5000 ? " urgente" : ""}`} aria-live="off">{Math.ceil(rest / 1000)} s · {s.respondidas}/{nJog} responderam</p>}</div>
          {s.state === "question" && <div className={`quiz-bar${rest <= 5000 ? " urgente" : ""}`} aria-hidden><i key={s.current} style={{ animationDuration: `${s.pergunta.segundos * 1000}ms`, animationDelay: `-${Math.max(0, s.pergunta.segundos * 1000 - s.pergunta.restanteMs)}ms` }} /></div>}
          <h2 className="my-3 text-2xl">{s.pergunta.texto}</h2>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {s.imagem && <img className="qh-img" src={`/api/quiz/imagem?code=${code}&q=${s.current}`} alt="Imagem da pergunta" />}
          <ul className="quiz-opts" key={s.current}>{s.pergunta.opcoes.map((o, i) => (
            <li key={i} className={s.state === "results" ? (s.pergunta!.certa !== i ? "dim" : "ok") : ""} style={{ background: COR[i] }}><span aria-hidden>{FORMA[i]}</span> {o}{s.state === "results" && <b className="quiz-n">{s.contagem?.[i] ?? 0}{s.pergunta!.certa === i ? " ✓" : ""}</b>}</li>))}</ul>
          <div className="mt-4 flex gap-3"><button className="btn" disabled={busy} onClick={() => go(() => avancarAction(gameId))} data-testid="avancar">{s.state === "question" ? "Mostrar resposta" : s.current + 1 >= s.total ? "Ver resultado final" : "Próxima pergunta"}</button></div>
        </section>)}
      {(s.state === "results" || s.state === "ended") && comPontos && (
        <section className="card">
          <h2 className="mb-2 text-lg">{s.state === "ended" ? (modo === "sobrevivencia" ? "Sobreviventes" : "Resultado final") : modo === "sobrevivencia" ? `${s.vivos ?? 0} de ${nJog} ainda vivos` : "Placar"}</h2>
          {modo === "times" && s.times && (
            <div className="qh-podio">{s.times.map((t) => <div key={t.id} style={{ background: t.fundo, color: t.texto, borderColor: t.cor }}><span>{t.pos}º</span><b>{t.nome}</b><span>{t.media} pts de média · {t.membros} jogador(es)</span></div>)}</div>)}
          <ol className="quiz-rank">{s.jogadores.slice(0, s.state === "ended" ? 10 : 5).map((j) => { const t = timeDe(j.time); return <li key={j.nickname} className={modo === "sobrevivencia" && !j.vivo ? "dim" : ""}><span>{j.pos}º</span><b>{t && <i className="qh-dot" style={{ background: t.cor }} />}{j.nickname}{modo === "sobrevivencia" && (j.vivo ? " 🔥" : " · eliminado")}</b><span>{j.score} pts</span></li>; })}</ol></section>)}
      {s.state === "ended" && !comPontos && <section className="card"><h2 className="mb-1 text-lg">Fim do quiz</h2><p className="text-ink-soft">Modo sem pontos: não há ranking. A distribuição das respostas de cada pergunta ficou na tela durante o jogo.</p></section>}
    </div>
  );
}
