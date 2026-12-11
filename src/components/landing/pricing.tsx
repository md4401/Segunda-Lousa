"use client";
import Link from "next/link";
import { useState } from "react";
import { Tooltip } from "@/components/ui/tooltip";

type P = { name: string; blurb: string; priceCents: number; assemblies: number; classes: number; cards: number };
const brl = (c: number) => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
function Tick() { return <span aria-hidden className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand text-[11px] font-bold text-white">✓</span>; }

/** Preços da home: o anual vem selecionado (10 mensalidades por 12 meses, ~17% de desconto). */
export function Pricing({ free, teacher }: { free: P; teacher: P }) {
  const [anual, setAnual] = useState(true);
  const ano = teacher.priceCents * 10; // 2 meses grátis
  const cheio = teacher.priceCents * 12;
  const pct = Math.round((1 - ano / cheio) * 100);
  const porMes = anual ? Math.round(ano / 12) : teacher.priceCents;
  const item = (p: P) => [
    <span key="m" className="flex items-center gap-2">{p.assemblies} montagens por ciclo
      <Tooltip text="Conta na primeira gravação de uma prova nova com pelo menos uma questão. Revisar, trocar ou exportar a mesma prova não consome outra."><button type="button" className="grid h-5 w-5 place-items-center rounded-full border border-line text-[11px] font-bold text-ink-soft hover:border-brand hover:text-brand" aria-label="O que é uma montagem assistida">?</button></Tooltip></span>,
    <span key="t">{p.classes} turma{p.classes > 1 ? "s" : ""} ativa{p.classes > 1 ? "s" : ""}</span>,
    <span key="c">{p.cards} cartões corrigidos por ciclo</span>,
    <span key="d">PDF do aluno, gabarito e notas</span>,
  ];
  return (
    <div>
      <div role="radiogroup" aria-label="Periodicidade" className="mx-auto mb-10 grid w-full max-w-sm grid-cols-2 gap-1 rounded-full bg-white/80 p-1 ring-1 ring-line">
        {[[false, "Mensal"], [true, "Anual"]].map(([v, l]) => (
          <button key={String(l)} type="button" role="radio" aria-checked={anual === v} onClick={() => setAnual(v as boolean)}
            className={`relative rounded-full px-4 py-2.5 text-sm font-bold transition-colors ${anual === v ? "bg-brand text-white shadow" : "text-ink-soft hover:text-ink"}`}>
            {l as string}{v && <span className={`ml-2 rounded-full px-2 py-0.5 text-[11px] ${anual ? "bg-white/25 text-white" : "bg-ok-tint text-ok"}`}>−{pct}%</span>}
          </button>))}
      </div>
      <div className="mx-auto grid max-w-4xl items-stretch gap-5 md:grid-cols-2">
        <article aria-labelledby="plan-free" className="reveal glass hover-lift order-2 flex flex-col p-6 md:order-1 md:p-7" style={{ ["--d" as string]: "90ms" }}>
          <h3 id="plan-free" className="display text-2xl">{free.name}</h3>
          <p className="mt-1 text-sm text-ink-soft">{free.blurb}</p>
          <p className="display mt-6 text-5xl font-extrabold tracking-tight">R$ 0</p>
          <p className="mt-1 text-sm text-ink-soft">para sempre, sem cartão</p>
          <ul className="mt-6 flex-1 space-y-3 text-sm">{item(free).map((n, i) => <li key={i} className="flex items-center gap-2"><Tick />{n}</li>)}</ul>
          <Link className="btn btn-glass mt-7 w-full" href="/criar-conta">Começar grátis</Link>
        </article>
        <article aria-labelledby="plan-teacher" className="reveal glass glass-strong hover-lift relative order-1 flex flex-col p-6 ring-2 ring-brand/70 md:order-2 md:-translate-y-3 md:p-7">
          <span className="absolute -top-3 left-7 rounded-full bg-brand px-3 py-1 text-xs font-bold text-white shadow">{anual ? `Melhor valor · economize ${pct}%` : "Para quem tem várias turmas"}</span>
          <h3 id="plan-teacher" className="display text-2xl">{teacher.name} <span className="text-base font-semibold text-ink-soft">{anual ? "anual" : "mensal"}</span></h3>
          <p className="mt-1 text-sm text-ink-soft">{teacher.blurb}</p>
          <p className="display mt-6 text-5xl font-extrabold tracking-tight">{brl(porMes)}<span className="text-base font-medium text-ink-soft">/mês</span></p>
          <p className="mt-1 min-h-10 text-sm text-ink-soft" aria-live="polite">
            {anual ? <><s className="mr-1">{brl(cheio)}</s> <b className="text-ink">{brl(ano)} por ano</b> · 2 meses grátis</> : <>cobrado todo mês · no anual você economiza {pct}%</>}
          </p>
          <ul className="mt-4 flex-1 space-y-3 text-sm">{item(teacher).map((n, i) => <li key={i} className="flex items-center gap-2"><Tick />{n}</li>)}</ul>
          <Link className="btn mt-7 w-full" href={`/criar-conta?plano=${anual ? "anual" : "mensal"}`}>{anual ? "Assinar o plano anual" : "Assinar o Professor"}</Link>
        </article>
      </div>
    </div>
  );
}
