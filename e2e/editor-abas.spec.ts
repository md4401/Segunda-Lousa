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
  for (const n of ["Adaptar", "Baixar", "Configurar aplicação"]) await expect(t.getByRole("link", { name: n })).toBeVisible();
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
