"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

const STEPS = [
  { title: "Diga o que a turma estudou", text: "Cole suas anotações, envie o PDF ou o DOCX da apostila, ou use o diário da turma. Você confirma o que vai cair, o que já é pré-requisito e o que ainda não ensinou." },
  { title: "Revise um rascunho explicado", text: "A Segunda Lousa monta a prova com questões reais de vestibulares e provas públicas e diz por que escolheu cada uma. Troque, fixe, reordene e acompanhe o mapa de conteúdos, pontos e tempo." },
  { title: "Imprima no padrão da escola", text: "A folha do aluno sai com o cabeçalho da escola e sem gabarito. O gabarito do professor vai em outro arquivo, com fonte e referência de cada item." },
  { title: "Corrija e decida a próxima aula", text: "Lance respostas pela grade, pela planilha ou por foto do cartão. A nota aparece com a fórmula usada e o acerto por conteúdo indica o que retomar." },
];

const Dot = ({ c }: { c: string }) => <i aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: c }} />;

function Mock({ i }: { i: number }) {
  if (i === 0) return (
    <div className="space-y-3">
      <div className="rounded-xl border border-dashed border-brand/40 bg-brand-tint/50 p-3">
        <p className="text-xs text-ink-soft">Cole suas anotações ou envie a apostila</p>
        <div className="mt-2 flex flex-wrap gap-2"><span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold">📄 apostila-9ano.pdf</span><span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold">📓 diário da turma</span></div>
      </div>
      <p className="mono text-[11px] uppercase tracking-wider text-ink-soft">A GizIA separou o conteúdo</p>
      {[["Vai cair", "#1F4FE0", "Porcentagem simples · Descontos sucessivos", "bg-brand text-white"], ["É pré-requisito", "#4B5B7A", "Frações · Decimais", "bg-brand-tint text-brand-dark"], ["Ainda não ensinei", "#B42318", "Juros compostos", "bg-[#FDECEA] text-danger"], ["Preciso confirmar", "#8A5300", "Leitura de gráficos", "bg-amber-tint text-amber"]].map(([k, c, v, cl]) => (
        <div key={k} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white px-3 py-2.5"><span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${cl}`}><Dot c={c} />{k}</span><span className="text-right text-sm">{v}</span></div>))}
    </div>);
  if (i === 1) return (
    <div className="grid gap-3 sm:grid-cols-[1fr_9rem]">
      <div className="space-y-2.5">{[["Desconto simples em camisa", "Fuvest 2019 · Q12", "Cobre porcentagem simples, ponto que você marcou."], ["Dois descontos de 10%", "Uerj 2025 · Q7", "Descontos sucessivos, nível médio."], ["Aumento e desconto de 20%", "Comvest 2021 · Q30", "Mostra o erro comum de somar percentuais."]].map(([t, f, why], k) => (
        <div key={t} className="rounded-xl border border-line bg-white p-3">
          <div className="flex items-start gap-2.5"><span className="mono grid h-6 w-6 shrink-0 place-items-center rounded-md bg-brand text-[11px] font-bold text-white">{k + 1}</span><div className="min-w-0 flex-1"><p className="text-sm font-semibold leading-snug">{t}</p><p className="mono text-[11px] text-ink-soft">{f}</p></div><div className="hidden shrink-0 gap-1 text-[10px] font-semibold sm:flex">{["Trocar", "Fixar"].map((x) => <span key={x} className="rounded-full border border-line px-2 py-0.5 text-brand">{x}</span>)}</div></div>
          <p className="mt-2 text-xs text-brand-dark">✦ {why}</p>
        </div>))}</div>
      <div className="rounded-xl bg-brand-tint p-3 text-xs">
        <p className="font-bold text-brand-dark">Mapa da prova</p>
        <div className="mt-2 space-y-2">{[["Porcentagem", 60], ["Descontos", 40]].map(([l, w]) => <div key={l as string}><p className="flex justify-between"><span>{l}</span><b>{w}%</b></p><div className="mt-1 h-1.5 rounded bg-white"><div className="h-full rounded bg-brand" style={{ width: `${w}%` }} /></div></div>)}</div>
        <div className="mt-3 grid grid-cols-2 gap-2 border-t border-brand/15 pt-3 text-center sm:grid-cols-1 sm:text-left"><p><b className="display block text-lg">35 min</b>tempo</p><p><b className="display block text-lg">10 pts</b>valor</p></div>
      </div>
    </div>);
  if (i === 2) return (
    <div className="space-y-3">
      <div className="relative h-56">
        <div className="absolute left-0 top-1 w-[60%] rotate-[-3deg] rounded-lg border border-line bg-white p-3.5 shadow-xl"><p className="text-[10px] font-bold">COLÉGIO EXEMPLO</p><p className="text-[10px] text-ink-soft">Aluno(a): ____________ · 9º B</p><p className="mt-2 text-[10px] font-bold">Prova A · Matemática</p><div className="mt-2 space-y-1.5">{[92, 80, 86, 60].map((w, k) => <div key={k} className="h-1.5 rounded bg-[#E3E9F6]" style={{ width: `${w}%` }} />)}</div><p className="mt-3 text-[10px] text-ink-soft">Folha do aluno · sem gabarito</p></div>
        <div className="absolute right-0 top-8 w-[48%] rotate-[4deg] rounded-lg border border-brand/30 bg-white p-3.5 shadow-xl"><p className="text-[10px] font-bold text-brand-dark">GABARITO · PROFESSOR</p>{[["1", "B", "Fuvest 2019"], ["2", "B", "Uerj 2025"], ["3", "D", "Comvest 2021"]].map(([n, g, f]) => <p key={n} className="mt-1.5 flex items-baseline gap-2 text-xs"><b className="mono">{n} · {g}</b><span className="truncate text-[10px] text-ink-soft">{f}</span></p>)}</div>
      </div>
      <div className="flex flex-wrap gap-2 text-xs font-semibold"><span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5">⬇ prova-A.pdf</span><span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5">⬇ gabarito.pdf</span><span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5">Prova B (embaralhada)</span></div>
    </div>);
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 rounded-xl border border-line bg-white p-3">
        <div className="grid shrink-0 grid-cols-5 gap-1.5">{Array.from({ length: 10 }, (_, k) => <span key={k} className="bubble" style={{ width: 18, height: 18 }} data-on={[1, 5, 9].includes(k)} />)}</div>
        <div className="min-w-0 text-xs"><p className="font-bold">Cartão lido pela câmera</p><p className="text-ink-soft">1 leitura duvidosa para você confirmar</p></div>
      </div>
      <div className="rounded-xl border border-line bg-white p-3"><p className="text-xs text-ink-soft">Média de Davi</p><p className="mono mt-1 text-sm">7,50 × 0,60 + 9,00 × 0,40 = <strong className="text-brand-dark">8,10</strong></p></div>
      <div className="rounded-xl border border-[#F3C4BF] bg-[#FDECEA]/60 p-3"><p className="text-xs font-semibold text-danger">Retomar na próxima aula</p><p className="mt-1 flex items-center justify-between text-sm"><span>Descontos sucessivos</span><b className="text-danger">43% de acerto</b></p><div className="mt-2 h-1.5 rounded bg-white"><div className="h-full rounded bg-danger" style={{ width: "43%" }} /></div></div>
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
            <div className="mb-4 flex items-center justify-between gap-3">
              <p className="mono text-xs text-ink-soft">Passo {active + 1} · {STEPS[active].title}</p>
              <div className="flex items-center gap-1.5" aria-hidden>{STEPS.map((_, k) => <span key={k} className="bubble" style={{ width: 22, height: 22, fontSize: 11 }} data-on={k <= active}>{k + 1}</span>)}</div>
            </div>
            <div key={active} className="min-h-[22rem] animate-[toast-in_.45s_var(--ease-out)]"><Mock i={active} /></div>
            <p className="mt-3 text-[11px] text-ink-soft">Exemplo ilustrativo.</p>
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
