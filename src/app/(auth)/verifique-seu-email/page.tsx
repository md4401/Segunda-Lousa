import { AuthShell } from "@/components/auth-shell";
import { VerifyPending } from "@/components/verify-pending";

export const metadata = { title: "Confirme seu e-mail" };

export default async function VerifiqueSeuEmail({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const { email } = await searchParams;
  return (
    <AuthShell topText="Já confirmou?" topLabel="Entrar" topHref="/entrar">
      <VerifyPending email={email ?? ""} />
    </AuthShell>
  );
}
