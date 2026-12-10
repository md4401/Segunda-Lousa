import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { liveGames } from "@/db/schema";
import { normalizarCodigo } from "@/lib/core/quiz";

export const dynamic = "force-dynamic";
/** Informação pública mínima da sala para a tela de entrada: se ela pede nome e sobrenome. */
export async function GET(req: Request) {
  const code = normalizarCodigo(new URL(req.url).searchParams.get("code") ?? "");
  const [g] = code.length === 6 ? await db.select({ allowAnon: liveGames.allowAnon, state: liveGames.state }).from(liveGames).where(eq(liveGames.code, code)).limit(1) : [];
  if (!g || g.state === "ended") return NextResponse.json({ existe: false });
  return NextResponse.json({ existe: true, exigeNome: !g.allowAnon });
}
