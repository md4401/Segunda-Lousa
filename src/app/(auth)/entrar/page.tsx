import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { AuthShell } from "@/components/auth-shell";
import { getCtx } from "@/lib/session";
import { emailEnabled } from "@/lib/email";

export const metadata = { title: "Entrar" };

export default async function Entrar({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const sp = await searchParams;
  if (await getCtx()) redirect("/app");
  return (
    <AuthShell topText="Ainda não tem conta?" topLabel="Criar conta" topHref="/criar-conta">
      <LoginForm next={sp.next ?? ""} linkOn={emailEnabled()} reset={!!sp.reset} />
    </AuthShell>
  );
}
