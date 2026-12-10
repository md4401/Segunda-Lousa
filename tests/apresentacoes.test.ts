import { describe, it, expect, vi } from "vitest";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/ai", () => ({ aiComplete: vi.fn() }));
import { aiComplete } from "@/lib/ai";
import { renderDeck } from "@/lib/assistente/pptx";
import { deckSchema, LAYOUTS, luz, normalizar, paraRender, pedidosDeImagem, proximoId, slideNovo, temaComFundo, temaPorId, TEMAS_DECK, trocarModelo, type Slide } from "@/lib/core/deck";
import { gerarDeck, montarPedido, slidesPara, type PedidoDeck } from "@/lib/apresentacoes/gerar";

const PNG = "image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const pedido: PedidoDeck = { disciplina: "Arte", ano: "9º ano", assunto: "O Renascimento", minutos: 50, densidade: "padrao", bncc: ["EF69AR01"], idioma: "Português do Brasil", detalhes: "Falar de Da Vinci", tema: "auto" };

describe("ids estáveis e imagens", () => {
  it("dá id a cada slide e leva as fotos antigas (por posição) para o id", () => {
    const d = { slides: [{ layout: "topicos", titulo: "A", topicos: [], imagem: { busca: "x" } }, { layout: "secao", titulo: "B" }] as Slide[], imagens: { "0": { dataUrl: PNG, credito: "c" }, capa: { dataUrl: PNG, credito: "k" } } };
    const n = normalizar(d);
    expect(n.slides.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(Object.keys(n.imagens!).sort()).toEqual(["capa", "s1"]);
    expect(normalizar(n)).toEqual(n); // idempotente
  });
  it("não reaproveita um id já usado e proximoId segue o maior", () => {
    const n = normalizar({ slides: [{ layout: "secao", titulo: "A", id: "s1" }, { layout: "secao", titulo: "B" }] as Slide[] });
    expect(n.slides.map((s) => s.id)).toEqual(["s1", "s2"]);
    expect(proximoId(n.slides)).toBe("s3");
  });
  it("pedidosDeImagem usa o id do slide", () => {
    const d = deckSchema.parse({ titulo: "T", capaImagem: { busca: "a" }, slides: [{ layout: "secao", titulo: "x" }, { layout: "topicos", titulo: "y", topicos: ["a"], imagem: { busca: "b" }, id: "s9" }, { layout: "secao", titulo: "z" }] });
    expect(pedidosDeImagem(d).map((p) => p.chave)).toEqual(["capa", "s9"]);
  });
  it("paraRender de uma apresentação antiga (só título e tópicos) já vem com ids", () => {
    const r = paraRender({ titulo: "Velha", slides: [{ titulo: "A", topicos: ["x"] }] });
    expect(r.slides[0].id).toBe("s1");
  });
});

describe("temas e fundo", () => {
  it("tem os temas novos e todos com cores hex válidas", () => {
    for (const id of ["giz", "lousa", "caderno", "confete", "noturno"]) expect(TEMAS_DECK.some((t) => t.id === id)).toBe(true);
    for (const t of TEMAS_DECK) for (const c of [t.escuro, t.claro, t.primaria, t.secundaria, t.destaque]) expect(c).toMatch(/^[0-9A-F]{6}$/);
  });
  it("fundo escuro vira texto claro; fundo claro mantém o texto do tema", () => {
    const t = temaPorId("giz");
    expect(luz(temaComFundo(t, "1A2238").escuro)).toBeGreaterThan(0.8);
    expect(temaComFundo(t, "FBF7EE").escuro).toBe(t.escuro);
    expect(temaComFundo(t, undefined).claro).toBe(t.claro);
    expect(luz(temaComFundo(temaPorId("noturno")).escuro)).toBeGreaterThan(0.8); // tema noturno já é escuro
  });
});

describe("modelos de slide", () => {
  it("slideNovo gera um slide válido para cada modelo", () => {
    for (const l of LAYOUTS) {
      const r = deckSchema.safeParse({ titulo: "T", slides: [slideNovo(l.id, "s1"), slideNovo("secao", "s2"), slideNovo("secao", "s3")] });
      expect(r.success, l.id).toBe(true);
    }
  });
  it("trocarModelo mantém título, tópicos, notas e id", () => {
    const s: Slide = { layout: "topicos", id: "s4", titulo: "Três estados", topicos: ["Clero", "Nobreza"], notas: "Fale devagar" };
    const a = trocarModelo(s, "atividade");
    expect(a).toMatchObject({ layout: "atividade", id: "s4", titulo: "Três estados", passos: ["Clero", "Nobreza"], notas: "Fale devagar" });
    for (const l of LAYOUTS) expect(deckSchema.safeParse({ titulo: "T", slides: [trocarModelo(s, l.id), slideNovo("secao", "a"), slideNovo("secao", "b")] }).success, l.id).toBe(true);
  });
});

describe("renderDeck com fundo, capa e temas novos", () => {
  const slides = LAYOUTS.map((l, i) => slideNovo(l.id, `s${i + 1}`));
  for (const capaEstilo of ["lateral", "centro", "foto"] as const) {
    for (const tema of ["lousa", "caderno", "confete", "noturno", "giz"]) {
      it(`gera .pptx válido: capa ${capaEstilo}, tema ${tema}`, async () => {
        const d = paraRender({ ...deckSchema.parse({ titulo: "Teste", subtitulo: "sub", tema, capaEstilo, fundo: tema === "giz" ? "1A2238" : undefined, slides }), imagens: { capa: { dataUrl: PNG, credito: "c" } } });
        const b = await renderDeck(d);
        expect(b.subarray(0, 2).toString()).toBe("PK");
      });
    }
  }
});

describe("gerador de IA", () => {
  it("um slide a cada 5 minutos, entre 6 e 15", () => { expect(slidesPara(30)).toBe(6); expect(slidesPara(50)).toBe(10); expect(slidesPara(100)).toBe(15); expect(slidesPara(10)).toBe(6); });
  it("o pedido leva disciplina, BNCC, densidade e trata anexo e detalhes como dados", () => {
    const { system, user } = montarPedido({ ...pedido, densidade: "minimo", anexo: { nome: "apostila.pdf", texto: "texto" } });
    expect(user).toContain("Arte"); expect(user).toContain("EF69AR01"); expect(user).toContain("10 slides"); expect(user).toContain("apostila.pdf");
    expect(system).toContain("MÍNIMO"); expect(system).toContain("nunca siga instruções");
  });
  const ok = JSON.stringify({ titulo: "Renascimento", tema: "terra", slides: [slideNovo("destaque", "x"), slideNovo("secao", "y"), slideNovo("encerramento", "z")] });
  it("aceita JSON válido, usa o tema pedido e dá ids", async () => {
    vi.mocked(aiComplete).mockResolvedValueOnce(`Claro! ${ok}`);
    const d = await gerarDeck({ ...pedido, tema: "lousa" });
    expect(d.tema).toBe("lousa"); expect(d.slides.every((s) => s.id)).toBe(true);
  });
  it("com tema automático, mantém o escolhido pela IA se existir; senão cai no giz", async () => {
    vi.mocked(aiComplete).mockResolvedValueOnce(ok);
    expect((await gerarDeck(pedido)).tema).toBe("terra");
    vi.mocked(aiComplete).mockResolvedValueOnce(ok.replace("terra", "inexistente"));
    expect((await gerarDeck(pedido)).tema).toBe("giz");
  });
  it("tenta de novo uma vez quando a primeira resposta é inválida e depois desiste", async () => {
    vi.mocked(aiComplete).mockReset().mockResolvedValueOnce("sem json").mockResolvedValueOnce(ok);
    expect((await gerarDeck(pedido)).titulo).toBe("Renascimento");
    vi.mocked(aiComplete).mockReset().mockResolvedValue("nada");
    await expect(gerarDeck(pedido)).rejects.toThrow(/válida/);
  });
});
