import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { Form, Field, SubmitButton } from "@/components/form";
import { resetAction } from "@/lib/auth-actions";

export const metadata = { title: "Nova senha" };

export default async function Redefinir({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  if (!token) return <AuthShell topText="Lembrou a senha?" topLabel="Entrar" topHref="/entrar"><p className="err">Link inválido.</p><Link href="/recuperar">Pedir novo link</Link></AuthShell>;
  return (
    <AuthShell topText="Lembrou a senha?" topLabel="Entrar" topHref="/entrar">
      <h1 className="auth-h">Criar nova senha</h1>
      <Form action={resetAction} className="auth-form">
        <input type="hidden" name="token" value={token} />
        <Field label="Nova senha" name="password" type="password" required autoComplete="new-password" hint="Mínimo de 8 caracteres, com letras e números." />
        <SubmitButton className="btn auth-cta">Salvar nova senha</SubmitButton>
      </Form>
    </AuthShell>
  );
}
