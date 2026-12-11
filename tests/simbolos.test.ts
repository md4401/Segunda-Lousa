import { describe, expect, it } from "vitest";
import { paraFonte } from "@/lib/core/simbolos";

const latin = (cp: number) => (cp >= 32 && cp < 127) || (cp >= 0xa0 && cp <= 0xff);
describe("paraFonte", () => {
  it("mantém o que a fonte tem", () => expect(paraFonte("Qual é a velocidade, em m/s²?", latin)).toBe("Qual é a velocidade, em m/s²?"));
  it("letras matemáticas viram letras comuns", () => expect(paraFonte("𝑝(𝑥) = 2𝑥3 + 𝑎𝑥2", latin)).toBe("p(x) = 2x3 + ax2"));
  it("Ω depois de número é ohm", () => expect(paraFonte("um resistor de 10 Ω", latin)).toBe("um resistor de 10 ohm"));
  it("Ω sozinho é Omega e grego vira nome", () => { expect(paraFonte("conjunto Ω", latin)).toBe("conjunto Omega"); expect(paraFonte("ângulo α = 30°", latin)).toBe("ângulo alfa = 30°"); });
  it("operadores e conjuntos", () => expect(paraFonte("x ≤ 3 e A ∪ B ⊂ C, ∞", latin)).toBe("x <= 3 e A uniao B contido em C, infinito"));
  it("sobrescrito e subscrito", () => expect(paraFonte("x⁻¹ + H₂O", (cp) => cp < 0x80)).toBe("x^-1 + H2O"));
  it("o que não tem tradução vira ?", () => expect(paraFonte("a ܤ b", latin)).toBe("a ? b"));
  it("remove caracteres invisíveis", () => expect(paraFonte("a​b", latin)).toBe("ab"));
});
