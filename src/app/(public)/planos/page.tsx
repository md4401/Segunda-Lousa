import Link from "next/link";
import { PLANS, brl } from "@/lib/core/plans";
import { ScrollFX } from "@/components/landing/scroll-fx";

export const metadata = { title: "Planos" };

type Plan = (typeof PLANS)[keyof typeof PLANS];
type Cell = string | boolean;
const GROUPS: { title: string; rows: [string, (p: Plan) => Cell][] }[] = [
  { title: "Limites do plano", rows: [
    ["Montagens assistidas por ciclo", (p) => String(p.assemblies)],
    ["Turmas ativas", (p) => String(p.classes)],
    ["Cartões corrigidos por ciclo", (p) => String(p.cards)],
  ] },
  { title: "Prova e exportação", rows: [
    ["PDF do aluno, gabarito, notas e CSV", () => true],
    ["Word editável", (p) => p.features.word],
    ["Segunda chamada", (p) => p.features.second],
    ["Importação por foto", (p) => p.features.photoImport],
  ] },
  { title: "Acompanhamento", rows: [
    ["Relatórios avançados", (p) => p.features.advancedReports],
  ] },
];

const FAQ: [string, string][] = [
  ["O que é uma montagem assistida?", "É contada na primeira gravação bem-sucedida do rascunho de uma nova avaliação com ao menos um item elegível. Revisar, trocar, salvar ou exportar de novo a mesma prova não consome outra. Uma segunda chamada montada pelo acervo é uma nova avaliação."],
  ["Como contam os cartões corrigidos?", "Cada cartão distinto com leitura utilizável conta uma vez. Falhas e reenvios da mesma folha não duplicam o consumo."],
  ["O que acontece quando atinjo o limite?", "Você mantém a revisão, o lançamento manual e a exportação dos seus dados. Só novas montagens e correções automáticas ficam pausadas até o próximo ciclo ou até você mudar de plano."],
];

function Tick() {
  return <span aria-hidden className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand text-[11px] font-bold text-white">✓</span>;
}

function Mark({ v }: { v: Cell }) {
  if (v === true) return <span aria-label="Incluído" className="mx-auto grid h-5 w-5 place-items-center rounded-full bg-brand text-[11px] font-bold text-white">✓</span>;
  if (v === false) return <span aria-label="Não incluído" className="mx-auto grid h-5 w-5 place-items-center rounded-full border border-line text-[11px] text-ink-soft">–</span>;
  return <b>{v}</b>;
}

