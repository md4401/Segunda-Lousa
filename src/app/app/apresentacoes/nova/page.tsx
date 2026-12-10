import Link from "next/link";
import { requireCtx } from "@/lib/session";
import { aiAvailable } from "@/lib/ai";
import { NovoForm } from "./novo-form";

export const metadata = { title: "Nova apresentação" };
/** A geração roda em segundo plano depois desta ação; o limite vale para ela. */
export const maxDuration = 300;

export default async function Page() {
  await requireCtx();
  return (
    <div className="mx-auto max-w-3xl">
      <p className="hint mb-1"><Link href="/app/apresentacoes">← Apresentações</Link></p>
      <h1>Nova apresentação</h1>
      <p className="hint mb-4">Conte sobre a aula e a GizIA monta os slides, com fotos e notas de fala. Depois você edita tudo, apresenta na tela cheia ou baixa em PowerPoint.</p>
      <NovoForm disponivel={aiAvailable()} />
    </div>
  );
}
