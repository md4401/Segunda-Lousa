import Link from "next/link";
import { requireCtx } from "@/lib/session";
import { PageHead } from "@/components/page-head";
import { aiAvailable } from "@/lib/ai";
import { GerarForm } from "./gerar-form";

export const metadata = { title: "Gerar quiz com a GizIA" };
export const maxDuration = 120; // a geração pela IA pode levar de 20 a 60 segundos
export default async function Gerar() {
  await requireCtx();
  return (
    <div className="qgen">
      <p className="hint mb-2"><Link href="/app/quiz/novo">‹ Voltar</Link></p>
      <PageHead icon="quiz" title="Gerar quiz com a GizIA" sub="A GizIA escreve as perguntas; você revisa no editor e joga com a turma, que entra pelo celular com um código." />
      {aiAvailable() ? <GerarForm /> : <section className="card text-ink-soft">A GizIA ainda não está ativada nesta instalação. Você pode <Link className="link-btn" href="/app/quiz/novo/manual">criar o quiz manualmente</Link>.</section>}
    </div>
  );
}
