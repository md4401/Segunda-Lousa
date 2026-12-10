import { test, expect } from "@playwright/test";
import { signup, sql } from "./helpers";
import path from "node:path";

// Editor único da prova: abas Avaliação | Banco | Gerar com IA | Importar. Gerar e Importar precisam do servidor falso de IA (E2E_AI_MOCK=1).
async function novaProva(t: import("@playwright/test").Page) {
  await t.goto("/app/provas/montar");
  await t.getByLabel("Temas da prova").fill("porcentagem");
  await t.getByLabel("Disciplina").selectOption("matematica");
  await t.getByLabel("Quantas questões").fill("2");
  await t.getByRole("button", { name: "Montar prova" }).click();
  await t.waitForURL(/\/editar/, { timeout: 60_000 });
  return t.url().match(/provas\/([0-9a-f-]{36})/)![1];
}

test("Cabeçalho e abas do editor único; Banco adiciona sem sair da aba", async ({ page: t }) => {
  test.setTimeout(120_000);
  await signup(t);
  const id = await novaProva(t);
  await t.goto(`/app/provas/${id}`);
  await expect(t.getByRole("button", { name: "Adaptar" })).toBeVisible();
  for (const n of ["Baixar", "Configurar aplicação"]) await expect(t.getByRole("link", { name: n })).toBeVisible();
  await expect(t.getByRole("link", { name: /^Avaliação \(\d+\)$/ })).toBeVisible();
  await t.getByRole("link", { name: "Banco de questões", exact: true }).click();
  await t.waitForURL(new RegExp(`/provas/${id}/banco`));
  await expect(t.getByRole("heading", { name: "Banco de questões", level: 1 })).toHaveCount(0); // sem o título da página do banco
  const antes = await sql`select count(*)::int as n from assessment_items where assessment_id = ${id}`;
  const add = t.getByRole("button", { name: "Adicionar à prova" }).first();
  if (await add.count()) {
    await add.click();
    await expect.poll(async () => (await sql`select count(*)::int as n from assessment_items where assessment_id = ${id}`)[0].n).toBe(antes[0].n + 1);
    await expect(t).toHaveURL(new RegExp(`/provas/${id}/banco`)); // permanece na aba
    await expect(t.getByTestId("ja-na-prova").first()).toBeVisible();
  }
  // busca dentro da aba mantém a prova
  await t.getByLabel("Buscar questões").fill("porcentagem");
  await t.keyboard.press("Enter");
  await t.waitForURL(new RegExp(`/provas/${id}/banco\\?`));
});

test.describe("com IA falsa", () => {
  test.skip(!process.env.E2E_AI_MOCK, "defina E2E_AI_MOCK=1 com o servidor falso de IA");

  test("Gerar com IA: pede permissão e, liberada, adiciona questões marcadas", async ({ page: t }) => {
    test.setTimeout(120_000);
    const email = await signup(t);
    const id = await novaProva(t);
    await t.goto(`/app/provas/${id}/gerar`);
    await expect(t.getByText(/está desligada/)).toBeVisible();
    await sql`update users set prefs = prefs || '{"gizCriaQuestoes": true}'::jsonb where email = ${email}`;
    await t.reload();
    await t.getByLabel("Assunto").fill("Dom Casmurro");
    await t.getByLabel("Quantas questões").selectOption("2");
    await t.getByRole("button", { name: "Gerar questões" }).click();
    await expect(t.getByText(/2 questão\(ões\) criada\(s\)/)).toBeVisible({ timeout: 60_000 });
    const r = await sql`select count(*)::int as n from assessment_items i join questions q on q.id = i.question_id where i.assessment_id = ${id} and q.origin = 'ia'`;
    expect(r[0].n).toBe(2);
  });

  test("Importar: lê DOCX, exige gabarito, adiciona só as selecionadas", async ({ page: t }) => {
    test.setTimeout(120_000);
    await signup(t);
    const id = await novaProva(t);
    const antes = (await sql`select count(*)::int as n from assessment_items where assessment_id = ${id}`)[0].n;
    await t.goto(`/app/provas/${id}/importar`);
    await t.locator("#imp-file").setInputFiles(path.join(process.cwd(), "e2e/fixtures/prova-importar.docx"));
    await expect(t.getByText(/2 questão\(ões\) encontrada\(s\)/)).toBeVisible({ timeout: 60_000 });
    await expect(t.getByText(/1 questão\(ões\) discursiva/)).toBeVisible();
    // a 2ª veio sem gabarito: o botão fica desabilitado até marcar
    const btn = t.getByRole("button", { name: /^Adicionar 2 à prova$/ });
    await expect(btn).toBeDisabled();
    await expect(t.getByText("Marque a alternativa correta.", { exact: true })).toBeVisible();
    await t.locator('input[name="g1"]').nth(1).check(); // B) 14
    await expect(btn).toBeEnabled();
    await btn.click();
    await expect(t.getByText(/2 questão\(ões\) adicionada\(s\)/)).toBeVisible({ timeout: 30_000 });
    const itens = await sql`select q.answer, q.origin, q.owner_org_id is not null as privada from assessment_items i join questions q on q.id = i.question_id where i.assessment_id = ${id} and q.exam like 'Importada de%' order by i.position`;
    expect(itens.map((x) => x.answer)).toEqual(["B", "B"]);
    expect(itens.every((x) => x.origin === "professor" && x.privada)).toBe(true);
    const depois = (await sql`select count(*)::int as n from assessment_items where assessment_id = ${id}`)[0].n;
    expect(depois).toBe(antes + 2);
  });

  test("Importar: arquivo inválido mostra erro legível", async ({ page: t }) => {
    await signup(t);
    const id = await novaProva(t);
    await t.goto(`/app/provas/${id}/importar`);
    await t.locator("#imp-file").setInputFiles({ name: "x.pdf", mimeType: "application/pdf", buffer: Buffer.from("não é pdf") });
    await expect(t.getByRole("alert")).toBeVisible({ timeout: 30_000 });
  });
});

