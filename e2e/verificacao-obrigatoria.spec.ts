import { test, expect } from "@playwright/test";
import { uid, PASSWORD, lastDevEmail, linkFrom } from "./helpers";

// Só roda com REQUIRE_EMAIL_VERIFICATION=true (o servidor de teste padrão não envia e-mails).
test.skip(process.env.REQUIRE_EMAIL_VERIFICATION !== "true", "verificação obrigatória desligada");

test("conta só entra depois de confirmar o e-mail", async ({ page }) => {
  const email = `verif-${uid()}@test.questeca.dev`;
  await page.goto("/criar-conta");
  await page.getByLabel("Nome").fill("Prof Verificação");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(PASSWORD);
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByRole("heading", { name: "Confirme seu e-mail" })).toBeVisible();
  await page.goto("/app");
  await expect(page).toHaveURL(/entrar/); // sem sessão
  // senha certa, e-mail não confirmado: cai na tela de confirmação
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Confirme seu e-mail" })).toBeVisible();
  // confirma pelo link e entra
  const mail = await lastDevEmail(email);
  await page.goto(linkFrom(mail.text));
  await expect(page.getByRole("heading", { name: "E-mail confirmado" })).toBeVisible();
  await page.goto("/entrar");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL(/\/app|\/cadastro/);
  await expect(page.getByText(/Confirme seu e-mail \(/)).toHaveCount(0);
});
