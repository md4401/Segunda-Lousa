import { requireCtx } from "@/lib/session";
import { loadAssessment } from "@/lib/access";
import { aiAvailable } from "@/lib/ai";
import { Importar } from "./importar";

export const metadata = { title: "Importar questões" };

export default async function ImportarPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireCtx();
  await loadAssessment(ctx, id);
  return (
    <div className="space-y-3">
      <div><h2 className="text-xl">Importar questões</h2><p className="hint">Envie uma prova ou lista em PDF ou DOCX e traga as questões para esta prova.</p></div>
      <Importar assessmentId={id} iaOk={aiAvailable()} />
    </div>);
}
