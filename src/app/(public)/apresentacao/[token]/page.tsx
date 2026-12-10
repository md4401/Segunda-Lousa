import { notFound } from "next/navigation";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { assistantFiles } from "@/db/schema";
import { paraRender, type Slide } from "@/lib/core/deck";
import { Visualizador } from "./visualizador";

export const metadata = { title: "Apresentação", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Página pública (sem login) de uma apresentação que o professor compartilhou. Sem notas de fala. */
export default async function Page({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{8,24}$/.test(token)) notFound();
  const [f] = await db.select().from(assistantFiles).where(sql`${assistantFiles.data}->>'publicToken' = ${token} and coalesce(${assistantFiles.data}->>'status', 'pronto') = 'pronto'`).limit(1);
  if (!f) notFound();
  const { imagens, ...deck } = paraRender({ ...f.data, titulo: f.title });
  const semNotas = { ...deck, slides: deck.slides.map((s) => ({ ...s, notas: undefined }) as Slide) };
  return <Visualizador deck={semNotas} imagens={imagens ?? {}} />;
}
