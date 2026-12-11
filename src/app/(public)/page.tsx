import Link from "next/link";
import { ScrollFX } from "@/components/landing/scroll-fx";
import { StickySteps } from "@/components/landing/sticky-steps";
import { FeatureTabs } from "@/components/landing/feature-tabs";
import { CountUp } from "@/components/landing/count-up";
import { DemoButton } from "@/components/landing/demo-modal";
import { Tooltip } from "@/components/ui/tooltip";
import { PLANS, brl } from "@/lib/core/plans";

const FAQ: [string, string][] = [
  ["De onde vêm as questões?", "De provas públicas e de acervos autorizados. Cada item mostra banca, edição, caderno, número e gabarito oficial. Itens cujo direito cobre só a consulta aparecem com o link da fonte e não entram na prova."],
  ["A IA cria questões?", "Por padrão, não: a prova sai de questões reais de provas públicas, e a GizIA só escolhe e explica. Se você ativar a permissão em Minha conta, ela também pode criar questões novas para completar a prova; elas ficam só na sua escola e vêm marcadas para você conferir o gabarito."],
  ["O que é a GizIA?", "A assistente de IA da Segunda Lousa. Ela enxerga só os seus dados e, depois de te entrevistar, monta provas, planos de aula, apresentações em PowerPoint e quiz ao vivo, além de responder sobre suas turmas e alunos em risco. Cada uso gasta créditos diários."],
  ["Funciona no celular e no tablet?", "Sim. O layout se adapta: no celular a navegação fica ao alcance do polegar, no tablet as telas aproveitam o espaço, e o computador mostra tudo lado a lado. Chamada, notas, quiz e GizIA foram pensados para o toque."],
  ["Preciso cadastrar alunos para começar?", "Não. Você cria a turma, monta a prova e exporta o PDF sem lista nominal. Os alunos entram quando você for lançar notas."],
  ["Funciona com o modelo da minha escola?", "Sim. A coordenação cadastra o cabeçalho, o logo autorizado e as regras de nota uma vez, e todas as provas seguintes já saem no padrão."],
  ["E os dados dos alunos?", "Ficam restritos à turma e à escola, com acesso por papel. Notas e fotos não podem ser publicadas na comunidade, e documentos de aula e dados de estudantes não são usados para treinar modelos."],
];

