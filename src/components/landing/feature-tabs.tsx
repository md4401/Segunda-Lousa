"use client";
import { useState } from "react";

const TABS = [
  { id: "prova", label: "Prova", icon: "▤", title: "Monte a prova com questões reais", text: "Digite o assunto do seu jeito, a série e a disciplina. A busca entende “funções do 2º grau” ou “cinemática” e você escolhe o que entra.", bullets: ["Banca, edição, caderno e gabarito oficial em cada item", "Lista A/B com ordem embaralhada para reduzir cola", "Exporte em PDF e, nos planos pagos, em Word"], art: "search" },
  { id: "correcao", label: "Correção", icon: "◉", title: "Cartão-resposta e discursivas por foto", text: "Fotografe pelo celular. Leituras duvidosas ficam ao lado da imagem para você confirmar; nada entra na nota sozinho.", bullets: ["Leitura de cartão-resposta pela câmera", "A GizIA transcreve a letra do aluno e sugere nota pelo seu critério", "Você decide a nota final, sempre"], art: "bubbles" },
  { id: "notas", label: "Notas", icon: "∑", title: "Média com a fórmula à vista", text: "Pesos, ausências, recuperação e arredondamento seguem a regra da escola. Zero, falta e pendente nunca se confundem.", bullets: ["Regra de nota cadastrada uma vez pela coordenação", "Chamada e frequência junto das notas", "Diário e relatório no modelo da escola"], art: "formula" },
  { id: "gizia", label: "GizIA", icon: "✦", title: "Uma assistente que te entrevista antes de criar", text: "Peça prova, plano de aula, apresentação em PowerPoint ou quiz. Ela pergunta o que falta, cria e você ajusta.", bullets: ["Anexe PDF, DOCX ou foto como material-base", "Enxerga só os seus dados", "Por padrão, só escolhe e explica questões reais"], art: "chat" },
  { id: "turma", label: "Turma", icon: "▲", title: "Da correção para a próxima aula", text: "O acerto por conteúdo aponta o que retomar, e a turma acompanha por um endereço fixo, sem login.", bullets: ["Acerto por conteúdo e alunos em risco", "Matéria da semana num link, sem dados de aluno", "Quiz ao vivo pelo celular, estilo Kahoot"], art: "bars" },
] as const;

function Art({ kind }: { kind: string }) {
  const box = "grid min-h-40 place-items-center md:min-h-64 rounded-2xl bg-gradient-to-br from-brand-tint to-white p-6 ring-1 ring-line";
  if (kind === "bubbles") return <div className={box}><div className="grid grid-cols-5 gap-2">{Array.from({ length: 20 }, (_, k) => <span key={k} className="bubble" style={{ width: 28, height: 28 }} data-on={[1, 7, 13, 19].includes(k)} />)}</div></div>;
  if (kind === "formula") return <div className={box}><div className="text-center"><p className="mono text-lg">7,5 × 0,6 + 9 × 0,4</p><p className="display mt-2 text-6xl font-extrabold text-brand-dark">= 8,1</p></div></div>;
  if (kind === "bars") return <div className={`${box} items-end`}><div className="flex h-40 items-end gap-3">{[70, 43, 85, 58, 36, 90].map((h, k) => <span key={k} className={`w-9 rounded-t-lg ${h < 60 ? "bg-[#F0A79E]" : "bg-brand"}`} style={{ height: `${h}%` }} />)}</div></div>;
  if (kind === "search") return <div className={`${box} content-center`}><div className="space-y-3"><span className="block rounded-full bg-white px-5 py-2 text-sm shadow">🔍 funções do 2º grau · 9º ano</span>{["Fuvest 2019 · Questão 12", "Uerj 2025 · Questão 7", "Comvest 2021 · Questão 30"].map((t) => <span key={t} className="block rounded-xl bg-white px-4 py-2 text-xs text-ink-soft shadow">{t}</span>)}</div></div>;
  return <div className={box}><div className="w-full max-w-xs space-y-3"><span className="block max-w-[80%] rounded-2xl rounded-bl-sm bg-white px-4 py-2 text-sm shadow">Qual conteúdo a turma estudou?</span><span className="ml-auto block max-w-[80%] rounded-2xl rounded-br-sm bg-brand px-4 py-2 text-sm text-white">Equações do 2º grau, 9º ano.</span><span className="block max-w-[80%] rounded-2xl rounded-bl-sm bg-white px-4 py-2 text-sm shadow">Quantas questões, e com qual peso?</span></div></div>;
}

export function FeatureTabs() {
  const [i, setI] = useState(0);
  const t = TABS[i];
  return (
    <div>
      <div role="tablist" aria-label="Recursos" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:justify-center md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden">
        {TABS.map((x, k) => (
          <button key={x.id} role="tab" id={`tab-${x.id}`} aria-selected={k === i} aria-controls={`panel-${x.id}`} type="button" onClick={() => setI(k)}
            className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${k === i ? "border-brand bg-brand text-white shadow" : "border-line bg-white/70 text-ink hover:border-brand hover:text-brand-dark"}`}>
            <span aria-hidden>{x.icon}</span>{x.label}
          </button>))}
      </div>
      <div role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`} key={t.id} className="mt-8 grid items-center gap-6 md:mt-10 md:grid-cols-2 md:gap-10">
        <div>
          <span aria-hidden className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-brand-tint text-2xl text-brand">{t.icon}</span>
          <h3 className="display text-2xl md:text-3xl">{t.title}</h3>
          <p className="mt-3 text-ink-soft">{t.text}</p>
          <ul className="mt-5 space-y-3 text-sm font-medium">
            {t.bullets.map((b) => <li key={b} className="flex items-start gap-3"><span aria-hidden className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border border-brand/50 text-[11px] text-brand">✓</span>{b}</li>)}
          </ul>
        </div>
        <Art kind={t.art} />
      </div>
    </div>
  );
}
