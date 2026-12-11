import { describe, expect, it } from "vitest";
import { reflowEnunciado } from "@/lib/core/reflow";

describe("reflowEnunciado", () => {
  it("junta a frase quebrada pela coluna do PDF", () => {
    expect(reflowEnunciado("A Dinâmica é um ramo da Física que se dedica ao estudo\ndas causas do movimento dos corpos.")).toBe("A Dinâmica é um ramo da Física que se dedica ao estudo das causas do movimento dos corpos.");
  });
  it("junta através de linha em branco quando a frase não terminou", () => {
    expect(reflowEnunciado("Um\n\ndos principais responsáveis por seu desenvolvimento")).toBe("Um dos principais responsáveis por seu desenvolvimento");
  });
  it("mantém parágrafos e listas", () => {
    const t = "Leia as afirmativas.\nI. A Terra é redonda.\nII. O Sol é uma estrela.\n( ) Verdadeiro\n( ) Falso";
    expect(reflowEnunciado(t)).toBe(t);
    expect(reflowEnunciado("Primeiro parágrafo.\n\nSegundo parágrafo.")).toBe("Primeiro parágrafo.\n\nSegundo parágrafo.");
  });
  it("tira cabeçalho de página do caderno no meio do enunciado", () => {
    expect(reflowEnunciado("Texto do enunciado.\nSSA – 3ª FASE 2º DIA\nContinua aqui.")).toBe("Texto do enunciado.\nContinua aqui.");
    expect(reflowEnunciado("5. SSA – 3ª FASE 2º DIA\nA figura ilustra")).toBe("A figura ilustra");
  });
  it("junta quando a linha termina em palavra solta (de, a, que)", () => {
    expect(reflowEnunciado("surgiram a Finlândia, a\nEstônia, a Letônia, a Lituânia e a\nPolônia. Além disso.")).toBe("surgiram a Finlândia, a Estônia, a Letônia, a Lituânia e a Polônia. Além disso.");
  });
  it("verso terminado em vírgula não é juntado ao seguinte", () => {
    const poema = "No meio do caminho tinha uma pedra,\ntinha uma pedra no meio do caminho,\ntinha uma pedra.";
    expect(reflowEnunciado(poema)).toBe(poema);
  });
  it("mantém parágrafos e listas", () => {
    const t = "Leia as afirmativas.\nI. A Terra é redonda.\nII. O Sol é uma estrela.\n( ) Verdadeiro\n( ) Falso";
    expect(reflowEnunciado(t)).toBe(t);
    expect(reflowEnunciado("Primeiro parágrafo.\n\nSegundo parágrafo.")).toBe("Primeiro parágrafo.\n\nSegundo parágrafo.");
  });
  it("tira cabeçalho de página do caderno no meio do enunciado", () => {
    expect(reflowEnunciado("Texto do enunciado.\nSSA – 3ª FASE 2º DIA\nContinua aqui.")).toBe("Texto do enunciado.\nContinua aqui.");
    expect(reflowEnunciado("5. SSA – 3ª FASE 2º DIA\nA figura ilustra")).toBe("A figura ilustra");
  });
  it("junta quando a linha termina em palavra solta (de, a, que)", () => {
    expect(reflowEnunciado("surgiram a Finlândia, a\nEstônia, a Letônia, a Lituânia e a\nPolônia. Além disso.")).toBe("surgiram a Finlândia, a Estônia, a Letônia, a Lituânia e a Polônia. Além disso.");
  });
  it("preserva versos", () => {
    const poema = "No meio do caminho tinha uma pedra,\ntinha uma pedra no meio do caminho,\ntinha uma pedra\nno meio do caminho tinha uma pedra.";
    expect(reflowEnunciado(poema)).toBe("No meio do caminho tinha uma pedra,\ntinha uma pedra no meio do caminho,\ntinha uma pedra no meio do caminho tinha uma pedra.");
  });
  it("não mexe em texto sem quebras nem em vazio", () => {
    expect(reflowEnunciado("Uma linha só.")).toBe("Uma linha só.");
    expect(reflowEnunciado(null)).toBe("");
  });
  it("não junta título curto com parágrafo seguinte em maiúscula", () => {
    expect(reflowEnunciado("TEXTO I\nO autor afirma que")).toBe("TEXTO I\nO autor afirma que");
  });
});