export default function Home() {
  const order = ["free", "teacher"] as const;
  return (
    <>
      <ScrollFX />

      {/* HERO — a tese: o filtro de conteúdo ao vivo */}
      <section className="relative -mt-20 flex min-h-[calc(100svh+5rem)] flex-col justify-center overflow-hidden pb-10 pt-28 md:pb-16 md:pt-32">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div data-parallax="0.25" className="absolute -left-32 -top-24 h-[34rem] w-[34rem] rounded-full bg-[radial-gradient(circle,#BCD3FF_0%,transparent_65%)] opacity-90" />
          <div data-parallax="-0.15" className="absolute -right-24 top-24 h-[30rem] w-[30rem] rounded-full bg-[radial-gradient(circle,#D6E4FF_0%,transparent_60%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(#C9D6F2_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent_75%)] opacity-60" />
        </div>
        <div className="relative mx-auto grid w-full max-w-6xl 2xl:max-w-[88rem] items-center gap-14 px-4 lg:grid-cols-[1.05fr_1fr] 2xl:gap-24">
          <div className="text-center lg:text-left">
            <h1 className="reveal text-[2.25rem] font-extrabold leading-[1.06] md:text-[3.5rem] 2xl:text-[4.75rem]" style={{ ["--d" as string]: "80ms" }}>
              Seu domingo não é lugar de{" "}
              <span className="relative whitespace-nowrap text-brand">
                montar prova.
                <svg aria-hidden viewBox="0 0 220 18" className="absolute -bottom-2 left-0 w-full" preserveAspectRatio="none"><path d="M3 13 C 60 4, 140 4, 217 10" fill="none" stroke="#8DB6FF" strokeWidth="6" strokeLinecap="round" /></svg>
              </span>
            </h1>
            <p className="reveal mx-auto mt-5 max-w-xl text-base text-ink-soft md:text-xl 2xl:text-2xl lg:mx-0" style={{ ["--d" as string]: "160ms" }}>
              Garimpar questão, digitar gabarito, corrigir pilha de cartão. A Segunda Lousa faz isso por você, com questões reais de provas públicas, e a prova só cobra o que você ensinou.
            </p>
            <div className="reveal mt-7 flex flex-col items-center gap-3 sm:flex-row sm:justify-center lg:justify-start" style={{ ["--d" as string]: "240ms" }}>
              <Link className="btn btn-lg" href="/criar-conta">Criar primeira prova grátis</Link>
              <DemoButton label="Agendar demonstração" className="link-btn !text-base" />
            </div>
            <p className="reveal mt-4 text-sm text-ink-soft" style={{ ["--d" as string]: "300ms" }}>Grátis para começar · Sem cartão de crédito</p>
          </div>
          <HeroMockup />
        </div>
      </section>

      {/* O problema, com dados da TALIS 2024 (gatilho de rolagem + contagem) */}
      <section aria-labelledby="dados" className="mx-auto max-w-6xl 2xl:max-w-[88rem] px-4">
        <div className="glass grid grid-cols-3 gap-px overflow-hidden md:grid-cols-[1.2fr_1fr_1fr_1fr]">
          <div className="col-span-3 bg-white/50 p-5 md:col-span-1 md:p-6">
            <h2 id="dados" className="text-2xl">Onde vai a semana do professor</h2>
            <p className="mt-2 text-sm text-ink-soft">Médias declaradas por docentes brasileiros dos anos finais do Fundamental, em tempo integral.</p>
          </div>
          {[[9.3, " h", "preparando aulas"], [6.1, " h", "corrigindo trabalhos"], [59.8, "%", "citam provas para corrigir como fonte de estresse"]].map(([n, s, l]) => (
            <div key={String(l)} className="reveal bg-white/50 p-4 md:p-6">
              <p className="display text-3xl font-extrabold text-brand-dark md:text-5xl"><CountUp to={Number(n)} decimals={1} suffix={String(s)} /></p>
              <p className="mt-2 text-xs text-ink-soft md:text-sm">{l}</p>
            </div>))}
        </div>
        <p className="mt-3 text-right text-xs text-ink-soft">Fonte: OCDE/Inep, TALIS 2024 — Relatório nacional.</p>
      </section>

      {/* ANTES E DEPOIS */}
      <section aria-labelledby="diferenca" className="mx-auto mt-10 md:mt-28 max-w-5xl 2xl:max-w-7xl px-4">
        <h2 id="diferenca" className="reveal display text-center text-3xl md:text-5xl">Como fica a sua <span className="text-brand">semana</span></h2>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <div className="reveal glass hidden p-7 md:block">
            <p className="flex items-center gap-3 font-bold"><span aria-hidden className="grid h-8 w-8 place-items-center rounded-lg bg-[#FDECEA] text-[#C0392B]">✕</span>Hoje, sem a Segunda Lousa</p>
            <ul className="mt-5 space-y-3 text-sm text-ink-soft">
              {["Domingo à noite garimpando questão em PDFs e sites", "Gabarito digitado à mão, torcendo para não errar", "Pilha de cartões para corrigir na véspera do conselho", "Notas em planilhas soltas e a conta refeita quando o aluno reclama", "Só descobre o que a turma não entendeu na prova seguinte"].map((t) => <li key={t} className="flex gap-3"><span aria-hidden className="text-[#C0392B]">✕</span><span className="line-through decoration-[#C0392B]/50">{t}</span></li>)}
            </ul>
          </div>
          <div className="reveal glass glass-strong p-7 ring-2 ring-brand/70" style={{ ["--d" as string]: "90ms" }}>
            <p className="flex items-center gap-3 font-bold text-brand-dark"><Check />Com a Segunda Lousa na sua semana</p>
            <ul className="mt-5 space-y-3 text-sm">
              {["Você diz o que ensinou e recebe um rascunho de prova com questões reais, explicado, para só revisar", "Prova e gabarito saem juntos: você confere e imprime, sem digitar nada", "Fotografa o cartão e só confirma o que ficou duvidoso", "Aluno pergunta da nota? Você mostra a conta, na regra da escola", "Na segunda-feira já sabe o que retomar com a turma"].map((t) => <li key={t} className="flex gap-3"><span aria-hidden className="text-brand">✓</span><span>{t}</span></li>)}
            </ul>
          </div>
        </div>
      </section>

      {/* NÚMEROS — só fatos do produto */}
      <section aria-label="Em números" className="mx-auto mt-10 hidden max-w-5xl 2xl:max-w-7xl px-4 md:block">
        <dl className="glass grid grid-cols-2 gap-px overflow-hidden md:grid-cols-4">
          {[["R$ 0", "para começar, sem cartão"], ["0", "alunos cadastrados para a primeira prova"], ["A e B", "duas versões da prova, cada uma com seu gabarito"], ["1 foto", "por cartão-resposta corrigido"]].map(([n, l]) => (
            <div key={n} className="reveal bg-white/50 p-6 text-center">
              <dt className="display text-4xl font-extrabold text-brand-dark">{n}</dt>
              <dd className="mt-2 text-sm text-ink-soft">{l}</dd>
            </div>))}
        </dl>
      </section>

      {/* COMO FUNCIONA — sticky + scroll linked */}
      <section id="como-funciona" className="mx-auto mt-10 md:mt-28 max-w-6xl 2xl:max-w-[88rem] scroll-mt-24 md:mt-28 px-4">
        <div className="reveal mb-6 md:mb-10 max-w-2xl">
          <p className="mono text-sm text-brand">Como funciona</p>
          <h2 className="display mt-2 text-3xl md:text-5xl">Do conteúdo da aula ao gabarito, em quatro passos.</h2>
        </div>
        <StickySteps />
      </section>

      {/* DIA A DIA — o que mais existe além da prova */}
      <section id="dia-a-dia" className="mx-auto mt-10 md:mt-28 max-w-6xl 2xl:max-w-[88rem] scroll-mt-24 md:mt-28 px-4">
        <div className="reveal mb-6 md:mb-10 max-w-2xl">
          <p className="mono text-sm text-brand">Além da prova</p>
          <h2 className="display mt-2 text-3xl md:text-5xl">A rotina inteira do professor, num só lugar.</h2>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ["✦", "GizIA, a assistente", "Peça uma prova, um plano de aula, uma apresentação em PowerPoint ou um quiz. Ela te entrevista, cria e você ajusta. Anexe PDF, DOCX ou foto como material-base.", "giz"],
            ["📅", "Meu dia", "As aulas de hoje com plano pronto, chamada pendente e atalhos. Abra de manhã e saiba por onde começar.", ""],
            ["▲", "Quiz ao vivo", "Estilo Kahoot: a turma entra por um código no celular, responde valendo pontos e vê o placar. Crie à mão ou com a GizIA.", ""],
            ["▤", "Biblioteca", "Seus materiais, provas e apresentações juntos, com busca e abas. Nada se perde entre uma aula e outra.", ""],
            ["🎲", "Sorteio e grupos", "Sorteie um aluno, forme grupos equilibrados e defina a ordem de apresentação em um toque.", ""],
            ["✎", "Ocorrências por aluno", "Registre e consulte o histórico de cada aluno, com filtros por marcação e palavra. Privado, da coordenação ou no boletim.", ""],
          ].map(([ico, t, d, k], i) => (
            <article key={t} className={`reveal glass hover-lift p-5 md:p-6 ${i >= 3 ? "hidden sm:block" : ""} ${k ? "lg:col-span-1 ring-1 ring-[#B9A7FF]/60" : ""}`} style={{ ["--d" as string]: `${(i % 3) * 80}ms` }}>
              <span aria-hidden className={`mb-3 grid h-10 w-10 md:mb-4 md:h-11 md:w-11 place-items-center rounded-2xl text-xl ${k ? "bg-[#EEE8FF] text-[#6D4AE0]" : "bg-brand-tint text-brand"}`}>{ico}</span>
              <h3 className="display text-xl">{t}</h3>
              <p className="mt-2 text-ink-soft">{d}</p>
            </article>))}
        </div>
      </section>

      {/* RECURSOS — abas */}
      <section id="recursos" className="mx-auto mt-10 md:mt-28 max-w-6xl 2xl:max-w-[88rem] scroll-mt-24 md:mt-28 px-4">
        <div className="reveal mx-auto mb-6 md:mb-10 max-w-2xl text-center">
          <p className="mono text-sm text-brand">Recursos</p>
          <h2 className="display mt-2 text-3xl md:text-5xl">Tudo o que você precisa, <span className="text-brand">num só lugar</span></h2>
          <p className="mt-3 text-ink-soft">Da primeira questão ao gabarito, e da correção à próxima aula.</p>
        </div>
        <FeatureTabs />
      </section>

      {/* DISCIPLINAS */}
      <section id="disciplinas" aria-labelledby="disc-h" className="hidden md:block mx-auto mt-10 md:mt-28 max-w-6xl 2xl:max-w-[88rem] scroll-mt-24 md:mt-28 px-4">
        <div className="reveal mx-auto mb-6 md:mb-10 max-w-2xl text-center">
          <p className="mono text-sm text-brand">Disciplinas</p>
          <h2 id="disc-h" className="display mt-2 text-3xl md:text-5xl">Do 6º ano ao Ensino Médio, <span className="text-brand">a sua área</span></h2>
          <p className="mt-3 hidden text-ink-soft sm:block">A busca organiza o acervo por tema. Estes são alguns dos assuntos que você encontra.</p>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
          {[
            ["∑", "Matemática", "Funções, porcentagem e juros, razão e proporção"],
            ["✎", "Língua Portuguesa e Literatura", "Gramática, gêneros textuais, Modernismo, Romantismo"],
            ["⌛", "História", "Brasil Colônia, Império e República, Iluminismo"],
            ["🌎", "Geografia", "Cartografia, clima e relevo, população e urbanização"],
            ["⚛", "Física, Química e Biologia", "Mecânica, estequiometria, genética, ecologia"],
            ["Aa", "Inglês e Espanhol", "Leitura e interpretação de textos"],
          ].map(([ico, t, d], i) => (
            <Link key={t} href="/criar-conta" className="reveal glass hover-lift group flex flex-col items-start gap-3 p-4 no-underline sm:flex-row sm:gap-4 sm:p-5" style={{ ["--d" as string]: `${(i % 3) * 80}ms` }}>
              <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-tint text-lg font-bold text-brand">{ico}</span>
              <span>
                <b className="display block text-base text-ink sm:text-lg">{t}</b>
                <span className="mt-1 hidden text-sm text-ink-soft sm:block">{d}</span>
                <span className="mt-2 hidden text-sm font-semibold sm:block text-brand transition-transform group-hover:translate-x-1">Montar uma prova →</span>
              </span>
            </Link>))}
        </div>
      </section>

      {/* CONFIANÇA — parallax em vidro escuro */}
      <section aria-labelledby="confianca" className="relative mx-3 mt-10 md:mt-24 overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#0B1E52] via-[#122C7A] to-[#1F4FE0] py-10 text-white md:mx-6 md:py-24">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div data-parallax="0.3" className="absolute -left-10 top-10 grid grid-cols-6 gap-4 opacity-25">{Array.from({ length: 24 }, (_, k) => <span key={k} className="h-6 w-6 rounded-full border-2 border-white/80" style={{ background: k % 7 === 2 ? "#fff" : "transparent" }} />)}</div>
          <div data-parallax="-0.2" className="absolute -bottom-20 right-0 h-96 w-96 rounded-full bg-[radial-gradient(circle,#5B8CFF_0%,transparent_65%)] opacity-70" />
        </div>
        <div className="relative mx-auto max-w-6xl 2xl:max-w-[88rem] px-4">
          <p className="reveal mono text-sm text-[#BFD3FF]">Procedência</p>
          <h2 id="confianca" className="reveal display mt-3 max-w-3xl text-3xl leading-tight md:text-6xl">A IA ajuda. Quem decide é você.</h2>
          <div className="mt-8 grid gap-4 md:mt-12 md:gap-5 md:grid-cols-3">
            {[
              ["Origem verificável", "Banca, edição, caderno, número e página de cada item, com o gabarito oficial da versão aplicada. Questões criadas pela GizIA, só com a sua permissão, vêm marcadas."],
              ["Direito de uso por item", "Cada questão tem um estado: em curadoria, só referência, liberada, em revisão ou bloqueada. Só as liberadas entram na prova."],
              ["Dados da turma protegidos", "Acesso por escola, turma e papel. Notas, fotos e observações são privadas e não treinam modelos de IA."],
            ].map(([t, d], i) => (
              <div key={t} className="reveal glass-dark hover-lift rounded-[1.25rem] p-6" style={{ ["--d" as string]: `${i * 90}ms` }}>
                <span aria-hidden className="mb-4 grid h-10 w-10 place-items-center rounded-full bg-white/15 ring-1 ring-white/30"><span className="h-3.5 w-3.5 rounded-full bg-white" /></span>
                <h3 className="display text-xl">{t}</h3>
                <p className="mt-2 text-[#D5E1FF]">{d}</p>
              </div>))}
          </div>
        </div>
      </section>

      {/* PLANOS — preço em vidro */}
      <section id="planos" aria-labelledby="planos-h" className="relative mt-10 md:mt-28 scroll-mt-24 md:mt-28 overflow-hidden px-4">
        <div aria-hidden className="pointer-events-none absolute left-1/2 top-24 -z-10 h-[30rem] w-[60rem] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,#C5D7FF_0%,transparent_65%)]" />
        <div className="mx-auto max-w-6xl 2xl:max-w-[88rem]">
          <div className="reveal mx-auto mb-8 md:mb-12 max-w-2xl text-center">
            <p className="mono text-sm text-brand">Planos</p>
            <h2 id="planos-h" className="display mt-2 text-3xl md:text-5xl">Comece grátis. Cresça quando a rotina pedir.</h2>
            <p className="mt-3 text-ink-soft">Valores em fase de validação com professores.</p>
          </div>
          <div className="mx-auto grid max-w-4xl items-stretch gap-5 md:grid-cols-2">
            {order.map((id, i) => {
              const p = PLANS[id];
              const featured = id === "teacher";
              return (
                <article key={id} aria-labelledby={`plan-${id}`} className={`reveal glass hover-lift relative flex flex-col p-5 md:p-7 ${featured ? "glass-strong ring-2 ring-brand/70 md:-translate-y-3" : ""}`} style={{ ["--d" as string]: `${i * 90}ms` }}>
                  {featured && <span className="absolute -top-3 left-7 rounded-full bg-brand px-3 py-1 text-xs font-bold text-white shadow">Para quem tem várias turmas</span>}
                  <h3 id={`plan-${id}`} className="display text-2xl">{p.name}</h3>
                  <p className="mt-1 text-sm text-ink-soft">{p.blurb}</p>
                  <p className="display mt-6 text-5xl font-extrabold tracking-tight">
                    {p.priceCents === null ? <span className="text-3xl">Sob proposta</span> : p.priceCents === 0 ? "R$ 0" : brl(p.priceCents).replace(/\s/, " ")}
                    {p.priceCents ? <span className="text-base font-medium text-ink-soft">/mês</span> : null}
                  </p>
                  <ul className="mt-6 flex-1 space-y-3 text-sm">
                    <li className="flex items-center gap-2"><Check /><span>{p.assemblies >= 10000 ? "Montagens conforme contrato" : `${p.assemblies} montagens por ciclo`}</span>
                      <Tooltip text="Conta na primeira gravação de uma prova nova com pelo menos uma questão. Revisar, trocar ou exportar a mesma prova não consome outra."><button type="button" className="grid h-5 w-5 place-items-center rounded-full border border-line text-[11px] font-bold text-ink-soft hover:border-brand hover:text-brand" aria-label="O que é uma montagem assistida">?</button></Tooltip></li>
                    <li className="flex items-center gap-2"><Check /><span>{p.classes >= 10000 ? "Turmas conforme contrato" : `${p.classes} turma${p.classes > 1 ? "s" : ""} ativa${p.classes > 1 ? "s" : ""}`}</span></li>
                    <li className="hidden items-center gap-2 md:flex"><Check /><span>{p.cards >= 100000 ? "Correção de cartões em volume" : `${p.cards} cartões corrigidos por ciclo`}</span></li>
                    <li className="flex items-center gap-2"><Check /><span>PDF do aluno, gabarito e notas</span></li>
                    <li className={`hidden items-center gap-2 md:flex ${p.features.word ? "" : "text-ink-soft"}`}>{p.features.word ? <Check /> : <Dash />}<span>Word, segunda chamada e correção por foto</span></li>
                  </ul>
                  <div className="mt-7">
                    <Link className={`btn w-full ${featured ? "" : "btn-glass"}`} href="/criar-conta">{id === "free" ? "Começar grátis" : "Assinar o Professor"}</Link>
                  </div>
                </article>);
            })}
          </div>
          <p className="mt-6 text-center text-sm"><Link href="/planos">Comparar planos em detalhe</Link></p>
        </div>
      </section>

      {/* FAQ */}
      <section id="duvidas" aria-labelledby="faq" className="scroll-mt-24 md:mt-28 mx-auto mt-10 md:mt-28 max-w-3xl px-4">
        <h2 id="faq" className="reveal display mb-6 text-center text-3xl md:mb-8 md:text-4xl">Perguntas frequentes</h2>
        <div className="space-y-3">
          {FAQ.map(([q, a], i) => (
            <details key={q} className={`reveal glass group p-4 md:p-5 [&_summary::-webkit-details-marker]:hidden ${i >= 4 ? "hidden md:block" : ""}`}>
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-semibold">
                {q}
                <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-brand-tint text-brand transition-transform duration-300 group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-ink-soft">{a}</p>
            </details>))}
        </div>
      </section>

      {/* CTA final */}
      <section className="mx-auto mt-10 md:mt-28 max-w-6xl 2xl:max-w-[88rem] px-4">
        <div className="reveal relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#0B1E52] via-[#1F4FE0] to-[#7BA6FF] p-6 text-center text-white shadow-2xl md:p-16">
          <div aria-hidden className="absolute -right-10 -top-10 flex gap-3 opacity-40">{["A", "B", "C", "D", "E"].map((L) => <span key={L} className="bubble" data-on={L === "C"}>{L}</span>)}</div>
          <h2 className="display relative mx-auto max-w-2xl text-3xl md:text-5xl">Sua próxima prova pode ficar pronta hoje.</h2>
          <p className="relative mx-auto mt-3 max-w-xl text-lg text-white/85">Crie a conta, informe a turma e diga o que ensinou. O primeiro rascunho chega explicado, questão por questão.</p>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <Link className="inline-flex items-center justify-center rounded-xl bg-white px-7 py-3.5 text-lg font-bold text-brand-dark no-underline shadow-lg transition-transform hover:-translate-y-0.5" href="/criar-conta">Criar prova grátis →</Link>
            <Link className="inline-flex items-center justify-center rounded-xl border border-white/60 px-7 py-3.5 text-lg font-bold text-white no-underline transition-colors hover:bg-white/15" href="/planos">Ver os planos</Link>
          </div>
        </div>
      </section>
    </>
  );
}

