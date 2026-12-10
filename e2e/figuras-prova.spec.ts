import { test, expect } from "@playwright/test";
import { signup, sql } from "./helpers";
import path from "node:path";

async function novaProva(t: import("@playwright/test").Page) {
  await t.goto("/app/provas/montar");
  await t.getByLabel("Temas da prova").fill("porcentagem");
  await t.getByLabel("Disciplina").selectOption("matematica");
  await t.getByLabel("Quantas questões").fill("2");
  await t.getByRole("button", { name: "Montar prova" }).click();
  await t.waitForURL(/\/editar/, { timeout: 60_000 });
  return t.url().match(/provas\/([0-9a-f-]{36})/)![1];
}
const figs = async (id: string) => sql`select f.id, f.latex, f.width, f.mime, length(f.data) as bytes from question_images f join assessment_items i on i.id = f.assessment_item_id where i.assessment_id = ${id} order by f.position`;

test("Inserir imagem e fórmula na questão: aparece na prova, no PDF e no Word; remover; duplicar", async ({ page: t }) => {
  test.setTimeout(180_000);
  const email = await signup(t);
  const id = await novaProva(t);
  await sql`update subscriptions set plan = 'teacher' where org_id in (select m.org_id from memberships m join users u on u.id = m.user_id where u.email = ${email})`;
  await t.goto(`/app/provas/${id}`);
  await t.getByTestId("editar-questao").first().click();
  const painel = t.getByTestId("item-figuras");
  await expect(painel).toBeVisible();

  // imagem: arquivo inválido é recusado, PNG válido entra
  await painel.getByTestId("figura-arquivo").setInputFiles({ name: "x.png", mimeType: "image/png", buffer: Buffer.from("isto não é uma imagem") });
  await expect(painel.getByRole("alert")).toContainText(/Não consegui ler/);
  await painel.getByTestId("figura-arquivo").setInputFiles(path.join(process.cwd(), "e2e/fixtures/figura.png"));
  await expect(painel.getByText("Imagem inserida.")).toBeVisible({ timeout: 30_000 });
  expect((await figs(id)).length).toBe(1);
  expect((await figs(id))[0].latex).toBeNull();

  // fórmula: inválida não deixa inserir; válida mostra prévia e salva
  await painel.getByTestId("abrir-formula").click();
  await painel.getByLabel("Fórmula em LaTeX").fill("\\frac{1");
  await expect(t.getByTestId("previa-formula").getByRole("alert")).toContainText(/Fórmula inválida/);
  await expect(painel.getByTestId("salvar-formula")).toBeDisabled();
  await painel.getByLabel("Fórmula em LaTeX").fill("x = \\frac{-b \\pm \\sqrt{b^2-4ac}}{2a}");
  await expect(t.getByTestId("previa-formula").getByRole("img", { name: "Prévia da fórmula" })).toBeVisible();
  await painel.getByTestId("salvar-formula").click();
  await expect(painel.getByText("Fórmula inserida.")).toBeVisible({ timeout: 30_000 });
  const f = await figs(id);
  expect(f.length).toBe(2);
  expect(f[1].latex).toContain("\\frac");

  // o banco não mudou: nenhuma figura do banco ganhou essas imagens
  const nBank = await sql`select count(*)::int as n from question_images where assessment_item_id is null and id in (${f[0].id}, ${f[1].id})`;
  expect(nBank[0].n).toBe(0);

  // editar a fórmula
  await painel.getByRole("button", { name: "Editar fórmula" }).click();
  await painel.getByLabel("Fórmula em LaTeX").fill("\\sqrt{x}");
  await expect(t.getByTestId("previa-formula").getByRole("img")).toBeVisible();
  await painel.getByTestId("salvar-formula").click();
  await expect(painel.getByText("Fórmula atualizada.")).toBeVisible({ timeout: 30_000 });
  expect((await figs(id))[1].latex).toBe("\\sqrt{x}");

  // PDF e Word saem com as figuras (arquivo maior que sem elas) e o PDF abre
  const pdf = await t.request.get(`/api/export/prova?id=${id}&tipo=aluno&rascunho=1`);
  expect(pdf.status()).toBe(200);
  const pdfBytes = (await pdf.body()).length;
  if (process.env.SAVE_PDF) (await import("node:fs")).writeFileSync(process.env.SAVE_PDF, await pdf.body());
  const docx = await t.request.get(`/api/export/prova?id=${id}&tipo=aluno&rascunho=1&formato=docx`);
  expect(docx.status()).toBe(200);
  expect((await docx.body()).includes(Buffer.from("word/media/"))).toBe(true);

  // duplicar leva as figuras
  await t.goto("/app/provas");
  await t.locator(`form button[title*="uplicar"], form button:has-text("Duplicar")`).first().click();
  await t.waitForURL(/\/app\/provas\/[0-9a-f-]{36}/);
  const copia = t.url().match(/provas\/([0-9a-f-]{36})/)![1];
  expect(copia).not.toBe(id);
  expect((await figs(copia)).length).toBe(2);
  expect((await figs(id)).length).toBe(2);

  // remover uma figura própria apaga o arquivo; remover a do banco só esconde
  await t.goto(`/app/provas/${id}?editar=${(await sql`select id from assessment_items where assessment_id = ${id} order by position limit 1`)[0].id}`);
  await t.getByTestId("item-figuras").getByRole("button", { name: /Remover imagem 1/ }).click();
  await expect.poll(async () => (await figs(id)).length).toBe(1);
  const pdf2 = await t.request.get(`/api/export/prova?id=${id}&tipo=aluno&rascunho=1`);
  expect((await pdf2.body()).length).toBeLessThan(pdfBytes);
});

test("Figura do banco some só desta prova e volta com 'Mostrar de novo'", async ({ page: t }) => {
  test.setTimeout(180_000);
  await signup(t);
  const id = await novaProva(t);
  const [it] = await sql`select i.id, i.question_id from assessment_items i where i.assessment_id = ${id} order by position limit 1`;
  const [fig] = (await sql`insert into question_images (question_id, width, height, data) values (${it.question_id}, 10, 10, ${"\\x89504e470d0a1a0a"}::bytea) returning id`) as { id: string }[];
  await t.goto(`/app/provas/${id}?editar=${it.id}`);
  const painel = t.getByTestId("item-figuras");
  await expect(painel.getByText("Figura do banco")).toBeVisible();
  await painel.getByRole("button", { name: /Remover imagem 1/ }).click();
  await expect(painel.getByText(/1 figura\(s\) do banco escondida/)).toBeVisible({ timeout: 30_000 });
  expect((await sql`select count(*)::int as n from question_images where id = ${fig.id}`)[0].n).toBe(1); // o banco não foi tocado
  await painel.getByRole("button", { name: "Mostrar de novo" }).click();
  await expect(painel.getByText("Figura do banco")).toBeVisible({ timeout: 30_000 });
  await sql`delete from question_images where id = ${fig.id}`;
});