test("Editar questão no cartão: texto, alternativas, gabarito, dificuldade, pontos, justificativa e resolução", async ({ page: t }) => {
  test.setTimeout(150_000);
  await signup(t);
  const id = await novaProva(t);
  await t.goto(`/app/provas/${id}`);
  const antes = (await sql`select i.id, q.answer, jsonb_array_length(q.alternatives) as n from assessment_items i join questions q on q.id = i.question_id where i.assessment_id = ${id} order by i.position limit 1`)[0];
  await t.getByTestId("editar-questao").first().click();
  const ed = t.getByTestId("editor-questao");
  await expect(ed).toBeVisible();
  const alvo = antes.answer === "B" ? "A" : "B"; // uma letra diferente da do banco
  // enunciado
  const enun = ed.getByRole("textbox", { name: /Enunciado da questão 1/ });
  await enun.click(); await t.keyboard.press("Control+A"); await t.keyboard.type("Quanto é 2 + 3?");
  await ed.getByRole("button", { name: "Inserir ²" }).first().click(); // símbolo seguro para o PDF
  // alternativas: só 2, correta diferente da do banco
  while (await ed.getByRole("button", { name: /Remover alternativa/ }).count() > 2) await ed.getByRole("button", { name: /Remover alternativa/ }).last().click();
  await expect(ed.getByRole("button", { name: /Remover alternativa/ }).first()).toBeDisabled();
  await ed.getByTestId("alt-0").click(); await t.keyboard.press("Control+A"); await t.keyboard.type("4");
  await ed.getByTestId("alt-1").click(); await t.keyboard.press("Control+A"); await t.keyboard.type("5");
  await ed.getByRole("radio", { name: `Marcar alternativa ${alvo} como correta` }).click();
  await ed.getByRole("button", { name: "+ Adicionar resposta" }).click();
  await ed.getByTestId("alt-2").click(); await t.keyboard.type("6");
  await ed.getByLabel("Dificuldade").selectOption("5");
  await ed.getByRole("button", { name: "Aumentar pontos" }).click();
  await ed.getByLabel("Exigir justificativa").check();
  await ed.getByRole("button", { name: /Gabarito e resolução/ }).click();
  const res = ed.getByRole("textbox", { name: "Resolução comentada" });
  await res.click(); await t.keyboard.type("Soma simples: 2 + 3 = 5.");
  await ed.getByRole("button", { name: "Salvar questão" }).click();
  await expect(t.getByTestId("editor-questao")).toHaveCount(0, { timeout: 30_000 });
  const dep = (await sql`select i.override, i.points::float as pts from assessment_items i where i.id = ${antes.id}`)[0];
  expect(dep.override.answer).toBe(alvo);
  expect(dep.override.alternatives.map((a: { text: string }) => a.text)).toEqual(["4", "5", "6"]);
  expect(dep.override.difficulty).toBe(5);
  expect(dep.override.justify).toBe(true);
  expect(dep.override.resolution).toContain("2 + 3 = 5");
  expect(dep.override.statement).toContain("Quanto é 2 + 3?²");
  // a visualização mostra o texto novo e a correta
  await expect(t.getByText("Quanto é 2 + 3?").first()).toBeVisible();
  await expect(t.locator("article[aria-label='Questão 1']").getByText("(correta)")).toHaveCount(1);
  await expect(t.getByText(/Exige justificativa/)).toBeVisible();
  // o banco não muda
  const q = (await sql`select q.answer, jsonb_array_length(q.alternatives) as n from questions q join assessment_items i on i.question_id = q.id where i.id = ${antes.id}`)[0];
  expect(q.answer).toBe(antes.answer); expect(q.n).toBe(antes.n);
  // "Editar texto" continua funcionando e preserva gabarito/resolução
  await t.goto(`/app/provas/${id}/editar`);
  await expect(t.getByRole("textbox", { name: /Alternativa C da questão 1/ })).toBeVisible();
  await t.getByRole("textbox", { name: /Alternativa A da questão 1/ }).click(); await t.keyboard.type(" (ok)");
  await t.keyboard.press("Control+S");
  await expect(t.getByText(/Salvo às/)).toBeVisible({ timeout: 15_000 });
  const ap = (await sql`select i.override from assessment_items i where i.id = ${antes.id}`)[0];
  expect(ap.override.answer).toBe(alvo); expect(ap.override.resolution).toContain("2 + 3 = 5"); expect(ap.override.alternatives[0].text).toContain("(ok)");
  // a prévia gera os arquivos com a edição (PDF do aluno e do professor)
  const r1 = await t.request.get(`/api/export/prova?id=${id}&rascunho=1&tipo=aluno`);
  expect(r1.status()).toBe(200);
  const r2 = await t.request.get(`/api/export/prova?id=${id}&rascunho=1&tipo=professor`);
  expect(r2.status()).toBe(200);
});

