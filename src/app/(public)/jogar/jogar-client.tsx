"use client";
import { useCallback, useEffect, useRef, useState } from "react";

type TimeInfo = { id: string; nome: string; cor: string; fundo: string; texto: string };
type Est = { imagem?: boolean; modo: "classico" | "times" | "sem_pontos" | "sobrevivencia"; time: TimeInfo | null; eliminado: boolean; vivos: number | null; times?: { id: string; nome: string; cor: string; media: number; pos: number }[] | null; state: "lobby" | "question" | "results" | "ended"; total: number; current: number; jogadores: number; meuApelido: string; meuTotal: number; pergunta?: { texto: string; opcoes: string[]; segundos: number; restanteMs: number }; respondi?: number | null; certa?: number; contagem?: number[]; acertei?: boolean; meusPontos?: number; pos?: number | null; top?: { nickname: string; score: number; pos: number }[] };
const COR = ["#1F4FE0", "#0E7A45", "#B45309", "#9333EA"]; const FORMA = ["▲", "◆", "●", "■"];
const KEY = "segunda-lousa-quiz";

/** Tela do aluno (celular): código + apelido, depois responde tocando numa cor. Sem cadastro. */
export function JogarClient() {
  const [code, setCode] = useState(""); const [nick, setNick] = useState(""); const [exigeNome, setExigeNome] = useState(false); const [erro, setErro] = useState("");
  const [sess, setSess] = useState<{ code: string; player: string; secret: string } | null>(null);
  const [est, setEst] = useState<Est | null>(null); const [escolha, setEscolha] = useState<number | null>(null); const [rest, setRest] = useState(0);
  const qAtual = useRef(-1);
  useEffect(() => { try { const s = sessionStorage.getItem(KEY); if (s) setSess(JSON.parse(s)); const c = new URLSearchParams(location.search).get("codigo"); if (c) setCode(c); } catch { /* sem storage */ } }, []);
  useEffect(() => {
    if (code.replace(/[^A-Za-z0-9]/g, "").length !== 6) { setExigeNome(false); return; }
    let vivo = true;
    fetch(`/api/quiz/sala?code=${code}`, { cache: "no-store" }).then((r) => r.json()).then((j) => { if (vivo) setExigeNome(!!j.exigeNome); }).catch(() => { /* ok */ });
    return () => { vivo = false; };
  }, [code]);
  const carregar = useCallback(async () => {
    if (!sess) return;
    try {
      const r = await fetch(`/api/quiz/estado?code=${sess.code}&player=${sess.player}&secret=${sess.secret}`, { cache: "no-store" });
      if (r.status === 404) { try { sessionStorage.removeItem(KEY); } catch { /* ok */ } setSess(null); setErro("Esse jogo não existe mais."); return; }
      const j = (await r.json()) as Est;
      if (j.current !== qAtual.current) { qAtual.current = j.current; setEscolha(j.respondi ?? null); }
      setEst(j); setRest(j.pergunta?.restanteMs ?? 0);
    } catch { /* tenta de novo */ }
  }, [sess]);
  useEffect(() => { if (!sess) return; carregar(); const t = setInterval(carregar, 1500); return () => clearInterval(t); }, [sess, carregar]);
  useEffect(() => { if (est?.state !== "question") return; const t = setInterval(() => setRest((r) => Math.max(0, r - 250)), 250); return () => clearInterval(t); }, [est?.state, est?.current]);

  async function entrar(e: React.FormEvent) {
    e.preventDefault(); setErro("");
    const r = await fetch("/api/quiz/entrar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code, nickname: nick }) });
    const j = await r.json();
    if (!r.ok) { setErro(j.error ?? "Não foi possível entrar."); return; }
    const s = { code: code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6), player: j.playerId, secret: j.secret };
    try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ok */ }
    qAtual.current = -1; setSess(s);
  }
  async function responder(i: number) {
    if (!sess || escolha !== null) return;
    setEscolha(i);
    const r = await fetch("/api/quiz/responder", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ code: sess.code, player: sess.player, secret: sess.secret, choice: i }) });
    if (!r.ok) { const j = await r.json(); setErro(j.error ?? ""); }
  }

  if (!sess || !est) {
    return (
      <main className="mx-auto max-w-sm px-4 py-10"><h1 className="mb-1 text-2xl">Entrar no quiz</h1><p className="hint mb-4">Digite o código que o professor mostrou na lousa.</p>
        <form onSubmit={entrar} className="card space-y-3">
          <div className="field"><label htmlFor="codigo">Código</label><input id="codigo" className="input text-center text-2xl font-bold uppercase tracking-widest" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} autoComplete="off" autoCapitalize="characters" /></div>
          <div className="field"><label htmlFor="apelido">{exigeNome ? "Nome e sobrenome" : "Seu apelido"}</label>{exigeNome && <p className="hint">O professor pediu identificação: digite seu nome completo.</p>}<input id="apelido" className="input" maxLength={20} value={nick} onChange={(e) => setNick(e.target.value)} autoComplete="off" /></div>
          {erro && <p className="err text-sm" role="alert">{erro}</p>}
          <button className="btn w-full" type="submit">Entrar</button></form></main>);
  }
  const comPontos = est.modo !== "sem_pontos"; const surv = est.modo === "sobrevivencia";
  return (
    <main className="mx-auto max-w-lg px-4 py-6" aria-live="polite">
      <p className="hint mb-3 flex items-center justify-between"><span>{est.meuApelido}{est.time && <span className="qj-time" style={{ background: est.time.fundo, color: est.time.texto }}><i style={{ background: est.time.cor }} />Time {est.time.nome}</span>}</span>{comPontos && <span>{est.meuTotal} pts</span>}</p>
      {est.state === "lobby" && <section className="card text-center"><h1 className="text-xl">Você está dentro!</h1>{est.time && <p className="mt-2">Seu time é o <b style={{ color: est.time.cor }}>{est.time.nome}</b></p>}<p className="mt-2 text-ink-soft">Aguarde o professor começar… ({est.jogadores} na sala)</p></section>}
      {est.state === "question" && est.pergunta && (
        <section><div className="mb-2 flex justify-between"><span className="hint">Pergunta {est.current + 1}/{est.total}</span><span className={`quiz-timer${rest <= 5000 ? " urgente" : ""}`}>{Math.ceil(rest / 1000)} s</span></div>
          <h1 className="mb-4 text-xl">{est.pergunta.texto}</h1>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {est.imagem && sess && <img className="qh-img mb-4" src={`/api/quiz/imagem?code=${sess.code}&q=${est.current}`} alt="Imagem da pergunta" />}
          {est.eliminado ? <p className="card text-center">Você foi eliminado 🔥 Assista até o fim, a partida continua na tela do professor.</p> : escolha !== null ? <p className="card text-center">Resposta enviada! Aguarde os colegas…</p> : (
            <div className="grid gap-3" key={est.current}>{est.pergunta.opcoes.map((o, i) => <button key={i} type="button" className="quiz-btn" style={{ background: COR[i] }} disabled={rest <= 0} onClick={() => responder(i)}><span aria-hidden>{FORMA[i]}</span> {o}</button>)}</div>)}
        </section>)}
      {est.state === "results" && est.pergunta && (
        <section className={`card text-center ${est.acertei ? "" : "quiz-erro"}`}><h1 className="text-2xl">{escolha === null ? "Sem resposta" : est.acertei ? "Acertou! 🎉" : "Errou"}</h1>
          <p className="mt-1 text-ink-soft">{est.acertei ? (comPontos ? `+${est.meusPontos} pontos` : "Muito bem!") : `A certa era: ${est.pergunta.opcoes[est.certa ?? 0]}`}</p>
          {surv ? <p className="mt-3 text-lg">{est.eliminado ? "Você foi eliminado. Assista até o fim!" : <>Você continua na disputa ({est.vivos} vivo(s))</>}</p>
            : comPontos ? <p className="mt-3 text-lg">Você está em <b>{est.pos}º</b> lugar</p> : null}</section>)}
      {est.state === "ended" && (
        <section className="card text-center"><h1 className="text-2xl">Fim de jogo!</h1>
          {!comPontos ? <p className="mt-2 text-lg">Obrigado por participar!</p>
            : surv ? <p className="mt-2 text-lg">{est.eliminado ? "Você foi eliminado, mas jogou bem!" : "Você sobreviveu até o fim! 🔥"} <br />{est.meuTotal} pontos</p>
            : <p className="mt-2 text-lg">Você ficou em <b>{est.pos}º</b> com {est.meuTotal} pontos</p>}
          {est.times && <ol className="quiz-rank mt-3 text-left">{est.times.map((t) => <li key={t.id}><span>{t.pos}º</span><b><i className="qh-dot" style={{ background: t.cor }} />Time {t.nome}</b><span>{t.media} pts</span></li>)}</ol>}
          {comPontos && <ol className="quiz-rank mt-3 text-left">{est.top?.slice(0, 5).map((j) => <li key={j.nickname}><span>{j.pos}º</span><b>{j.nickname}</b><span>{j.score} pts</span></li>)}</ol>}</section>)}
      {erro && <p className="err mt-3 text-sm" role="alert">{erro}</p>}
    </main>
  );
}
