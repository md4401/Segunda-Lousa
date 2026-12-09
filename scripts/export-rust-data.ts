// Exporta as tabelas de dados (TypeScript é a fonte) para rust/core/data/*.json, embutidas no núcleo Rust.
// Rodar: pnpm tsx scripts/export-rust-data.ts   (tests/rust-data.test.ts confere se está em dia)
import { writeFileSync, mkdirSync } from "node:fs";
import { ENTITIES } from "../src/lib/core/search";
import { TOPICOS } from "../src/lib/core/topicos";
import { TEMAS } from "../src/lib/core/classificacao";

export const DATA = { entities: [...ENTITIES, ...TOPICOS], topicIds: TOPICOS.map((e) => e.id), temas: TEMAS };
mkdirSync("rust/core/data", { recursive: true });
for (const [k, v] of Object.entries(DATA)) writeFileSync(`rust/core/data/${k}.json`, JSON.stringify(v) + "\n");
console.log("ok", Object.keys(DATA).join(","));
