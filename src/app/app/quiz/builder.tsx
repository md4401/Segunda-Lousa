"use client";
import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import { Form, SubmitButton } from "@/components/form";
import { ehVF, IMAGEM_MAX, VF_OPCOES } from "@/lib/core/quiz-modos";
import { salvarQuizAction } from "./actions";

/** Caixa de texto que cresce com o conteúdo (também ao abrir um quiz salvo e ao redimensionar a tela). */
function Auto({ value, onChange, ...rest }: { value: string; onChange: (v: string) => void } & Omit<React.TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange">) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const ajusta = () => { const e = ref.current; if (e) { e.style.height = "auto"; e.style.height = `${e.scrollHeight}px`; } };
  useLayoutEffect(() => { ajusta(); }, [value]);
  useLayoutEffect(() => { window.addEventListener("resize", ajusta); return () => window.removeEventListener("resize", ajusta); }, []);
  return <textarea ref={ref} value={value} onChange={(e) => onChange(e.target.value)} {...rest} />;
}

type Tipo = "quiz" | "vf";
type P = { k: number; img: string | null; tipo: Tipo; texto: string; opcoes: string[]; certa: number; segundos: number };
const TEMPOS = [10, 20, 30, 45, 60, 90, 120];
const FORMA = ["▲", "◆", "●", "■"];
const COR = ["#1F4FE0", "#0E7A45", "#B45309", "#9333EA"];

