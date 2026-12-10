"use client";
import { useState } from "react";
import { Form, SubmitButton } from "@/components/form";
import { gerarQuizAction } from "../../actions";
import { DIFICULDADES, IDIOMAS, QUANTIDADES } from "@/lib/core/quiz-gerar";
import { GRADES } from "@/lib/taxonomy";

const EXEMPLO = { tema: "Elementos do Cubismo e as obras de Tarsila do Amaral", contexto: "Alunos muito visuais, que gostam de atividades práticas. Estamos estudando as vanguardas europeias e a Semana de Arte Moderna de 1922.", serie: "9", dificuldade: "medio", quantidade: 8 };

export function GerarForm() {
  const [tema, setTema] = useState(""); const [contexto, setContexto] = useState(""); const [serie, setSerie] = useState("9");
  const [dif, setDif] = useState("medio"); const [qtd, setQtd] = useState<number>(8);
  const exemplo = () => { setTema(EXEMPLO.tema); setContexto(EXEMPLO.contexto); setSerie(EXEMPLO.serie); setDif(EXEMPLO.dificuldade); setQtd(EXEMPLO.quantidade); };
  return (
    <Form action={gerarQuizAction} toast className="card qgen-form">
      <div className="flex justify-end"><button type="button" className="link-btn" onClick={exemplo}>Preencher exemplo</button></div>
      <div className="field"><label htmlFor="tema">Tema <span aria-hidden>*</span></label>
        <input id="tema" name="tema" className="input" value={tema} onChange={(e) => setTema(e.target.value)} placeholder="Ex.: Sistema Solar" maxLength={200} required /></div>
      <div className="field"><label htmlFor="serie">Ano/série <span aria-hidden>*</span></label>
        <select id="serie" name="serie" className="input" value={serie} onChange={(e) => setSerie(e.target.value)}>{GRADES.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}</select></div>
      <div className="field"><label htmlFor="dificuldade">Dificuldade <span className="hint">opcional</span></label>
        <select id="dificuldade" name="dificuldade" className="input" value={dif} onChange={(e) => setDif(e.target.value)}>{DIFICULDADES.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}</select></div>
      <fieldset className="field"><legend>Quantidade de perguntas <span className="hint">opcional</span></legend>
        <input type="hidden" name="quantidade" value={qtd} />
        <div className="qgen-chips" role="radiogroup" aria-label="Quantidade de perguntas">{QUANTIDADES.map((n) => <button key={n} type="button" role="radio" aria-checked={qtd === n} className={qtd === n ? "on" : ""} onClick={() => setQtd(n)}>{n}</button>)}</div></fieldset>
      <div className="field"><label htmlFor="contexto">Contexto <span className="hint">opcional</span></label>
        <textarea id="contexto" name="contexto" className="input" rows={3} value={contexto} onChange={(e) => setContexto(e.target.value)} maxLength={600} placeholder="Ex.: focar em planetas rochosos e suas características" /></div>
      <div className="field"><label htmlFor="idioma">Idioma do material <span className="hint">opcional</span></label>
        <select id="idioma" name="idioma" className="input" defaultValue={IDIOMAS[0]}>{IDIOMAS.map((i) => <option key={i}>{i}</option>)}</select></div>
      <div className="field"><label htmlFor="anexo">Anexar arquivo como conteúdo extra <span className="hint">opcional · PDF, Word, texto ou foto, até 4 MB</span></label>
        <input id="anexo" name="anexo" type="file" className="input" accept=".pdf,.docx,.txt,.md,image/*" /></div>
      <p className="hint">O quiz é escrito pela IA e pode conter imprecisões. Revise as perguntas e as respostas certas antes de jogar.</p>
      <SubmitButton pendingLabel="A GizIA está escrevendo o quiz… (até 1 minuto)">✦ Gerar quiz</SubmitButton>
    </Form>
  );
}
