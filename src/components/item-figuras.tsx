/* eslint-disable @next/next/no-img-element */
"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { adicionarImagemAction, previaFormulaAction, salvarFormulaAction, removerFiguraAction, restaurarFigurasAction } from "@/app/app/provas/[id]/figuras/actions";

type Fig = { id: string; width: number; height: number; latex?: string | null; doItem?: boolean };
const EXEMPLOS: [string, string][] = [["fração", "\\frac{a}{b}"], ["raiz", "\\sqrt{x}"], ["potência", "x^{2}"], ["bhaskara", "x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}"], ["somatório", "\\sum_{i=1}^{n} i"], ["integral", "\\int_a^b f(x)\\,dx"], ["matriz", "\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}"]];

/** Imagens e fórmulas de uma questão da prova. Cada ação grava na hora (não depende do botão Salvar do editor). */
export function ItemFiguras({ assessmentId, itemId, figs, ocultas = 0 }: { assessmentId: string; itemId: string; figs: Fig[]; ocultas?: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [formula, setFormula] = useState<{ id?: string; latex: string } | null>(null);
  const [prev, setPrev] = useState<{ src?: string; width?: number; error?: string } | null>(null);
  const seq = useRef(0);
  const file = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!formula || !formula.latex.trim()) { setPrev(null); return; }
    const n = ++seq.current;
    const h = setTimeout(async () => { const r = await previaFormulaAction(formula.latex); if (n === seq.current) setPrev(r.ok ? { src: r.src, width: r.width } : { error: r.error }); }, 350);
    return () => clearTimeout(h);
  }, [formula]);

  const run = (fn: () => Promise<{ ok: true } | { ok: false; error: string }>, okMsg: string, after?: () => void) => start(async () => {
    const r = await fn();
    if (r.ok) { setMsg({ ok: true, t: okMsg }); after?.(); router.refresh(); } else setMsg({ ok: false, t: r.error });
  });
  const enviar = (f: File | undefined) => { if (!f) return; const fd = new FormData(); fd.set("file", f); run(() => adicionarImagemAction(assessmentId, itemId, fd), "Imagem inserida.", () => { if (file.current) file.current.value = ""; }); };

  return (
    <section className="mt-4 rounded-lg border border-line bg-white p-3" aria-label="Imagens e fórmulas da questão" data-testid="item-figuras">
      <p className="font-bold">Imagens e fórmulas</p>
      <p className="hint">Aparecem logo abaixo do enunciado, na prévia, no PDF e no Word. São salvas na hora.</p>
      {figs.length > 0 && (
        <ul className="mt-2 space-y-2">
          {figs.map((f, k) => (
            <li key={f.id} className="flex flex-wrap items-center gap-3 rounded bg-surface-2 p-2">
              <img src={`/api/questao-imagem/${f.id}`} alt={f.latex ? `Fórmula: ${f.latex}` : `Figura ${k + 1}`} style={{ maxHeight: 70, maxWidth: 220, width: "auto" }} />
              <span className="hint">{f.latex ? "Fórmula" : f.doItem ? "Imagem sua" : "Figura do banco"}</span>
              <span className="ml-auto flex gap-2 text-sm">
                {f.latex ? <button type="button" className="link-btn" onClick={() => setFormula({ id: f.id, latex: f.latex! })}>Editar fórmula</button> : null}
                <button type="button" className="link-btn" disabled={pending} onClick={() => run(() => removerFiguraAction(assessmentId, itemId, f.id), "Removida desta questão.")} aria-label={`Remover ${f.latex ? "fórmula" : "imagem"} ${k + 1}`}>Remover</button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {ocultas > 0 && <p className="hint mt-2">{ocultas} figura(s) do banco escondida(s) nesta prova. <button type="button" className="link-btn" disabled={pending} onClick={() => run(() => restaurarFigurasAction(assessmentId, itemId), "Figuras do banco de volta.")}>Mostrar de novo</button></p>}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <label className="btn btn-sm cursor-pointer">Inserir imagem
          <input ref={file} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" data-testid="figura-arquivo" disabled={pending} onChange={(e) => enviar(e.target.files?.[0])} />
        </label>
        <button type="button" className="btn btn-sm" onClick={() => setFormula({ latex: "" })} data-testid="abrir-formula">Fórmula (LaTeX)</button>
        {pending && <span className="hint" role="status">Salvando…</span>}
      </div>
      {formula && (
        <div className="mt-3 rounded-lg border border-line bg-brand-tint p-3" data-testid="painel-formula">
          <label className="label" htmlFor={`latex-${itemId}`}>Fórmula em LaTeX</label>
          <textarea id={`latex-${itemId}`} className="input font-mono text-sm" rows={2} maxLength={500} value={formula.latex} onChange={(e) => setFormula({ ...formula, latex: e.target.value })} placeholder="\frac{a}{b}   \sqrt{x}   x^{2}   \sum_{i=1}^{n} i" />
          <div className="mt-1 flex flex-wrap gap-1">{EXEMPLOS.map(([nome, tex]) => <button key={nome} type="button" className="badge badge-gray cursor-pointer" onClick={() => setFormula({ ...formula, latex: formula.latex ? `${formula.latex} ${tex}` : tex })}>{nome}</button>)}</div>
          <div className="mt-2 min-h-[56px] rounded bg-white p-2" aria-live="polite" data-testid="previa-formula">
            {prev?.src ? <img src={prev.src} alt="Prévia da fórmula" style={{ width: (prev.width ?? 300) / 3, maxWidth: "100%", height: "auto" }} /> : prev?.error ? <p className="text-sm text-danger" role="alert">{prev.error}</p> : <p className="hint">A prévia aparece aqui.</p>}
          </div>
          <div className="mt-2 flex gap-2">
            <button type="button" className="btn btn-sm" disabled={pending || !prev?.src} data-testid="salvar-formula" onClick={() => run(() => salvarFormulaAction(assessmentId, itemId, formula.latex, formula.id), formula.id ? "Fórmula atualizada." : "Fórmula inserida.", () => setFormula(null))}>{formula.id ? "Salvar fórmula" : "Inserir fórmula"}</button>
            <button type="button" className="link-btn" onClick={() => setFormula(null)}>Cancelar</button>
          </div>
        </div>
      )}
      {msg && <p className={`mt-2 text-sm ${msg.ok ? "text-[#0f7a6b]" : "text-danger"}`} role={msg.ok ? "status" : "alert"}>{msg.t}</p>}
    </section>
  );
}
