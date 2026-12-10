"use client";
import Link from "next/link";
import { useState } from "react";
import { criarQuestoesGizIAAction } from "../editar/actions";

export function GerarIA({ assessmentId, temaInicial, permitido }: { assessmentId: string; temaInicial: string; permitido: boolean }) {
  const [tema, setTema] = useState(temaInicial);
  const [n, setN] = useState(3);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const gerar = async () => {
    setBusy(true); setMsg(null);
    try {
      const r = await criarQuestoesGizIAAction(assessmentId, tema, n);
      setMsg(r.ok ? { ok: true, text: `${r.criadas} questão(ões) criada(s) e adicionadas ao fim da prova.${r.aviso ? ` ${r.aviso}` : ""}` } : { ok: false, text: r.error });
    } catch { setMsg({ ok: false, text: "Não consegui falar com a GizIA agora. Tente de novo." }); }
    setBusy(false);
  };
  if (!permitido) return (
    <div className="card max-w-xl space-y-3 text-sm">
      <p>A criação de questões pela GizIA está <strong>desligada</strong> na sua conta. Ao ligar, você autoriza a GizIA a escrever questões novas para as suas provas.</p>
      <Link className="btn" href="/app/conta">Ativar em Minha conta</Link>
    </div>);
  return (
    <form className="card max-w-xl space-y-3" onSubmit={(e) => { e.preventDefault(); void gerar(); }}>
      <div className="field"><label htmlFor="g-tema">Assunto</label><input id="g-tema" className="input" value={tema} onChange={(e) => setTema(e.target.value)} placeholder="Ex.: sistemas de equações, funções do 1º grau" maxLength={200} /><span className="hint">Separe vários assuntos por vírgula.</span></div>
      <div className="field"><label htmlFor="g-n">Quantas questões</label><select id="g-n" className="input" value={n} onChange={(e) => setN(Number(e.target.value))}>{[1, 2, 3, 5, 8, 10].map((x) => <option key={x} value={x}>{x}</option>)}</select></div>
      <p className="hint">As questões entram no fim da prova, marcadas “Criada pela GizIA”. Confira enunciado e gabarito antes de aplicar. Gasta créditos.</p>
      {msg && <p className={msg.ok ? "card-tint text-sm" : "text-sm text-danger"} role={msg.ok ? "status" : "alert"}>{msg.text}{msg.ok && <> <Link href={`/app/provas/${assessmentId}`}>Ver na prova</Link></>}</p>}
      <button className="btn" type="submit" disabled={busy || !tema.trim()}>{busy ? "Criando…" : "Gerar questões"}</button>
    </form>);
}