test.describe("Adaptar (IA falsa)", () => {
  test.skip(!process.env.E2E_AI_MOCK, "defina E2E_AI_MOCK=1 com o servidor falso de IA");

  test("Adaptar sem alunos específicos: 1 versão padrão vira uma cópia adaptada; a original não muda", async ({ page: t }) => {
    test.setTimeout(150_000);
    await signup(t);
    const id = await novaProva(t);
    const orig = (await sql`select i.override, q.statement from assessment_items i join questions q on q.id = i.question_id where i.assessment_id = ${id} order by i.position limit 1`)[0];
    await t.goto(`/app/provas/${id}`);
    await t.getByTestId("adaptar").click();
    const dlg = t.getByRole("dialog", { name: "Adaptar prova" });
    await expect(dlg.getByText("Documentos sobre os alunos")).toBeVisible();
    await expect(dlg.getByText(/descartamos em seguida/)).toBeVisible();
    await dlg.getByRole("button", { name: /Ver o que cada aluno precisa/ }).click();
    await expect(dlg.getByText("1 versão(ões) sugerida(s)")).toBeVisible();
    await expect(dlg.getByText("Comando em destaque")).toBeVisible();
    await dlg.getByRole("button", { name: /Continuar com 1 versão/ }).click();
    await expect(dlg.getByText("Como cada versão vai chegar")).toBeVisible();
    await dlg.getByLabel(/Letra ampliada/).check();
    await dlg.getByRole("button", { name: "Gerar 1 versão(ões)" }).click();
    await expect(dlg.getByText("1 versão(ões) criada(s)")).toBeVisible({ timeout: 90_000 });
    const nova = (await sql`select a.id, a.title, a.layout from assessments a where a.layout->'adaptation'->>'de' = ${id}`);
    expect(nova).toHaveLength(1);
    expect(nova[0].layout.adaptation.bigFont).toBe(true);
    expect(nova[0].layout.adaptation.tags).toContain("Comando em destaque");
    const its = await sql`select override from assessment_items where assessment_id = ${nova[0].id} order by position`;
    expect(its.length).toBeGreaterThan(0);
    expect(its.every((x) => x.override.statement.startsWith("{b}Adaptado:{/b}"))).toBe(true);
    // original intacta
    const dep = (await sql`select i.override from assessment_items i where i.assessment_id = ${id} order by i.position limit 1`)[0];
    expect(dep.override).toEqual(orig.override);
    // a cópia abre com selo "Adaptada" e o PDF usa letra ampliada
    await t.goto(`/app/provas/${nova[0].id}`);
    await expect(t.getByText("Adaptada").first()).toBeVisible();
    const r = await t.request.get(`/api/export/prova?id=${nova[0].id}&rascunho=1&tipo=aluno`);
    expect(r.status()).toBe(200);
  });

  test("Adaptar contando sobre os alunos: a GizIA sugere 2 versões e o professor pode ajustar", async ({ page: t }) => {
    test.setTimeout(150_000);
    await signup(t);
    const id = await novaProva(t);
    await t.goto(`/app/provas/${id}`);
    await t.getByTestId("adaptar").click();
    const dlg = t.getByRole("dialog", { name: "Adaptar prova" });
    await dlg.getByLabel("Conte sobre os alunos").fill("Um aluno se perde em textos longos; outro lê devagar.");
    await dlg.getByRole("button", { name: /Ver o que cada aluno precisa/ }).click();
    await expect(dlg.getByText("2 versão(ões) sugerida(s)")).toBeVisible({ timeout: 60_000 });
    await dlg.getByRole("button", { name: "Remover Texto em blocos" }).click();
    await dlg.getByRole("checkbox", { name: /Versão 2/ }).uncheck();
    await dlg.getByRole("button", { name: /Continuar com 1 versão/ }).click();
    await dlg.getByRole("button", { name: "Gerar 1 versão(ões)" }).click();
    await expect(dlg.getByText("1 versão(ões) criada(s)")).toBeVisible({ timeout: 90_000 });
    const nova = await sql`select a.layout from assessments a where a.layout->'adaptation'->>'de' = ${id}`;
    expect(nova).toHaveLength(1);
    expect(nova[0].layout.adaptation.tags).not.toContain("Texto em blocos");
    expect(nova[0].layout.adaptation.tags).toContain("Comando em destaque");
  });
});

