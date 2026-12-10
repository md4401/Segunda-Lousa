import { requireCtx } from "@/lib/session";
import { loadAssessment } from "@/lib/access";
import { aiAvailable } from "@/lib/ai";
import { getItems } from "@/lib/assessments";
import { topicName } from "@/lib/taxonomy";
import { GerarIA } from "./gerar-ia";

export const metadata = { title: "Gerar questões com IA" };

export default async function Gerar({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireCtx();
  const a = await loadAssessment(ctx, id);
  if (!aiAvailable()) return <div className="card max-w-xl"><p>A GizIA não está disponível neste ambiente.</p></div>;
  const items = await getItems(id);
  const tema = [...new Set(items.flatMap(({ q }) => q.assessed.map(topicName)))].slice(0, 2).join(", ");
  return (
    <div className="space-y-3">
      <div><h2 className="text-xl">Gerar com IA</h2><p className="hint">Peça questões novas para “{a.title}”. Elas são adicionadas ao fim da prova.</p></div>
      <GerarIA assessmentId={id} temaInicial={tema} permitido={!!ctx.user.prefs?.gizCriaQuestoes} />
    </div>);
}
