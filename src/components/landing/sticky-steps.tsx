"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

const STEPS = [
  { title: "Diga o que a turma estudou", text: "Cole suas anotações, envie o PDF ou o DOCX da apostila, ou use o diário da turma. Você confirma o que vai cair, o que já é pré-requisito e o que ainda não ensinou." },
  { title: "Revise um rascunho explicado", text: "A Segunda Lousa monta a prova com questões reais de vestibulares e provas públicas e diz por que escolheu cada uma. Troque, fixe, reordene e acompanhe o mapa de conteúdos, pontos e tempo." },
  { title: "Imprima no padrão da escola", text: "A folha do aluno sai com o cabeçalho da escola e sem gabarito. O gabarito do professor vai em outro arquivo, com fonte e referência de cada item." },
  { title: "Corrija e decida a próxima aula", text: "Lance respostas pela grade, pela planilha ou por foto do cartão. A nota aparece com a fórmula usada e o acerto por conteúdo indica o que retomar." },
];

function Mock({ i }: { i: number }) {
  if (i === 0) return (
    <div className="space-y-2.5">
      {[["Vai cair", "Porcentagem simples · Descontos sucessivos", "bg-brand text-white"], ["É pré-requisito", "Frações · Decimais", "bg-brand-tint text-brand-dark"], ["Ainda não ensinei", "Juros compostos", "bg-[#FDECEA] text-danger"], ["Preciso confirmar", "Leitura de gráficos", "bg-amber-tint text-amber"]].map(([k, v, c]) => (
        <div key={k} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white p-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${c}`}>{k}</span><span className="text-right text-sm">{v}</span></div>))}
    </div>);
  if (i === 1) return (
    <div className="grid grid-cols-[1fr_120px] gap-3">
      <div className="space-y-2">{["Desconto simples em camisa", "Dois descontos de 10%", "Aumento e desconto de 20%"].map((t, k) => <div key={t} className="rounded-xl border border-line bg-white p-3 text-sm"><span className="mono text-xs text-ink-soft">Q0{k + 1}</span> {t}<div className="mt-1 text-xs font-semibold text-brand">Trocar · Fixar · Ver fonte</div></div>)}</div>
      <div className="rounded-xl bg-brand-tint p-3 text-xs"><p className="font-bold text-brand-dark">Mapa</p><p className="mt-1">3 × porcentagem</p><p>2 × descontos</p><p className="mt-2 font-semibold">35 min</p><p>10 pontos</p></div>
    </div>);
  if (i === 2) return (
    <div className="relative h-60">
      <div className="absolute left-0 top-2 w-[62%] rotate-[-3deg] rounded-lg border border-line bg-white p-4 shadow-xl"><p className="text-[10px] font-bold">COLÉGIO EXEMPLO</p><p className="text-[10px] text-ink-soft">Aluno(a): ____________ Turma: 9º B</p><div className="mt-3 space-y-1.5">{[1, 2, 3, 4].map((k) => <div key={k} className="h-1.5 rounded bg-[#E3E9F6]" style={{ width: `${90 - k * 9}%` }} />)}</div><p className="mt-3 text-[10px] text-ink-soft">Folha do aluno · sem gabarito</p></div>
      <div className="absolute right-0 top-10 w-[50%] rotate-[4deg] rounded-lg border border-brand/30 bg-white p-4 shadow-xl"><p className="text-[10px] font-bold text-brand-dark">GABARITO · PROFESSOR</p>{["1 · B", "2 · B", "3 · D", "4 · C"].map((g) => <p key={g} className="mono mt-1 text-xs">{g}</p>)}</div>
    </div>);
  return (
    <div className="space-y-3">
      <div className="flex gap-2">{["A", "B", "C", "D", "E"].map((L) => <span key={L} className="bubble" data-on={L === "B"}>{L}</span>)}</div>
      <div className="rounded-xl border border-line bg-white p-3"><p className="text-xs text-ink-soft">Média de Davi</p><p className="mono mt-1 text-sm">7,50 × 0,60 + 9,00 × 0,40 = <strong className="text-brand-dark">8,10</strong></p></div>
      <div className="rounded-xl border border-line bg-white p-3 text-sm"><p className="text-xs text-ink-soft">Merece atenção</p><p>Descontos sucessivos · <strong className="text-danger">43% de acerto</strong></p></div>
    </div>);
}

const LINE_X = 14; // eixo do traço dentro da coluna da caneta (px)

/** Traço ondulado desenhado com a altura real da lista. */
function tracado(h: number) {
  let d = `M ${LINE_X} 0`;
  for (let y = 6; y <= h; y += 6) d += ` L ${(LINE_X + 4.5 * Math.sin(y / 34) + 2 * Math.sin(y / 11)).toFixed(1)} ${y}`;
  return d;
}

/** Etapas com painel fixo (sticky) que acompanha a rolagem (scroll linked) e uma caneta de quadro branco que desce traçando a linha; cada etapa aparece quando a caneta passa. */
export function StickySteps() {
  const [active, setActive] = useState(0);
  const [alt, setAlt] = useState(0);
  const [pen, setPen] = useState(false);
  const refs = useRef<(HTMLElement | null)[]>([]);
  const lista = useRef<HTMLOListElement>(null);
  const trilha = useRef<SVGPathElement>(null);
  const caneta = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const io = new IntersectionObserver((es) => {
      for (const e of es) if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.i));
    }, { rootMargin: "-45% 0px -45% 0px" });
    refs.current.forEach((r) => r && io.observe(r));
    return () => io.disconnect();
  }, []);
  // Ativa o modo caneta só com JS e sem "reduzir movimento"; sem isso tudo fica visível e o traço completo.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const f = () => setPen(!mq.matches);
    f(); mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  useLayoutEffect(() => {
    const ol = lista.current; if (!ol) return;
    const medir = () => setAlt(ol.offsetHeight);
    medir();
    const ro = new ResizeObserver(medir); ro.observe(ol);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    const ol = lista.current, path = trilha.current, cn = caneta.current;
    if (!ol || !path || !cn || !pen || !alt) return;
    const total = path.getTotalLength();
    path.style.strokeDasharray = String(total);
    let raf = 0;
    const tick = () => {
      raf = 0;
      const r = ol.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (innerHeight * 0.55 - r.top) / r.height));
      path.style.strokeDashoffset = String(total * (1 - p));
      const pt = path.getPointAtLength(total * p);
      cn.style.transform = `translate(${pt.x}px, ${pt.y}px)`;
      cn.style.opacity = innerHeight * 0.55 < r.top || (innerHeight * 0.55 > r.bottom + 160) ? "0" : "1";
      const penY = innerHeight * 0.55 - r.top;
      refs.current.forEach((li) => { if (li) li.dataset.in = penY >= li.offsetTop + 8 ? "1" : "0"; });
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(tick); };
    tick();
    addEventListener("scroll", on, { passive: true }); addEventListener("resize", on);
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); if (raf) cancelAnimationFrame(raf); };
  }, [pen, alt]);
  return (
    <div className="grid gap-6 md:grid-cols-2 md:gap-16">
      <div className="hidden md:block">
        <div className="sticky top-28">
          <div className="glass glass-strong p-6">
            <div className="mb-4 flex items-center gap-2" aria-hidden>{STEPS.map((_, k) => <span key={k} className="bubble" data-on={k <= active}>{k + 1}</span>)}</div>
            <div key={active} className="animate-[toast-in_.45s_var(--ease-out)]"><Mock i={active} /></div>
          </div>
        </div>
      </div>
      <div className="relative">
        <svg aria-hidden className="pointer-events-none absolute left-0 top-0 overflow-visible" width={LINE_X * 2} height={alt || 1} viewBox={`0 0 ${LINE_X * 2} ${alt || 1}`}>
          <path d={tracado(alt)} fill="none" stroke="#C9D6F2" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 7" />
          <path ref={trilha} d={tracado(alt)} fill="none" stroke="var(--color-brand)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        {pen && (
          <span ref={caneta} aria-hidden className="pointer-events-none absolute left-0 top-0 z-10 opacity-0 transition-opacity duration-300">
            <svg width="34" height="34" viewBox="0 0 34 34" className="-translate-x-[3px] -translate-y-[31px] drop-shadow-md">
              <g transform="rotate(35 3 31)"><rect x="-1" y="9" width="8" height="19" rx="2.5" fill="#fff" stroke="#0A1A3F" strokeWidth="1.6" /><rect x="-1" y="9" width="8" height="5" rx="2" fill="var(--color-brand)" stroke="#0A1A3F" strokeWidth="1.6" /><path d="M0 28h6l-3 5z" fill="#0A1A3F" /></g>
            </svg>
          </span>)}
        <ol ref={lista} className={`space-y-5 pl-10 md:space-y-0 ${pen ? "pen-on" : ""}`}>
          {STEPS.map((s, i) => (
            <li key={s.title} ref={(el) => { refs.current[i] = el; }} data-i={i} className="step-li md:flex md:min-h-[62vh] md:items-center">
              <div className={`border-l-4 border-transparent pl-5 transition-colors duration-500 ${i === active ? "md:border-brand" : "md:border-line"}`}>
                <span className="mono text-sm text-brand">Etapa {i + 1} de 4</span>
                <h3 className="display mt-2 text-2xl leading-tight md:text-4xl">{s.title}</h3>
                <p className="mt-2 max-w-md text-base text-ink-soft md:mt-3 md:text-lg">{s.text}</p>
              </div>
            </li>))}
        </ol>
      </div>
    </div>
  );
}
