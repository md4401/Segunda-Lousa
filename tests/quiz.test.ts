import { describe, expect, it } from "vitest";
import { alinharImagens, ehVF, encerradas, escolherTime, modoValido, placarTimes, sobrevivente, temSobrenome, VF_OPCOES } from "@/lib/core/quiz-modos";
import { lerQuizGerado, promptDoQuiz } from "@/lib/core/quiz-gerar";
import { validarPerguntas, gerarCodigo, lerPerguntas, normalizarCodigo, pontosDaResposta, perguntasParaTexto, ranking } from "@/lib/core/quiz";

describe("quiz ao vivo", () => {
  it("pontua mais quem responde mais rápido e zera erros", () => {
    expect(pontosDaResposta(true, 0, 20)).toBe(1000);
    expect(pontosDaResposta(true, 10000, 20)).toBe(750);
    expect(pontosDaResposta(true, 20000, 20)).toBe(500);
    expect(pontosDaResposta(false, 1000, 20)).toBe(0);
    expect(pontosDaResposta(true, 40000, 20)).toBe(0);
  });
  it("gera código de 6 caracteres sem ambíguos e normaliza o digitado", () => {
    const c = gerarCodigo(); expect(c).toMatch(/^[A-HJ-NP-Z2-9]{6}$/);
    expect(normalizarCodigo(" ab-c 123xyz ")).toBe("ABC123");
  });
  it("lê perguntas e valida", () => {
    const r = lerPerguntas("Quanto é 2+2? [30s]\n* 4\n- 3\n- 5\n\nCapital do Brasil?\n- SP\n* Brasília");
    expect(r.erros).toEqual([]);
    expect(r.perguntas).toHaveLength(2);
    expect(r.perguntas[0]).toMatchObject({ certa: 0, segundos: 30 });
    expect(r.perguntas[1]).toMatchObject({ certa: 1, segundos: 20 });
    expect(lerPerguntas(perguntasParaTexto(r.perguntas)).perguntas).toEqual(r.perguntas);
    expect(lerPerguntas("Sem opções").erros[0]).toMatch(/2 a 4/);
    expect(lerPerguntas("X?\n- a\n- b").erros[0]).toMatch(/certa/);
    expect(lerPerguntas("X?\n* a\n* b").erros[0]).toMatch(/mais de uma/);
  });
  it("ranking desempata pelo apelido", () => {
    const r = ranking([{ id: "1", nickname: "Bia", score: 10 }, { id: "2", nickname: "Ana", score: 10 }, { id: "3", nickname: "Caio", score: 20 }]);
    expect(r.map((x) => x.nickname)).toEqual(["Caio", "Ana", "Bia"]);
  });
  it("valida perguntas estruturadas", () => {
    const ok = validarPerguntas([{ texto: " 2+2? ", opcoes: ["3", "4"], certa: 1, segundos: 500 }]);
    expect(ok.erros).toEqual([]); expect(ok.perguntas[0]).toEqual({ texto: "2+2?", opcoes: ["3", "4"], certa: 1, segundos: 120 });
    expect(validarPerguntas([{ texto: "x", opcoes: ["a", "b"], certa: 5 }]).erros[0]).toMatch(/certa/);
    expect(validarPerguntas([{ texto: "x", opcoes: ["a", ""], certa: 0 }]).erros[0]).toMatch(/branco/);
    expect(validarPerguntas([{ texto: "", opcoes: ["a", "b"], certa: 0 }]).erros[0]).toMatch(/enunciado/);
    expect(validarPerguntas("lixo").perguntas).toEqual([]);
  });
});

describe("quiz ao vivo: modos de partida", () => {
  it("valida o modo e equilibra os times", () => {
    expect(modoValido("times")).toBe("times"); expect(modoValido("xyz")).toBe("classico");
    expect(escolherTime({})).toBe("amarelo"); expect(escolherTime({ amarelo: 1 })).toBe("azul"); expect(escolherTime({ amarelo: 2, azul: 2 })).toBe("amarelo");
  });
  it("placar de times usa a média dos membros", () => {
    const r = placarTimes([{ team: "amarelo", score: 1000 }, { team: "amarelo", score: 500 }, { team: "azul", score: 900 }]);
    expect(r[0]).toMatchObject({ id: "azul", media: 900, pos: 1 }); expect(r[1]).toMatchObject({ id: "amarelo", media: 750, membros: 2 });
  });
  it("sobrevivência: só vive quem acertou tudo que já encerrou", () => {
    expect(encerradas("lobby", -1)).toBe(0); expect(encerradas("question", 2)).toBe(2); expect(encerradas("results", 2)).toBe(3);
    expect(sobrevivente([], 0)).toBe(true);
    expect(sobrevivente([{ q: 0, correct: true }, { q: 1, correct: true }], 2)).toBe(true);
    expect(sobrevivente([{ q: 0, correct: true }, { q: 1, correct: false }], 2)).toBe(false);
    expect(sobrevivente([{ q: 0, correct: true }], 2)).toBe(false);
  });
  it("reconhece verdadeiro/falso, imagens e nome completo", () => {
    expect(ehVF({ opcoes: VF_OPCOES })).toBe(true); expect(ehVF({ opcoes: ["a", "b"] })).toBe(false);
    const ok = "data:image/jpeg;base64,AAAA";
    expect(alinharImagens([ok, "javascript:x", 5], 4)).toEqual([ok, null, null, null]);
    expect(temSobrenome("Ana Souza")).toBe(true); expect(temSobrenome("Ana")).toBe(false);
  });
  it("lê o quiz gerado pela IA e converte V/F", () => {
    const r = lerQuizGerado('texto {"titulo":"Cubismo","perguntas":[{"tipo":"quiz","texto":"Q1?","opcoes":["a","b","c","d"],"certa":2},{"tipo":"vf","texto":"Afirmação","certa":false},{"tipo":"quiz","texto":"ruim","opcoes":["a"],"certa":0}]} fim');
    expect(r?.titulo).toBe("Cubismo"); expect(r?.perguntas).toHaveLength(2);
    expect(r?.perguntas[1]).toMatchObject({ opcoes: VF_OPCOES, certa: 1 });
    expect(lerQuizGerado("sem json")).toBeNull();
    expect(promptDoQuiz({ tema: "X", serie: "9º ano", dificuldade: "medio", quantidade: 8, contexto: "", idioma: "Português do Brasil", anexo: { nome: "a.pdf", texto: "conteúdo" } }).user).toContain("conteúdo");
  });
});
