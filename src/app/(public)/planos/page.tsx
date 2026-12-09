import Link from "next/link";
import { PLANS, brl } from "@/lib/core/plans";

export const metadata = { title: "Planos" };

type Plan = (typeof PLANS)[keyof typeof PLANS];
const sim = (v: boolean) => (v ? "Sim" : "Não");
const GROUPS: { title: string; rows: [string, (p: Plan) => string][] }[] = [
  { title: "Limites do plano", rows: [
    ["Montagens assistidas por ciclo", (p) => String(p.assemblies)],
    ["Turmas ativas", (p) => String(p.classes)],
    ["Cartões corrigidos por ciclo", (p) => String(p.cards)],
  ] },
  { title: "Prova e exportação", rows: [
    ["PDF do aluno, gabarito, notas e CSV", () => "Sim"],
    ["Word editável", (p) => sim(p.features.word)],
    ["Segunda chamada", (p) => sim(p.features.second)],
    ["Importação por foto", (p) => sim(p.features.photoImport)],
  ] },
  { title: "Acompanhamento", rows: [
    ["Relatórios avançados", (p) => sim(p.features.advancedReports)],
  ] },
];

export default function Planos() {
  const order = ["free", "teacher"] as const;
  return (
    <div className="mx-auto max-w-5xl px-4 py-12">
      <h1>Planos e limites</h1>
      <p className="mt-2 text-ink-soft">Proposta comercial em fase de validação com professores. Valores e limites podem ser ajustados após o piloto.</p>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {order.map((id) => {
          const p = PLANS[id];
          return (
            <section key={id} className="card flex flex-col" aria-labelledby={`p-${id}`}>
              <h2 id={`p-${id}`}>{p.name}</h2>
              <p className="mt-1 text-3xl font-bold">{p.priceCents === 0 ? "R$ 0" : <>{brl(p.priceCents ?? 0)}<span className="text-base font-normal text-ink-soft">/mês</span></>}</p>
              <p className="mt-1 text-sm text-ink-soft">{p.blurb}</p>
              <div className="mt-5 flex-1" />
              <Link className="btn w-full" href="/criar-conta">{id === "free" ? "Começar grátis" : "Criar conta e assinar"}</Link>
            </section>
          );
        })}
      </div>

      <section aria-labelledby="comparar" className="mt-12">
        <h2 id="comparar">O que muda entre os planos</h2>
        <p className="mt-1 text-sm text-ink-soft">Clique em um grupo para recolher ou abrir.</p>
        <div className="card mt-4 overflow-hidden !p-0">
          <div className="grid grid-cols-[1.6fr_1fr_1fr] border-b border-line bg-white/60 px-4 py-3 text-sm">
            <span className="mono text-xs font-semibold uppercase tracking-wider text-ink-soft">Compare os planos</span>
            {order.map((id) => <span key={id} className="text-center"><b>{PLANS[id].name}</b><br /><span className="text-xs text-ink-soft">{PLANS[id].priceCents ? brl(PLANS[id].priceCents!) + "/mês" : "Grátis"}</span></span>)}
          </div>
          {GROUPS.map((g, gi) => (
            <details key={g.title} open={gi === 0} className="group border-b border-line last:border-b-0">
              <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 font-bold [&::-webkit-details-marker]:hidden">
                <span aria-hidden className="text-brand transition-transform group-open:rotate-90">›</span>{g.title}
              </summary>
              <div>
                {g.rows.map(([label, fn]) => (
                  <div key={label} className="grid grid-cols-[1.6fr_1fr_1fr] items-center px-4 py-2.5 text-sm odd:bg-white/40">
                    <span className="text-ink-soft">{label}</span>
                    {order.map((id) => <b key={id} className="text-center">{fn(PLANS[id])}</b>)}
                  </div>))}
              </div>
            </details>))}
        </div>
      </section>

      <div className="card mt-8 text-sm">
        <h3>Como contamos o uso</h3>
        <p className="mt-1">Uma montagem assistida é contada na primeira gravação bem-sucedida do rascunho de uma nova avaliação com ao menos um item elegível. Revisar, trocar, salvar ou exportar de novo a mesma prova não consome outra. Uma segunda chamada montada pelo acervo é uma nova avaliação. Cada cartão distinto com leitura utilizável conta uma vez. Falhas e reenvios da mesma folha não duplicam o consumo. Ao atingir o limite, você mantém a revisão, o lançamento manual e a exportação dos seus dados.</p>
      </div>
    </div>
  );
}
