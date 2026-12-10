"use client";
import { useState } from "react";
import { MODOS, type Modo } from "@/lib/core/quiz-modos";
import { iniciarJogoAction } from "../../actions";

const ICONE: Record<Modo, string> = { classico: "🏆", times: "👥", sem_pontos: "📊", sobrevivencia: "🔥" };

/** Escolha do modo de partida e da turma; "Abrir sala" cria o jogo e abre o lobby. */
export function ModoForm({ quizId, turmas }: { quizId: string; turmas: { id: string; name: string }[] }) {
  const [modo, setModo] = useState<Modo>("classico");
  return (
    <form action={iniciarJogoAction.bind(null, quizId)} className="qmodo-grid">
      <input type="hidden" name="mode" value={modo} />
      <div className="qmodo-cards" role="radiogroup" aria-label="Modo de jogo">
        {MODOS.map((m) => (
          <button key={m.value} type="button" role="radio" aria-checked={modo === m.value} className={`qmodo-card ${modo === m.value ? "on" : ""}`} onClick={() => setModo(m.value)} data-testid={`modo-${m.value}`}>
            <span className="qmodo-ico" aria-hidden>{ICONE[m.value]}</span><b>{m.label}</b><span>{m.desc}</span>
          </button>))}
      </div>
      <div className="qmodo-side">
        <section className="card">
          <h2 className="text-base">Turma</h2>
          <div className="field"><label htmlFor="classId">Vincular esta sessão a uma turma</label>
            <select id="classId" name="classId" className="input" defaultValue=""><option value="">Não vincular</option>{turmas.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
          <label className="qmodo-anon"><span><b>Permitir jogadores anônimos</b><br /><span className="hint">Desligado, cada aluno precisa informar nome e sobrenome para entrar.</span></span>
            <input type="checkbox" name="allowAnon" defaultChecked role="switch" /></label>
          <p className="hint">A turma aparece na tela da sala. Os alunos continuam entrando só com o código e um apelido, sem conta.</p>
        </section>
        <button className="btn w-full" type="submit" data-testid="abrir-sala">▶ Abrir sala</button>
      </div>
    </form>
  );
}
