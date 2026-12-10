"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { lerArquivoAction, adicionarImportadasAction } from "./actions";

type Q = { enunciado: string; alternativas: string[]; gabarito: string | null; sel: boolean };

export function Importar({ assessmentId, iaOk }: { assessmentId: string; iaOk: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [qs, setQs] = useState<Q[] | null>(null);
  const [info, setInfo] = useState("");
  const [feito, setFeito] = useState<number | null>(null);

  const ler = async (f: File) => {
    setBusy(true); setErro(null); setQs(null); setFeito(null); setNome(f.name);
    const fd = new FormData(); fd.set("file", f);
    try {
      const r = await lerArquivoAction(assessmentId, fd);
      if (!r.ok) setErro(r.error);
      else {
        setQs(r.questoes.map((q) => ({ ...q, sel: true })));
        setInfo([r.ignoradas ? `${r.ignoradas} questão(ões) discursiva(s) ou sem alternativas ficaram de fora.` : "", r.cortado ? "O arquivo é longo: só o começo foi lido." : ""].filter(Boolean).join(" "));
      }
    } catch { setErro("Não consegui enviar o arquivo. Verifique o tamanho (até 4 MB) e tente de novo."); }
    setBusy(false);
  };
  const set = (i: number, p: Partial<Q>) => setQs((l) => l!.map((q, k) => (k === i ? { ...q, ...p } : q)));
  const escolhidas = (qs ?? []).filter((q) => q.sel);
  const semGabarito = escolhidas.filter((q) => !q.gabarito).length;
  const adicionar = async () => {
    setBusy(true); setErro(null);
    try {
      const r = await adicionarImportadasAction(assessmentId, escolhidas.map(({ enunciado, alternativas, gabarito }) => ({ enunciado, alternativas, gabarito })), nome);
      if (r.ok) { setFeito(r.adicionadas); setQs(null); } else setErro(r.error);
    } catch { setErro("Não consegui adicionar agora. Tente de novo."); }
    setBusy(false);
  };

  if (!iaOk) return <div className="card max-w-xl text-sm"><p>Importar questões usa a GizIA para ler o arquivo, e ela não está ativada nesta instalação. Você ainda pode usar o <Link href={`/app/provas/${assessmentId}/banco`}>banco</Link> ou <Link href={`/app/provas/${assessmentId}/editar`}>escrever uma questão</Link>.</p></div>;
  return (
    <div className="space-y-4">
      {feito !== null && <p className="card-tint text-sm" role="status">{feito} questão(ões) adicionada(s) ao fim da prova. <Link href={`/app/provas/${assessmentId}`}>Ver na prova</Link></p>}
      {erro && <p className="card-danger text-sm" role="alert">{erro}</p>}
      {!qs && (
        <div className="max-w-2xl">
          <label htmlFor="imp-file" className="flex min-h-[10rem] cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-brand/50 bg-brand-tint p-6 text-center"
            onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f && !busy) void ler(f); }}>
            <span className="font-semibold">{busy ? `Lendo “${nome}”…` : <>Arraste e solte ou <span className="text-brand underline">procure</span></>}</span>
            <span className="hint">Arquivos suportados: .pdf, .docx (até 4 MB). PDF digitalizado (foto) não é lido.</span>
          </label>
          <input id="imp-file" ref={input} type="file" accept=".pdf,.docx" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) void ler(f); e.target.value = ""; }} />
          <p className="hint mt-2">A GizIA copia as questões de múltipla escolha do arquivo. Você revisa tudo e confirma o gabarito antes de entrar na prova. Gasta créditos.</p>
        </div>)}
      {qs && (
        <div className="space-y-3">
          <p className="text-sm"><strong>{qs.length}</strong> questão(ões) encontrada(s) em “{nome}”. {info}</p>
          <p className="hint">Confira o texto e marque a alternativa correta. Só entram as questões selecionadas e com gabarito.</p>
          {qs.map((q, i) => (
            <article key={i} className="card space-y-2 !p-4">
              <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={q.sel} onChange={(e) => set(i, { sel: e.target.checked })} />Questão {i + 1}</label>
              <p className="statement whitespace-pre-line">{q.enunciado}</p>
              <ol className="space-y-1">{q.alternativas.map((t, n) => { const k = "ABCDE"[n]; return (
                <li key={k}><label className="flex gap-2 font-normal"><input type="radio" name={`g${i}`} checked={q.gabarito === k} onChange={() => set(i, { gabarito: k })} /><span><strong>{k})</strong> {t}</span></label></li>); })}</ol>
              {q.sel && !q.gabarito && <p className="text-sm text-amber">Marque a alternativa correta.</p>}
            </article>))}
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn" disabled={busy || escolhidas.length === 0 || semGabarito > 0} onClick={() => void adicionar()}>{busy ? "Adicionando…" : `Adicionar ${escolhidas.length} à prova`}</button>
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => { setQs(null); setErro(null); }}>Escolher outro arquivo</button>
            {semGabarito > 0 && <span className="text-sm text-amber">{semGabarito} sem gabarito</span>}
          </div>
        </div>)}
    </div>);
}
