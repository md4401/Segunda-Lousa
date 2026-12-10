import { eq } from "drizzle-orm";
import { db } from "@/db";
import { liveGames } from "@/db/schema";
import { normalizarCodigo } from "@/lib/core/quiz";
import { imagemValida } from "@/lib/core/quiz-modos";

/** Imagem da pergunta `q` do jogo com o código dado (a mesma que professor e alunos veem na tela). */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const [g] = await db.select({ imagens: liveGames.imagens }).from(liveGames).where(eq(liveGames.code, normalizarCodigo(u.searchParams.get("code") ?? ""))).limit(1);
  const d = g?.imagens?.[Number(u.searchParams.get("q"))];
  if (!imagemValida(d)) return new Response("Sem imagem.", { status: 404 });
  const m = d.match(/^data:(image\/[a-z]+);base64,(.*)$/)!;
  return new Response(Buffer.from(m[2], "base64"), { headers: { "content-type": m[1], "cache-control": "public, max-age=3600" } });
}
