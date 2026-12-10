import Link from "next/link";
import { requireCtx } from "@/lib/session";
import { loadAssessment } from "@/lib/access";
import { getItems } from "@/lib/assessments";
import { TabLinks } from "@/components/nav";
import { AdaptButton } from "@/components/adapt-modal";
import { aiAvailable } from "@/lib/ai";

export const maxDuration = 300; // adaptar com a GizIA pode levar alguns minutos

/** Editor único da prova: cabeçalho com as ações (Baixar, Configurar aplicação) e abas Avaliação | Banco | Gerar com IA | Importar. */
export default async function AssessmentLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireCtx();
  const a = await loadAssessment(ctx, id);
  const n = (await getItems(id)).length;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="hint"><Link href="/app/provas">Provas</Link> ›</p>
          <h1 className="truncate">{a.title} <span className={`badge align-middle ${a.status === "applied" ? "" : "badge-gray"}`}>{a.status === "applied" ? "Aplicada" : "Rascunho"}</span>{a.layout?.adaptation && <span className="badge badge-amber ml-1 align-middle" title={a.layout.adaptation.tags.join(", ")}>Adaptada</span>}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <AdaptButton assessmentId={id} title={a.title} total={n} iaOk={aiAvailable()} />
          <Link className="btn btn-ghost" href={`/app/provas/${id}/previa`}>Baixar</Link>
          <Link className="btn" href={`/app/provas/${id}/aplicacao`}>Configurar aplicação</Link>
        </div>
      </div>
      <TabLinks base={`/app/provas/${id}`}
        tabs={[{ slug: "", label: `Avaliação (${n})` }, { slug: "banco", label: "Banco de questões" }, { slug: "gerar", label: "Gerar com IA" }, { slug: "importar", label: "Importar questões" }]}
        more={[{ slug: "editar", label: "Editar texto" }, { slug: "escopo", label: "Conteúdo" }, { slug: "previa", label: "Prévia e arquivos" }, { slug: "aplicacao", label: "Aplicação" }, { slug: "correcao", label: "Correção" }, { slug: "resultados", label: "Resultados" }]} />
      {children}
    </div>
  );
}
