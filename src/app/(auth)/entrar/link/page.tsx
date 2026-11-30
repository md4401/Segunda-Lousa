import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { Form, SubmitButton } from "@/components/form";
import { consumeLoginLinkAction } from "@/lib/auth-actions";

export const metadata = { title: "Entrar com link" };

/** O link do e-mail só abre esta tela; o acesso é concluído pelo botão (evita que leitores de e-mail gastem o link). */
export default async function EntrarLink({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const confirmar = async (_: unknown, __: FormData) => { "use server"; return consumeLoginLinkAction(token ?? ""); };
  return (
    <AuthShell topText="Ainda não tem conta?" topLabel="Criar conta" topHref="/criar-conta">
      <h1 className="auth-h">Confirmar acesso</h1>
      {token ? (
        <>
          <p className="auth-p">Toque no botão para entrar na sua conta.</p>
          <Form action={confirmar as never} className="auth-form"><SubmitButton className="btn auth-cta" pendingLabel="Entrando…">Entrar na Segunda Lousa</SubmitButton></Form>
        </>
      ) : <p className="err">Link inválido. <Link href="/entrar">Pedir um novo</Link></p>}
    </AuthShell>
  );
}