export default function Planos() {
  const order = ["free", "teacher"] as const;
  return (
    <div className="relative overflow-hidden px-4 pb-4 pt-10 md:pt-16">
      <ScrollFX />
      <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 -z-10 h-[28rem] w-[60rem] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,#C5D7FF_0%,transparent_65%)]" />
      <div className="mx-auto max-w-5xl">
        <header className="reveal mx-auto max-w-2xl text-center">
          <p className="mono text-sm text-brand">Planos</p>
          <h1 className="mt-2 text-4xl md:text-5xl">Comece grátis. Cresça quando a rotina pedir.</h1>
          <p className="mt-3 text-ink-soft">Proposta comercial em fase de validação com professores. Valores e limites podem ser ajustados após o piloto.</p>
        </header>

        <div className="mx-auto mt-12 grid max-w-4xl items-stretch gap-5 md:grid-cols-2">
          {order.map((id, i) => {
            const p = PLANS[id];
            const featured = id === "teacher";
            return (
              <section key={id} aria-labelledby={`p-${id}`} className={`reveal glass hover-lift relative flex flex-col p-6 md:p-7 ${featured ? "glass-strong ring-2 ring-brand/70 md:-translate-y-3" : ""}`} style={{ ["--d" as string]: `${i * 90}ms` }}>
                {featured && <span className="absolute -top-3 left-7 rounded-full bg-brand px-3 py-1 text-xs font-bold text-white shadow">Para quem tem várias turmas</span>}
                <h2 id={`p-${id}`} className="text-2xl">{p.name}</h2>
                <p className="mt-1 text-sm text-ink-soft">{p.blurb}</p>
                <p className="display mt-6 text-5xl font-extrabold tracking-tight">
                  {p.priceCents === 0 ? "R$ 0" : brl(p.priceCents ?? 0)}
                  {p.priceCents ? <span className="text-base font-medium text-ink-soft">/mês</span> : null}
                </p>
                <ul className="mt-6 flex-1 space-y-3 text-sm">
                  <li className="flex items-center gap-2"><Tick /> {p.assemblies} montagens por ciclo</li>
                  <li className="flex items-center gap-2"><Tick /> {p.classes} turma{p.classes > 1 ? "s" : ""} ativa{p.classes > 1 ? "s" : ""}</li>
                  <li className="flex items-center gap-2"><Tick /> {p.cards} cartões corrigidos por ciclo</li>
                </ul>
                <Link className={`btn mt-7 w-full ${featured ? "" : "btn-glass"}`} href="/criar-conta">{id === "free" ? "Começar grátis" : "Criar conta e assinar"}</Link>
              </section>
            );
          })}
        </div>

        <section aria-labelledby="comparar" className="mt-20">
          <h2 id="comparar" className="reveal text-center text-3xl">O que muda entre os planos</h2>
          <p className="mt-1 text-center text-sm text-ink-soft">Clique em um grupo para recolher ou abrir.</p>
          <div className="reveal glass mt-6 overflow-hidden !p-0">
            <div className="grid grid-cols-[1.6fr_1fr_1fr] border-b border-line bg-white/60 px-4 py-3 text-sm">
              <span className="mono text-xs font-semibold uppercase tracking-wider text-ink-soft">Compare os planos</span>
              {order.map((id) => <span key={id} className="text-center"><b>{PLANS[id].name}</b><br /><span className="text-xs text-ink-soft">{PLANS[id].priceCents ? brl(PLANS[id].priceCents!) + "/mês" : "Grátis"}</span></span>)}
            </div>
            {GROUPS.map((g, gi) => (
              <details key={g.title} open={gi === 0} className="group border-b border-line last:border-b-0 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 font-bold">
                  <span aria-hidden className="text-brand transition-transform group-open:rotate-90">›</span>{g.title}
                </summary>
                <div>
                  {g.rows.map(([label, fn]) => (
                    <div key={label} className="grid grid-cols-[1.6fr_1fr_1fr] items-center px-4 py-2.5 text-sm odd:bg-white/40">
                      <span className="text-ink-soft">{label}</span>
                      {order.map((id) => <span key={id} className="text-center"><Mark v={fn(PLANS[id])} /></span>)}
                    </div>))}
                </div>
              </details>))}
          </div>
        </section>

        <section aria-labelledby="uso" className="mx-auto mt-20 max-w-3xl">
          <h2 id="uso" className="reveal mb-6 text-center text-3xl">Como contamos o uso</h2>
          <div className="space-y-3">
            {FAQ.map(([q, a]) => (
              <details key={q} className="reveal glass group p-4 md:p-5 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold">
                  {q}
                  <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-tint text-brand transition-transform duration-300 group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-ink-soft">{a}</p>
              </details>))}
          </div>
        </section>

        <div className="reveal relative mt-20 overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#0B1E52] via-[#1F4FE0] to-[#7BA6FF] p-8 text-center text-white shadow-2xl md:p-14">
          <h2 className="display mx-auto max-w-xl text-3xl text-white md:text-4xl">Sua próxima prova pode ficar pronta hoje.</h2>
          <Link className="mt-7 inline-flex items-center justify-center rounded-xl bg-white px-7 py-3.5 text-lg font-bold text-brand-dark no-underline shadow-lg transition-transform hover:-translate-y-0.5" href="/criar-conta">Criar prova grátis →</Link>
        </div>
      </div>
    </div>
  );
}