/** Reduz a foto no navegador (até 800 px, JPEG) para caber no limite de uma imagem de pergunta. */
async function reduzir(f: File): Promise<string | null> {
  const bmp = await createImageBitmap(f).catch(() => null);
  if (!bmp) return null;
  for (const [lado, q] of [[800, 0.82], [640, 0.7], [480, 0.6]] as const) {
    const e = Math.min(1, lado / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas"); c.width = Math.round(bmp.width * e); c.height = Math.round(bmp.height * e);
    const x = c.getContext("2d"); if (!x) return null;
    x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(bmp, 0, 0, c.width, c.height);
    const d = c.toDataURL("image/jpeg", q);
    if (d.length <= IMAGEM_MAX) return d;
  }
  return null;
}

/**
 * Editor de quiz: lista de perguntas na lateral (tipo e cores das alternativas), a pergunta aberta no centro
 * com alternativas coloridas, e as ações Salvar, Baixar e Jogar no topo.
 */
export function QuizBuilder({ id, titulo = "", inicial = [], imagens = [] }: { id: string | null; titulo?: string; imagens?: (string | null)[]; inicial?: { texto: string; opcoes: string[]; certa: number; segundos: number }[] }) {
  const prox = useRef(1);
  const nova = (tipo: Tipo = "quiz"): P => ({ k: prox.current++, img: null, tipo, texto: "", opcoes: tipo === "vf" ? [...VF_OPCOES] : ["", "", "", ""], certa: 0, segundos: 20 });
  const [ps, setPs] = useState<P[]>(() => (inicial.length ? inicial.map((p, i) => ({ ...p, img: imagens[i] ?? null, k: prox.current++, tipo: ehVF(p) ? "vf" as Tipo : "quiz" as Tipo })) : [nova()]));
  const [foco, setFoco] = useState<number>(ps[0].k);
  const atual = ps.find((p) => p.k === foco) ?? ps[0];
  const idx = ps.indexOf(atual);
  const upd = (k: number, f: (p: P) => P) => setPs((a) => a.map((p) => (p.k === k ? f(p) : p)));
  const add = (tipo: Tipo) => { const n = nova(tipo); setPs((a) => [...a, n]); setFoco(n.k); setTimeout(() => document.getElementById(`q-${n.k}`)?.focus(), 30); };
  const dup = (k: number) => setPs((a) => { const i = a.findIndex((p) => p.k === k); const c = { ...a[i], k: prox.current++, opcoes: [...a[i].opcoes] }; setFoco(c.k); return [...a.slice(0, i + 1), c, ...a.slice(i + 1)]; });
  const del = (k: number) => setPs((a) => { if (a.length <= 1) return a; const i = a.findIndex((p) => p.k === k); const r = a.filter((p) => p.k !== k); setFoco(r[Math.min(i, r.length - 1)].k); return r; });
  const mover = (k: number, d: -1 | 1) => setPs((a) => { const i = a.findIndex((p) => p.k === k); const j = i + d; if (j < 0 || j >= a.length) return a; const c = [...a]; [c[i], c[j]] = [c[j], c[i]]; return c; });
  const trocaTipo = (k: number, tipo: Tipo) => upd(k, (x) => (x.tipo === tipo ? x : { ...x, tipo, opcoes: tipo === "vf" ? [...VF_OPCOES] : ["", "", "", ""], certa: 0 }));
  const limpa = (p: P) => { const m = p.opcoes.map((o, i) => ({ o, i })).filter((x) => x.o.trim() || x.i === p.certa); return { texto: p.texto, opcoes: m.map((x) => x.o), certa: m.findIndex((x) => x.i === p.certa), segundos: p.segundos }; };
  const json = JSON.stringify(ps.map(limpa));
  const imgsJson = JSON.stringify(ps.map((p) => p.img));
  const [erroImg, setErroImg] = useState("");
  async function escolherImagem(k: number, f: File | undefined) {
    if (!f) return; setErroImg("");
    const d = await reduzir(f);
    if (!d) { setErroImg("Não consegui usar essa imagem. Tente uma foto menor (JPG ou PNG)."); return; }
    upd(k, (x) => ({ ...x, img: d }));
  }
  return (
    <Form action={salvarQuizAction.bind(null, id)} toast className="qe">
      <input type="hidden" name="perguntas" value={json} />
      <input type="hidden" name="imagens" value={imgsJson} />
      <header className="qe-bar">
        <label htmlFor="title" className="sr-only">Nome do quiz</label>
        <input id="title" name="title" className="qe-titulo" defaultValue={titulo} placeholder="Nome do quiz" required maxLength={120} />
        <span className="qe-acts">
          {id && <a className="btn btn-ghost btn-sm" href={`/api/quiz/${id}/baixar`} download>Baixar</a>}
          <SubmitButton className="btn btn-sm">Salvar quiz</SubmitButton>
          {id && <Link className="btn btn-sm qe-jogar" href={`/app/quiz/${id}/jogar`} data-testid="iniciar-jogo">▶ Jogar</Link>}
        </span>
      </header>
      <p className="hint qe-sub">{ps.length} pergunta(s) · os alunos respondem pelo celular e ganham pontos pela rapidez.{id ? " Salve antes de jogar ou baixar." : ""}</p>
      <div className="qe-body">
        <nav className="qe-list" aria-label="Perguntas do quiz">
          {ps.map((p, i) => (
            <button key={p.k} type="button" className={`qe-item ${p.k === atual.k ? "on" : ""}`} onClick={() => setFoco(p.k)} data-testid="pergunta-item" aria-current={p.k === atual.k ? "true" : undefined} aria-label={`Ir para a pergunta ${i + 1}`}>
              <span className="qe-item-top"><b>{i + 1}</b> {p.tipo === "vf" ? "Verdadeiro/Falso" : "Quiz"}</span>
              <span className="qe-item-txt">{p.texto.trim() || "Pergunta sem texto"}</span>
              <span className="qe-bars" aria-hidden>{p.opcoes.map((_, oi) => <i key={oi} style={{ background: p.tipo === "vf" ? (oi === 0 ? COR[0] : "#D14343") : COR[oi] }} />)}</span>
            </button>))}
          <button type="button" className="qe-add" onClick={() => add("quiz")} data-testid="add-pergunta">＋ Adicionar pergunta</button>
          <button type="button" className="qe-add" onClick={() => add("vf")} data-testid="add-vf">＋ Verdadeiro ou falso</button>
        </nav>
        <section className="qe-main" data-testid="pergunta" key={atual.k}>
          <div className="qe-tipo" role="group" aria-label="Tipo da pergunta">
            <button type="button" aria-pressed={atual.tipo === "quiz"} onClick={() => trocaTipo(atual.k, "quiz")}>Múltipla escolha</button>
            <button type="button" aria-pressed={atual.tipo === "vf"} onClick={() => trocaTipo(atual.k, "vf")}>Verdadeiro ou falso</button>
          </div>
          <div className="qb-top"><span className="qb-num">{idx + 1}</span>
            <label className="sr-only" htmlFor={`q-${atual.k}`}>Pergunta {idx + 1}</label>
            <Auto id={`q-${atual.k}`} className="qb-enun" rows={1} value={atual.texto} maxLength={300} placeholder={atual.tipo === "vf" ? "Escreva a afirmação" : "Pergunta"} onChange={(v) => upd(atual.k, (x) => ({ ...x, texto: v }))} /></div>
          <div className="qe-img">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {atual.img && <img src={atual.img} alt={`Imagem da pergunta ${idx + 1}`} />}
            <span className="flex gap-2">
              <label className="qe-img-btn">🖼 {atual.img ? "Trocar imagem" : "Adicionar imagem"}<input type="file" accept="image/*" className="sr-only" aria-label={`Imagem da pergunta ${idx + 1}`} onChange={(e) => { void escolherImagem(atual.k, e.target.files?.[0]); e.target.value = ""; }} /></label>
              {atual.img && <button type="button" className="qe-img-btn" onClick={() => upd(atual.k, (x) => ({ ...x, img: null }))}>Remover imagem</button>}
            </span>
            {erroImg && <p className="err text-sm" role="alert">{erroImg}</p>}
          </div>
          <ul className={`qe-opts ${atual.tipo}`} role="radiogroup" aria-label={`Opções da pergunta ${idx + 1}`}>
            {atual.opcoes.map((o, oi) => {
              const cor = atual.tipo === "vf" ? (oi === 0 ? COR[0] : "#D14343") : COR[oi];
              const certa = atual.certa === oi;
              return (
                <li key={oi} className={certa ? "certa" : ""} style={{ background: cor }}>
                  <span className="qe-forma" aria-hidden>{atual.tipo === "vf" ? (oi === 0 ? "✓" : "✗") : FORMA[oi]}</span>
                  {atual.tipo === "vf"
                    ? <span className="qe-op-fixa">{o}</span>
                    : <input className="qe-op" value={o} maxLength={120} placeholder={`Opção ${oi + 1}${oi >= 2 ? " (opcional)" : ""}`} aria-label={`Texto da opção ${oi + 1} da pergunta ${idx + 1}`} onChange={(e) => upd(atual.k, (x) => ({ ...x, opcoes: x.opcoes.map((y, yi) => (yi === oi ? e.target.value : y)) }))} />}
                  <button type="button" className="qe-radio" role="radio" aria-checked={certa} aria-label={certa ? `Opção ${oi + 1} é a certa` : `Marcar opção ${oi + 1} como certa`} title="Marcar como certa" onClick={() => upd(atual.k, (x) => ({ ...x, certa: oi }))}>{certa ? "✓" : ""}</button>
                </li>);
            })}
          </ul>
          <p className="hint">{atual.tipo === "vf" ? "Toque no círculo da alternativa correta." : "Toque no círculo para marcar a resposta certa. Deixe em branco as opções que não for usar."}</p>
          <div className="qb-foot">
            <label className="qb-tempo">Tempo <select value={atual.segundos} onChange={(e) => upd(atual.k, (x) => ({ ...x, segundos: Number(e.target.value) }))}>{TEMPOS.map((t) => <option key={t} value={t}>{t} s</option>)}</select></label>
            <span className="qb-acts">
              <button type="button" onClick={() => mover(atual.k, -1)} disabled={idx === 0} aria-label={`Subir pergunta ${idx + 1}`} title="Subir">↑</button>
              <button type="button" onClick={() => mover(atual.k, 1)} disabled={idx === ps.length - 1} aria-label={`Descer pergunta ${idx + 1}`} title="Descer">↓</button>
              <button type="button" onClick={() => dup(atual.k)} aria-label={`Duplicar pergunta ${idx + 1}`} title="Duplicar">⧉</button>
              <button type="button" onClick={() => del(atual.k)} disabled={ps.length === 1} aria-label={`Excluir pergunta ${idx + 1}`} title="Excluir">🗑</button>
            </span>
          </div>
        </section>
      </div>
      <p className="hint"><Link className="link-btn" href="/app/assistente?novo=quiz">Prefere que a GizIA escreva?</Link></p>
    </Form>
  );
}
