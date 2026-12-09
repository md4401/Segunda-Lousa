import { describe, it, expect, vi } from "vitest";
import { readFileSync } from "node:fs";
vi.mock("server-only", () => ({}));
import { ENTITIES } from "@/lib/core/search";
import { TOPICOS } from "@/lib/core/topicos";
import { TEMAS } from "@/lib/core/classificacao";

// As tabelas de dados moram em TypeScript e são exportadas para o núcleo Rust (pnpm tsx scripts/export-rust-data.ts).
// Se este teste falhar, rode o export e depois ./scripts/build-rust.sh.
const lido = (n: string) => JSON.parse(readFileSync(`rust/core/data/${n}.json`, "utf8"));
describe("dados embutidos no núcleo Rust", () => {
  it("entities.json e topicIds.json refletem search.ts + topicos.ts", () => {
    expect(lido("entities")).toEqual(JSON.parse(JSON.stringify([...ENTITIES, ...TOPICOS])));
    expect(lido("topicIds")).toEqual(TOPICOS.map((e) => e.id));
  });
  it("temas.json reflete classificacao.ts", () => expect(lido("temas")).toEqual(JSON.parse(JSON.stringify(TEMAS))));
});
