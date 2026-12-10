import Link from "next/link";
import { requireCtx } from "@/lib/session";
import { loadAssessment } from "@/lib/access";

export const metadata = { title: "Importar questões" };

export default async function Importar({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireCtx();
  await loadAssessment(ctx, id);
  return (
    <div className="card max-w-xl space-y-3 text-sm">
      <h2 className="text-xl">Importar questões</h2>
      <p>A importação de questões a partir de PDF ou DOCX <strong>ainda não está disponível</strong>. Por enquanto, você pode:</p>
      <ul className="list-disc space-y-1 pl-5">
        <li>buscar no <Link href={`/app/provas/${id}/banco`}>banco</Link> e adicionar à prova;</li>
        <li>pedir questões novas na aba <Link href={`/app/provas/${id}/gerar`}>Gerar com IA</Link>;</li>
        <li>escrever uma questão do zero em <Link href={`/app/provas/${id}/editar`}>Editar texto</Link>.</li>
      </ul>
    </div>);
}
