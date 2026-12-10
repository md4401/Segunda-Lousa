"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { fromHtml, toHtml } from "@/lib/core/richtext";
import { saveQuestionAction, editarComIAAction } from "@/app/app/provas/actions";

type Props = {
  assessmentId: string; itemId: string; number: number;
  statement: string; alternatives: string[]; answerIndex: number; difficulty: number; points: number; justify: boolean; resolution: string; iaOk?: boolean;
};
const PEDIDOS_IA = ["Simplificar a linguagem", "Deixar mais difícil", "Encurtar o enunciado", "Contextualizar no dia a dia", "Revisar e corrigir erros"];
const LEVELS = ["Muito fácil", "Fácil", "Médio", "Difícil", "Muito difícil"];
const MAX_ALTS = 5;
/** Só símbolos que existem nas fontes do PDF e do Word (Latin-1), para não sumirem na impressão. */
const SIMBOLOS = ["²", "³", "½", "¼", "¾", "×", "÷", "±", "°", "µ"];

function Box({ markup, label, boxRef, minH }: { markup: string; label: string; boxRef: (el: HTMLDivElement | null) => void; minH?: string }) {
  const el = useRef<HTMLDivElement | null>(null);
  useEffect(() => { if (el.current) el.current.innerHTML = toHtml(markup); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const cmd = (c: string) => { document.execCommand("styleWithCSS", false, "false"); document.execCommand(c); };
  return (
    <div className="qbox">
      <div className="qbox-bar no-print" role="toolbar" aria-label={`Formatação: ${label}`}>
        {([["bold", "Negrito", <b key="b">N</b>], ["italic", "Itálico", <i key="i">I</i>], ["underline", "Sublinhado", <u key="u">S</u>]] as const).map(([c, t, g]) => (
          <button key={c} type="button" className="tb-btn" aria-label={t} title={t} onMouseDown={(e) => e.preventDefault()} onClick={() => cmd(c)}>{g}</button>))}
        <span className="tb-sep" aria-hidden />
        {SIMBOLOS.map((s) => <button key={s} type="button" className="tb-btn" aria-label={`Inserir ${s}`} title={`Inserir ${s}`} onMouseDown={(e) => e.preventDefault()} onClick={() => document.execCommand("insertText", false, s)}>{s}</button>)}
      </div>
      <div ref={(n) => { el.current = n; boxRef(n); }} role="textbox" aria-multiline aria-label={label} contentEditable suppressContentEditableWarning spellCheck lang="pt-BR" className="qedit" style={{ minHeight: minH }}
        onPaste={(e) => { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain")); }} />
    </div>
  );
}

function Alt({ markup, label, testId, ok, boxRef }: { markup: string; label: string; testId: string; ok: boolean; boxRef: (el: HTMLDivElement | null) => void }) {
  const el = useRef<HTMLDivElement | null>(null);
  useEffect(() => { if (el.current) el.current.innerHTML = toHtml(markup); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <div ref={(n) => { el.current = n; boxRef(n); }} data-testid={testId} role="textbox" aria-multiline aria-label={label} contentEditable suppressContentEditableWarning spellCheck lang="pt-BR" className={`qedit qalt ${ok ? "qalt-ok" : ""}`}
    onPaste={(e) => { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain").replace(/\s*\n\s*/g, " ")); }} />;
}

/** Edição completa de uma questão no próprio cartão: texto, alternativas, gabarito, dificuldade, pontos, justificativa e resolução. Vale só para esta prova. */
export function QuestionEditor(p: Props) {
  const router = useRouter();
  const stmt = useRef<HTMLDivElement | null>(null);
  const res = useRef<HTMLDivElement | null>(null);
  const altEls = useRef<Record<number, HTMLDivElement | null>>({});
  const nextId = useRef(p.alternatives.length);
  const [alts, setAlts] = useState(() => p.alternatives.map((m, n) => ({ id: n, markup: m })));
  const [correct, setCorrect] = useState(p.answerIndex);
  const [difficulty, setDifficulty] = useState(p.difficulty);
  const [points, setPoints] = useState(String(p.points).replace(".", ","));
  const [justify, setJustify] = useState(p.justify);
  const [showRes, setShowRes] = useState(!!p.resolution);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [iaOpen, setIaOpen] = useState(false);
  const [iaTexto, setIaTexto] = useState("");
  const [iaBusy, setIaBusy] = useState(false);
  const [antes, setAntes] = useState<{ statement: string; alts: string[]; correct: number } | null>(null);
  const read = (el: HTMLElement | null | undefined) => fromHtml(el?.innerHTML ?? "");
  const syncAlts = () => alts.map((a) => ({ id: a.id, markup: altEls.current[a.id] ? read(altEls.current[a.id]) : a.markup }));
  const addAlt = () => { if (alts.length >= MAX_ALTS) return; setAlts([...syncAlts(), { id: nextId.current++, markup: "" }]); };
  const delAlt = (idx: number) => {
    if (alts.length <= 2) return;
    const cur = syncAlts(); cur.splice(idx, 1); setAlts(cur);
    setCorrect((c) => (c === idx ? 0 : c > idx ? c - 1 : c));
  };
  const pedirIA = async (instrucao: string) => {
    if (!instrucao.trim()) return;
    setIaBusy(true); setErro(null);
    const cur = syncAlts(); const prev = { statement: read(stmt.current), alts: cur.map((a) => a.markup), correct };
    try {
      const r = await editarComIAAction(p.assessmentId, p.itemId, { instrucao, statement: prev.statement, alternatives: prev.alts, answerIndex: correct });
      if (!r.ok) { setErro(r.error); setIaBusy(false); return; }
      setAntes(prev);
      if (stmt.current) stmt.current.innerHTML = toHtml(r.statement);
      setAlts(r.alternatives.map((m) => ({ id: nextId.current++, markup: m })));
      setCorrect(r.answerIndex); setIaOpen(false); setIaTexto("");
    } catch { setErro("Não consegui falar com a GizIA agora. Tente de novo."); }
    setIaBusy(false);
  };
  const desfazerIA = () => {
    if (!antes) return;
    if (stmt.current) stmt.current.innerHTML = toHtml(antes.statement);
    setAlts(antes.alts.map((m) => ({ id: nextId.current++, markup: m }))); setCorrect(antes.correct); setAntes(null);
  };
  const step = (d: number) => setPoints((v) => String(Math.max(0, Math.round((Number(v.replace(",", ".")) || 0) * 2 + d) / 2)).replace(".", ","));
  const save = async () => {
    setBusy(true); setErro(null);
    const cur = syncAlts();
    try {
      const r = await saveQuestionAction(p.assessmentId, p.itemId, {
        statement: read(stmt.current), alternatives: cur.map((a) => a.markup), answerIndex: correct, difficulty,
        points: Number(points.replace(",", ".")), justify, resolution: showRes ? read(res.current) : "",
      });
      if (!r.ok) { setErro(r.error); setBusy(false); return; }
      router.push(`/app/provas/${p.assessmentId}`); router.refresh();
    } catch { setErro("Não consegui salvar. Verifique a conexão e tente de novo."); setBusy(false); }
  };

  return (
    <div className="space-y-3" data-testid="editor-questao">
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`dif-${p.itemId}`}>Dificuldade</label>
        <select id={`dif-${p.itemId}`} className="input !w-auto !py-1 text-sm" value={difficulty} onChange={(e) => setDifficulty(Number(e.target.value))}>
          {LEVELS.map((l, n) => <option key={l} value={n + 1}>{l}</option>)}
        </select>
        <span className="badge badge-gray">Objetiva</span>
        {p.iaOk && (
          <div className="relative ml-auto">
            <button type="button" className="btn btn-ghost btn-sm" aria-haspopup="true" aria-expanded={iaOpen} disabled={iaBusy} onClick={() => setIaOpen((v) => !v)}>{iaBusy ? "GizIA pensando…" : "Editar com IA ▾"}</button>
            {iaOpen && (
              <div className="absolute right-0 z-30 mt-2 w-72 space-y-1 rounded-xl border border-line bg-white p-2 shadow-xl" role="menu" aria-label="Editar com IA">
                {PEDIDOS_IA.map((t) => <button key={t} type="button" role="menuitem" className="link-btn w-full !justify-start" onClick={() => void pedirIA(t)}>{t}</button>)}
                <form className="flex gap-1 border-t border-line pt-2" onSubmit={(e) => { e.preventDefault(); void pedirIA(iaTexto); }}>
                  <label className="sr-only" htmlFor={`ia-${p.itemId}`}>Pedido para a GizIA</label>
                  <input id={`ia-${p.itemId}`} className="input !py-1 text-sm" maxLength={500} value={iaTexto} onChange={(e) => setIaTexto(e.target.value)} placeholder="Ou escreva o que quer" />
                  <button type="submit" className="btn btn-sm" disabled={!iaTexto.trim()}>Ir</button>
                </form>
                <p className="hint px-1 text-xs">Gasta créditos. Nada é salvo até você clicar em “Salvar questão”.</p>
              </div>)}
          </div>)}
      </div>
      {antes && <p className="card-tint flex flex-wrap items-center gap-2 text-sm" role="status">A GizIA reescreveu a questão. Confira o texto e o gabarito. <button type="button" className="link-btn" onClick={desfazerIA}>Desfazer</button></p>}
      <Box markup={p.statement} label={`Enunciado da questão ${p.number}`} boxRef={(n) => { stmt.current = n; }} minH="6rem" />
      <ol className="space-y-2" role="radiogroup" aria-label="Alternativas (marque a correta)">
        {alts.map((a, idx) => (
          <li key={a.id} role="presentation" className="flex items-start gap-2">
            <button type="button" role="radio" aria-checked={correct === idx} aria-label={`Marcar alternativa ${"ABCDE"[idx]} como correta`} title="Marcar como correta"
              className={`mt-1 grid h-8 w-8 flex-none place-items-center rounded-full border text-xs font-bold ${correct === idx ? "border-[#0f9d8a] bg-[#e6f6f3] text-[#0f7a6b]" : "border-line text-ink-soft"}`} onClick={() => setCorrect(idx)}>{"ABCDE"[idx]}</button>
            <div className="min-w-0 flex-1"><Alt markup={a.markup} label={`Alternativa ${"ABCDE"[idx]}`} testId={`alt-${idx}`} ok={correct === idx} boxRef={(n) => { altEls.current[a.id] = n; }} />
            </div>
            <button type="button" className="link-btn mt-1 !text-[#B42318]" aria-label={`Remover alternativa ${"ABCDE"[idx]}`} disabled={alts.length <= 2} onClick={() => delAlt(idx)}>Remover</button>
          </li>))}
      </ol>
      <button type="button" className="link-btn" disabled={alts.length >= MAX_ALTS} onClick={addAlt}>+ Adicionar resposta</button>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3 text-sm">
        <div className="flex items-center gap-1" role="group" aria-label="Valor da questão">
          <button type="button" className="btn btn-ghost btn-sm" aria-label="Diminuir pontos" onClick={() => step(-1)}>−</button>
          <input aria-label="Pontos" className="input !w-16 text-center" inputMode="decimal" value={points} onChange={(e) => setPoints(e.target.value)} />
          <button type="button" className="btn btn-ghost btn-sm" aria-label="Aumentar pontos" onClick={() => step(1)}>+</button>
          <span className="hint ml-1">pontos</span>
        </div>
        <label className="flex items-center gap-2 font-normal"><input type="checkbox" checked={justify} onChange={(e) => setJustify(e.target.checked)} />Exigir justificativa</label>
      </div>
      <div>
        <button type="button" className="link-btn font-semibold" aria-expanded={showRes} onClick={() => setShowRes((v) => !v)}>Gabarito e resolução {showRes ? "▴" : "▾"}</button>
        {showRes && <div className="mt-2"><Box markup={p.resolution} label="Resolução comentada" boxRef={(n) => { res.current = n; }} minH="5rem" /><p className="hint mt-1">Só você vê a resolução; ela sai no gabarito do professor.</p></div>}
      </div>
      {erro && <p className="text-sm text-danger" role="alert">{erro}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn" disabled={busy} onClick={() => void save()}>{busy ? "Salvando…" : "Salvar questão"}</button>
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => router.push(`/app/provas/${p.assessmentId}`)}>Cancelar</button>
      </div>
    </div>);
}