test("Editar com IA: propõe nova redação, o professor confere e só então salva; dá para desfazer", async ({ page: t }) => {
  test.skip(!process.env.E2E_AI_MOCK, "defina E2E_AI_MOCK=1 com o servidor falso de IA");
  test.setTimeout(150_000);
  await signup(t);
  const id = await novaProva(t);
  await t.goto(`/app/provas/${id}`);
  const it = (await sql`select i.id from assessment_items i where i.assessment_id = ${id} order by i.position limit 1`)[0];
  await t.getByTestId("editar-questao").first().click();
  const ed = t.getByTestId("editor-questao");
  await ed.getByRole("button", { name: /Editar com IA/ }).click();
  await ed.getByRole("menuitem", { name: "Simplificar a linguagem" }).click();
  await expect(ed.getByText(/A GizIA reescreveu a questão/)).toBeVisible({ timeout: 60_000 });
  await expect(ed.getByRole("textbox", { name: /Enunciado/ })).toContainText("Versão IA: Quanto é 10 dividido por 2?");
  await expect(ed.getByTestId("alt-2")).toBeVisible();
  await expect(ed.getByRole("radio", { name: /alternativa B como correta/ })).toHaveAttribute("aria-checked", "true");
  // nada foi salvo ainda
  expect((await sql`select override from assessment_items where id = ${it.id}`)[0].override).toBeNull();
  // desfazer volta ao texto anterior
  await ed.getByRole("button", { name: "Desfazer" }).click();
  await expect(ed.getByRole("textbox", { name: /Enunciado/ })).not.toContainText("Versão IA");
  // refaz e salva
  await ed.getByRole("button", { name: /Editar com IA/ }).click();
  await ed.getByLabel("Pedido para a GizIA").fill("Troque os números");
  await ed.getByRole("button", { name: "Ir", exact: true }).click();
  await expect(ed.getByText(/A GizIA reescreveu a questão/)).toBeVisible({ timeout: 60_000 });
  await ed.getByRole("button", { name: "Salvar questão" }).click();
  await expect(t.getByTestId("editor-questao")).toHaveCount(0, { timeout: 30_000 });
  const ov = (await sql`select override from assessment_items where id = ${it.id}`)[0].override;
  expect(ov.alternatives.map((a: { text: string }) => a.text)).toEqual(["2", "5", "8"]);
  expect(ov.statement).toContain("Versão IA");
});