/** Prova de exemplo com cartões flutuantes. Conteúdo ilustrativo, sem fonte real. */
function HeroMockup() {
  const qs = ["Equações do 2º grau", "Equações do 2º grau", "Porcentagem"];
  return (
    <figure className="reveal relative mx-auto hidden w-full md:block max-w-[34rem] 2xl:max-w-[44rem] pb-8 pt-2" style={{ ["--d" as string]: "200ms" }}>
      <div className="relative rounded-[2rem] bg-brand-tint/80 p-5 pb-10 pt-6 ring-1 ring-line sm:p-8 sm:pb-14 [background-image:radial-gradient(#C9D6F2_1px,transparent_1px)] [background-size:22px_22px]">
        <div className="ml-auto w-[78%] rounded-md bg-white p-4 shadow-xl sm:p-5" style={{ fontFamily: "Georgia, serif" }}>
          <p className="text-center text-[8px] uppercase tracking-wider text-ink-soft">Demonstração · exemplo de diagramação</p>
          <p className="mt-1 text-center text-[10px] font-bold">ESCOLA DE DEMONSTRAÇÃO</p>
          <p className="mt-1 text-center text-lg font-bold leading-tight sm:text-xl">Avaliação de Matemática</p>
          <p className="text-center text-[9px] text-ink-soft">Matemática · 9º ano</p>
          <div className="mt-2 border-t-2 border-ink" />
          <div className="mt-2 flex justify-between text-[9px] text-ink-soft"><span>Turma: 9º A</span><span>Valor: 3 pontos</span></div>
          <p className="mt-3 text-[10px] font-bold">Questão 01</p>
          <div className="mt-1 space-y-1">{[100, 92, 70].map((w) => <div key={w} className="h-1.5 rounded bg-[#E3E9F6]" style={{ width: `${w}%` }} />)}</div>
          <p className="mt-3 text-[10px] font-bold">Questão 02</p>
          <div className="mt-1 space-y-1">{[96, 60].map((w) => <div key={w} className="h-1.5 rounded bg-[#E3E9F6]" style={{ width: `${w}%` }} />)}</div>
        </div>
        <div className="absolute left-0 top-[36%] w-[58%] rounded-2xl bg-white p-4 shadow-2xl ring-1 ring-line sm:p-5">
          <p className="mono text-[9px] font-semibold uppercase tracking-[0.18em] text-ink-soft sm:text-[10px]">Seu acervo, sua prova</p>
          <p className="display mt-1 text-base sm:text-lg">Questões selecionadas</p>
          <ul className="mt-3 divide-y divide-line">
            {qs.map((q, k) => <li key={k} className="flex items-center gap-3 py-2"><span aria-hidden className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-brand text-[11px] font-bold text-white">✓</span><span className="leading-tight"><b className="block text-xs sm:text-sm">Questão 0{k + 1}</b><span className="text-[11px] text-ink-soft sm:text-xs">{q}</span></span></li>)}
          </ul>
        </div>
        <div className="absolute -bottom-2 right-0 w-[52%] rounded-2xl bg-white p-4 shadow-2xl ring-1 ring-line sm:p-5">
          <p className="display text-sm sm:text-base">Resumo da avaliação</p>
          <dl className="mt-3 grid grid-cols-3 gap-1 text-center">
            {[["03", "questões"], ["02", "conteúdos"], ["3,0", "pontos"]].map(([n, l]) => <div key={l}><dt className="display text-xl font-bold sm:text-2xl">{n}</dt><dd className="text-[10px] text-ink-soft sm:text-xs">{l}</dd></div>)}
          </dl>
          <p className="mt-3 rounded-lg bg-brand-tint px-3 py-2 text-[11px] font-medium text-brand-dark sm:text-xs">✓✓ Organizada para sua revisão</p>
        </div>
      </div>
      <figcaption className="mt-3 text-xs text-ink-soft">Demonstração · conteúdo ilustrativo</figcaption>
    </figure>
  );
}

function Check() {
  return <span aria-hidden className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand text-[11px] font-bold text-white">✓</span>;
}
function Dash() {
  return <span aria-hidden className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-line text-[11px]">–</span>;
}
