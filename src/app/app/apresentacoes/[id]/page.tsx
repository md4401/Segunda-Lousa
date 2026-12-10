import Link from "next/link";
import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { assistantFiles } from "@/db/schema";
import { requireCtx } from "@/lib/session";
import { paraRender } from "@/lib/core/deck";
import { Acompanhar } from "./acompanhar";
import { Editor } from "./editor";

export const metadata = { title: "Apresentação" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireCtx();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const [f] = await db.select().from(assistantFiles).where(and(eq(assistantFiles.id, id), eq(assistantFiles.ownerId, ctx.user.id))).limit(1);
  if (!f) notFound();
  const status = f.data.status ?? "pronto";
  if (status !== "pronto") {
    const vencida = status === "gerando" && Date.now() - (f.data.iniciadoEm ?? 0) > 6 * 60_000;
    return (
      <div>
        <p className="hint mb-1"><Link href="/app/apresentacoes">← Apresentações</Link></p>
        <h1 className="mb-4">{f.title}</h1>
        <Acompanhar id={id} titulo={f.title} meta={f.data.meta} inicial={vencida ? { status: "erro", erro: "A geração demorou demais. Tente de novo." } : { status, etapa: f.data.etapa, erro: f.data.erro }} />
      </div>
    );
  }
  const { imagens, ...deck } = paraRender({ ...f.data, titulo: f.title });
  return <Editor id={id} inicial={deck} imagens={imagens ?? {}} publicToken={f.data.publicToken ?? null} />;
}
