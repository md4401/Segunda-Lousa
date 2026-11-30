import { AuthShell } from "@/components/auth-shell";
import { Form, Field, SubmitButton } from "@/components/form";
import { forgotAction } from "@/lib/auth-actions";
import { emailEnabled } from "@/lib/email";

export const metadata = { title: "Recuperar acesso" };

export default function Recuperar() {
  return (
    <AuthShell topText="Lembrou a senha?" topLabel="Entrar" topHref="/entrar">
      <h1 className="auth-h">Recuperar acesso</h1>
      <p className="auth-p">Informe o e-mail da conta. Enviaremos um link válido por 1 hora.</p>
      {!emailEnabled() && <p className="card-amber mt-4 text-sm">O envio de e-mails ainda não foi configurado neste ambiente. Entre em contato com o suporte para redefinir sua senha.</p>}
      <Form action={forgotAction} className="auth-form">
        <Field label="E-mail" name="email" type="email" required autoComplete="email" />
        <SubmitButton className="btn auth-cta">Enviar instruções</SubmitButton>
      </Form>
    </AuthShell>
  );
}
