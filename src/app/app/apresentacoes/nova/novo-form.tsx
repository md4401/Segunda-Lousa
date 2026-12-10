"use client";
import { useState } from "react";
import { Form, SubmitButton } from "@/components/form";
import { SlideView } from "@/components/apresentacao/slide-view";
import { GRADES, SUBJECTS } from "@/lib/taxonomy";
import { TEMAS_DECK, type Deck } from "@/lib/core/deck";
import { criarApresentacaoAction } from "../actions";

const DURACOES = [30, 50, 100];
const DENSIDADES = [
  { id: "minimo", nome: "Mínimo", dica: "Poucas palavras por slide" },
  { id: "padrao", nome: "Padrão", dica: "Equilíbrio entre texto e respiro" },
  { id: "detalhado", nome: "Detalhado", dica: "Mais explicação na tela" },
];
const EXEMPLO = { disciplina: "arte", ano: "9", assunto: "O Renascimento e a arte na Europa", minutos: 50, detalhes: "Apresentar as principais características artísticas do Renascimento, destacando Leonardo da Vinci e Michelangelo, e incluir um momento para análise de obras em grupo." };

const amostra = (tema: string): Deck => ({ titulo: "Um grande título vem aqui", subtitulo: "Um subtítulo para complementar", tema, slides: [] });

