import Link from "next/link";
import { requireCtx } from "@/lib/session";
import { PageHead } from "@/components/page-head";
import { aiAvailable } from "@/lib/ai";

export const metadata = { title: "Novo quiz" };
export default async function Novo() {
  await requireCtx();
  const ia = aiAvailable();
  return (
    <div className="space-y-4">
      <PageHead icon="quiz" title="Novo quiz" sub="Como você quer criar?" />
      <div className="qchoice">
        <Link href="/app/quiz/novo/manual" className="qchoice-card" data-testid="criar-manual">
          <span className="qchoice-ico" aria-hidden>✎</span>
          <h2>Criar manualmente</h2>
          <p>Monte as perguntas uma a uma, como num formulário: escreva o enunciado, as opções e marque a certa.</p>
          <span className="qchoice-go">Começar →</span>
        </Link>
        {ia ? (
          <Link href="/app/quiz/novo/gerar" className="qchoice-card" data-testid="criar-gizia">
            <span className="qchoice-ico giz" aria-hidden>✦</span>
            <h2>Criar com a GizIA</h2>
            <p>Informe tema, série, dificuldade e quantidade de perguntas. A GizIA escreve o quiz e abre no editor para você revisar.</p>
            <span className="qchoice-go">Gerar quiz →</span>
          </Link>
        ) : (
          <div className="qchoice-card off"><span className="qchoice-ico giz" aria-hidden>✦</span><h2>Criar com a GizIA</h2><p>A GizIA ainda não está ativada nesta instalação.</p></div>)}
      </div>
      {ia && <p className="hint"><Link className="link-btn" href="/app/assistente?novo=quiz">Prefere conversar? A GizIA também monta o quiz pelo chat.</Link></p>}
    </div>
  );
}
