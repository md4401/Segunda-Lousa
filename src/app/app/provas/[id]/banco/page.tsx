import { BancoView, type BancoSp } from "../../../banco/view";
import { requireCtx } from "@/lib/session";
import { loadAssessment } from "@/lib/access";

export const metadata = { title: "Banco de questões" };

export default async function BancoDaProva({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<BancoSp> }) {
  const { id } = await params;
  const ctx = await requireCtx();
  await loadAssessment(ctx, id);
  return <BancoView sp={await searchParams} embedId={id} />;
}
