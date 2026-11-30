import Link from "next/link";
import { LogoMark } from "@/components/logo";

/** Moldura das telas de acesso: painel de marca à esquerda (só em telas largas) e formulário à direita. */
export function AuthShell({ children, topText, topLabel, topHref }: { children: React.ReactNode; topText: string; topLabel: string; topHref: string }) {
  return (
    <div className="auth">
      <aside className="auth-brand" aria-hidden>
        <Link href="/" tabIndex={-1} className="auth-logo"><LogoMark size={44} tone="light" /></Link>
        <div className="auth-claim">
          <p className="auth-title">Provas com questões reais.<br /><span>Aulas que rendem.</span></p>
          <p className="auth-sub">Monte provas de vestibulares, corrija em minutos e acompanhe a turma, tudo num só lugar.</p>
        </div>
      </aside>
      <main id="conteudo" className="auth-main">
        <header className="auth-top">
          <Link href="/" aria-label="Segunda Lousa — início" className="auth-logo-sm"><LogoMark size={32} /></Link>
          <span className="auth-top-r"><span className="auth-top-text">{topText}</span><Link href={topHref} className="auth-pill">{topLabel} <span aria-hidden>→</span></Link></span>
        </header>
        <div className="auth-box">{children}</div>
      </main>
    </div>
  );
}
