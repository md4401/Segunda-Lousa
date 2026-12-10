import { describe, it, expect } from "vitest";
import { isSomatorio } from "@/lib/somatorio";
describe("isSomatorio", () => {
  it("reconhece itens 01,02,04…", () => expect(isSomatorio([{ key: "01" }, { key: "02" }, { key: "04" }])).toBe(true));
  it("não confunde A–E", () => expect(isSomatorio([{ key: "A" }, { key: "B" }])).toBe(false));
  it("vazio e discursiva", () => { expect(isSomatorio([])).toBe(false); expect(isSomatorio(undefined)).toBe(false); });
});
