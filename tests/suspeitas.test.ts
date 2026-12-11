import { describe, expect, it } from "vitest";
import { suspeitasDaQuestao, temSuspeitaGrave, chaveDuplicata, outraDisciplina } from "@/lib/core/suspeitas";

const alts = (...t: string[]) => t.map((text, i) => ({ key: "ABCDE"[i], text }));
describe("suspeitasDaQuestao", () => {
  it("questão boa passa", () => expect(suspeitasDaQuestao({ statement: "Qual é a raiz da equação x² − 5x + 6 = 0 que é maior?", alternatives: alts("1", "2", "3", "4", "5"), subject: "matematica" })).toEqual([]));
  it("cabeçalho de área e de caderno", () => {
    expect(suspeitasDaQuestao({ statement: "CIÊNCIAS DA NATUREZA E SUAS TECNOLOGIAS Questões de 23 a 45 O Sol é um objeto celestial bastante comum.", alternatives: alts("a", "b", "c", "d") })).toContain("cabecalho-de-area");
    expect(suspeitasDaQuestao({ statement: "5. SSA – 3ª FASE 2º DIA A figura ilustra uma montagem experimental", alternatives: alts("a", "b", "c", "d") })).toContain("cabecalho-de-caderno");
  });
  it("direitos autorais, alternativa com nome de disciplina e começo com alternativa", () => {
    expect(suspeitasDaQuestao({ statement: "O cronômetro zerado. na totalidade ou em parte, sem a prévia autorização por escrito, estando o infrator sujeito à responsabilidade civil", alternatives: alts("a", "b") })).toContain("direitos-autorais");
    expect(suspeitasDaQuestao({ statement: "Qual o valor de x na equação anterior?", alternatives: alts("9", "4", "7", "3 Matemática") })).toContain("alternativa-com-disciplina");
    expect(suspeitasDaQuestao({ statement: "(C) πr + 2r (D) πr + r A função quadrática f é", alternatives: alts("1", "2") })).toContain("comeca-com-alternativa");
  });
  it("só instrução e texto corrompido", () => {
    expect(suspeitasDaQuestao({ statement: "FÍSICA Nas questões com respostas numéricas, considere o módulo da aceleração da gravidade como igual a 10 m/s2.", alternatives: alts("a", "b") })).toContain("so-instrucao");
    expect(suspeitasDaQuestao({ statement: "O triângulo ÀIrC é retângulo enl À, Se o seno alo ãnguro B é 0,8, quàI o valor da tangênEê do ânguIo r, podenos aflEmar quê:", alternatives: alts("0,25", "0,5") })).toContain("texto-corrompido");
    expect(suspeitasDaQuestao({ statement: "A esfera ܤܱܣ de centro O e raio r é tangente ao plano", alternatives: alts("a", "b") })).toContain("texto-corrompido");
  });
  it("símbolo perdido e apoio ausente", () => {
    expect(suspeitasDaQuestao({ statement: "É correto afirmar sobre a função quadrática que: o vértice é o ponto .", alternatives: alts("a", "b") })).toContain("simbolo-perdido");
    expect(suspeitasDaQuestao({ statement: "Na cena transcrita, a personagem vê, na linguagem escrita,", alternatives: alts("a", "b", "c", "d") })).toContain("enunciado-vazio-de-apoio");
    expect(suspeitasDaQuestao({ statement: "Na cena transcrita, a personagem vê, na linguagem escrita,", alternatives: alts("a", "b", "c", "d") }, { temFigura: true })).not.toContain("enunciado-vazio-de-apoio");
  });
  it("cita figura que não veio", () => {
    const q = { statement: "Considere o gráfico abaixo. Gráfico da curva de decaimento do C-14 Utilizando a datação, qual a idade?", alternatives: alts("a", "b", "c", "d") };
    expect(suspeitasDaQuestao(q)).toContain("figura-ausente");
    expect(suspeitasDaQuestao(q, { temFigura: true })).not.toContain("figura-ausente");
    expect(suspeitasDaQuestao({ statement: "Sobre o texto base, analise as afirmações apresentadas e assinale a CORRETA.", alternatives: alts("a", "b") })).toContain("enunciado-vazio-de-apoio");
  });
  it("outra disciplina com sinais fortes", () => {
    const txt = "A acroleína é um composto orgânico produzido pela reação química do glicerol; o ácido formado pela solução tem pH baixo e um mol de átomos";
    expect(outraDisciplina(txt, "matematica")).toBe("quimica");
    expect(outraDisciplina("Resolva a equação e calcule a probabilidade da matriz", "matematica")).toBeNull();
    expect(temSuspeitaGrave({ statement: txt, alternatives: alts("a", "b", "c", "d"), subject: "matematica" })).toBe(true);
  });
});
describe("chaveDuplicata", () => {
  it("acha a mesma questão com pontuação diferente", () => {
    const a = chaveDuplicata({ statement: "A função orgânica presente no composto abordado é: Questões de 06 a 20", alternatives: [] });
    const b = chaveDuplicata({ statement: "A função orgânica presente no composto abordado é — Questões de 06 a 20 Ciências", alternatives: [] });
    expect(a.slice(0, 40)).toBe(b.slice(0, 40));
  });
});