export function NovoForm({ disponivel }: { disponivel: boolean }) {
  const [disciplina, setDisciplina] = useState("");
  const [ano, setAno] = useState("9");
  const [assunto, setAssunto] = useState("");
  const [minutos, setMinutos] = useState(50);
  const [personalizado, setPersonalizado] = useState(false);
  const [densidade, setDensidade] = useState("padrao");
  const [bncc, setBncc] = useState<string[]>([]);
  const [novaBncc, setNovaBncc] = useState("");
  const [detalhes, setDetalhes] = useState("");
  const [tema, setTema] = useState("auto");
  const addBncc = () => { const v = novaBncc.trim(); if (v && !bncc.includes(v) && bncc.length < 12) setBncc([...bncc, v]); setNovaBncc(""); };
  const exemplo = () => { setDisciplina(EXEMPLO.disciplina); setAno(EXEMPLO.ano); setAssunto(EXEMPLO.assunto); setMinutos(EXEMPLO.minutos); setPersonalizado(false); setDetalhes(EXEMPLO.detalhes); };

  return (
    <Form action={criarApresentacaoAction} className="card space-y-5">
      {!disponivel && <p className="card-amber text-sm">A GizIA ainda não foi ativada nesta instalação, por isso não dá para gerar apresentações agora.</p>}
      <div className="flex justify-end"><button type="button" className="link-btn" onClick={exemplo}>Preencher exemplo</button></div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="field"><label htmlFor="disciplina">Disciplina <span className="text-danger">*</span></label>
          <select id="disciplina" name="disciplina" className="input" value={disciplina} onChange={(e) => setDisciplina(e.target.value)} required>
            <option value="" disabled>Selecione</option>{SUBJECTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}</select></div>
        <div className="field"><label htmlFor="ano">Ano escolar <span className="text-danger">*</span></label>
          <select id="ano" name="ano" className="input" value={ano} onChange={(e) => setAno(e.target.value)}>{GRADES.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}</select></div>
      </div>

      <div className="field"><label htmlFor="assunto">Assunto <span className="text-danger">*</span></label>
        <input id="assunto" name="assunto" className="input" maxLength={200} placeholder="Ex.: Ciclo de vida das plantas" value={assunto} onChange={(e) => setAssunto(e.target.value)} required /></div>

      <fieldset className="field"><legend className="mb-1 text-sm font-medium">Duração da aula <span className="text-danger">*</span></legend>
        <div className="flex flex-wrap items-center gap-2">
          {DURACOES.map((m) => <button key={m} type="button" className={`chip ${!personalizado && minutos === m ? "chip-on" : ""}`} aria-pressed={!personalizado && minutos === m} onClick={() => { setMinutos(m); setPersonalizado(false); }}>{m} minutos</button>)}
          <button type="button" className={`chip ${personalizado ? "chip-on" : ""}`} aria-pressed={personalizado} onClick={() => setPersonalizado(true)}>Personalizado</button>
          {personalizado && <label className="flex items-center gap-1.5 text-sm font-normal"><input type="number" min={10} max={240} className="input !w-24" value={minutos} onChange={(e) => setMinutos(Number(e.target.value))} aria-label="Minutos" /> min</label>}
        </div>
        <input type="hidden" name="minutos" value={minutos} />
        <span className="hint">Define quantos slides: cerca de um a cada 5 minutos.</span></fieldset>

      <fieldset className="field"><legend className="mb-1 text-sm font-medium">Densidade do texto <span className="text-danger">*</span></legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {DENSIDADES.map((d, k) => (
            <label key={d.id} className={`dens ${densidade === d.id ? "dens-on" : ""}`}>
              <input type="radio" name="densidade" value={d.id} checked={densidade === d.id} onChange={() => setDensidade(d.id)} className="sr-only" />
              <span aria-hidden className="dens-art">{Array.from({ length: k + 2 }, (_, j) => <i key={j} style={{ width: `${100 - j * 12}%` }} />)}</span>
              <b>{d.nome}</b><small>{d.dica}</small>
            </label>))}
        </div></fieldset>

      <div className="field"><label htmlFor="bncc-in">Habilidades da BNCC <span className="muted font-normal">(opcional)</span></label>
        <div className="flex gap-2">
          <input id="bncc-in" className="input" value={novaBncc} placeholder="Código ou habilidade (ex.: EF04MA05)" maxLength={200} onChange={(e) => setNovaBncc(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addBncc(); } }} />
          <button type="button" className="btn btn-ghost" onClick={addBncc}>Adicionar</button></div>
        {bncc.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{bncc.map((b) => (
          <span key={b} className="chip chip-on !cursor-default">{b}<button type="button" aria-label={`Remover ${b}`} className="ml-1.5" onClick={() => setBncc(bncc.filter((x) => x !== b))}>×</button><input type="hidden" name="bncc" value={b} /></span>))}</div>}</div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="field"><label htmlFor="idioma">Idioma do material</label>
          <select id="idioma" name="idioma" className="input" defaultValue="Português do Brasil"><option>Português do Brasil</option><option>English</option><option>Español</option></select></div>
      </div>

      <div className="field"><label htmlFor="detalhes">Detalhes adicionais <span className="muted font-normal">(opcional)</span></label>
        <textarea id="detalhes" name="detalhes" className="input" style={{ minHeight: 90 }} maxLength={1500} placeholder="Ex.: introduza o conceito e inclua perguntas para discussão em sala." value={detalhes} onChange={(e) => setDetalhes(e.target.value)} /></div>

      <fieldset className="field"><legend className="mb-2 text-sm font-medium">Tema visual</legend>
        <input type="hidden" name="tema" value={tema} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <button type="button" className={`tema ${tema === "auto" ? "tema-on" : ""}`} aria-pressed={tema === "auto"} onClick={() => setTema("auto")}>
            <span className="tema-auto" aria-hidden>✦</span><b>Escolher pela GizIA</b><small>combina com o assunto</small></button>
          {TEMAS_DECK.map((t) => (
            <button key={t.id} type="button" className={`tema ${tema === t.id ? "tema-on" : ""}`} aria-pressed={tema === t.id} onClick={() => setTema(t.id)}>
              <span className="tema-prev"><SlideView deck={amostra(t.id)} indice={0} /></span><b>{t.nome}</b></button>))}
        </div></fieldset>

      <div className="field"><label htmlFor="anexo">Anexar arquivo como conteúdo extra <span className="muted font-normal">(opcional)</span></label>
        <input id="anexo" name="anexo" type="file" className="input" accept=".pdf,.docx,.txt,.md" />
        <span className="hint">PDF, Word ou texto, até 4 MB. A GizIA usa o conteúdo como base dos slides.</span></div>

      <p className="hint">A GizIA pode errar: confira datas, nomes e citações antes de apresentar.</p>
      {disponivel && <SubmitButton className="btn btn-lg w-full" pendingLabel="Preparando…">✦ Gerar apresentação</SubmitButton>}
    </Form>
  );
}
