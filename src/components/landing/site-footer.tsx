import Link from "next/link";
import { Logo } from "@/components/logo";

const COLS: { title: string; links: [string, string][] }[] = [
  { title: "Produto", links: [["/#como-funciona", "Como funciona"], ["/#recursos", "Recursos"], ["/#disciplinas", "Disciplinas"], ["/planos", "Planos"]] },
  { title: "Para você", links: [["/escolas", "Para escolas"], ["/jogar", "Entrar num quiz"], ["/ajuda", "Central de ajuda"], ["/entrar", "Entrar"]] },
  { title: "Legal", links: [["/termos", "Termos de uso"], ["/privacidade", "Privacidade"], ["/acessibilidade", "Acessibilidade"]] },
];

/** Rodapé público: marca grande à esquerda, colunas de links à direita e selo discreto no fim. */
export function SiteFooter() {
  return (
    <footer className="relative mx-3 mb-3 mt-16 overflow-hidden rounded-[2rem] bg-gradient-to-br from-[#0B1E52] via-[#0F2566] to-[#122C7A] text-white md:mx-6 md:mt-28">
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-[radial-gradient(circle,#5B8CFF_0%,transparent_65%)] opacity-40" />
      <div className="relative mx-auto grid max-w-6xl gap-10 px-6 py-12 md:grid-cols-[1.3fr_2fr] md:py-16 2xl:max-w-[88rem]">
        <div>
          <Logo light />
          <p className="display mt-5 max-w-xs text-2xl leading-snug text-white">A prova que só cobra o que você ensinou.</p>
          <Link href="/criar-conta" className="mt-6 inline-flex items-center justify-center rounded-full bg-white px-5 py-2.5 text-sm font-bold text-brand-dark no-underline transition-transform hover:-translate-y-0.5">Criar primeira prova grátis →</Link>
        </div>
        <nav aria-label="Rodapé" className="grid grid-cols-2 gap-8 sm:grid-cols-3">
          {COLS.map((c) => (
            <div key={c.title}>
              <p className="mono text-xs uppercase tracking-[0.18em] text-[#9DB8F5]">{c.title}</p>
              <ul className="mt-4 space-y-2.5">
                {c.links.map(([h, l]) => <li key={h}><Link href={h} className="text-sm text-white/90 no-underline underline-offset-4 hover:text-white hover:underline">{l}</Link></li>)}
              </ul>
            </div>))}
        </nav>
      </div>
      <div className="relative border-t border-white/15 px-6 py-4">
        <p className="mx-auto max-w-6xl text-xs text-[#BFD3FF] 2xl:max-w-[88rem]">© {new Date().getFullYear()} Segunda Lousa · Feito para professores do 6º ano ao Ensino Médio.</p>
      </div>
    </footer>
  );
}
