"use client";
import { useEffect, useState, useTransition } from "react";
import { resendVerificationByEmailAction } from "@/lib/auth-actions";

export function VerifyPending({ email }: { email: string }) {
  const [esperar, setEsperar] = useState(60);
  const [aviso, setAviso] = useState("");
  const [pending, start] = useTransition();
  useEffect(() => {
    if (esperar <= 0) return;
    const t = setTimeout(() => setEsperar((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [esperar]);
  const d = email.split("@")[1]?.toLowerCase() ?? "";
  const webmail = /gmail|googlemail/.test(d) ? (["Abrir Gmail", "https://mail.google.com"] as const) : /outlook|hotmail|live|msn/.test(d) ? (["Abrir Outlook", "https://outlook.live.com/mail"] as const) : null;
  return (
    <div>
      <div className="auth-icon" aria-hidden>✉</div>
      <h1 className="auth-h">Confirme seu e-mail</h1>
      <p className="auth-p">Enviamos um link de confirmação para {email ? <strong className="text-ink">{email}</strong> : "o seu e-mail"}. Abra o link para ativar a conta e entrar. Ele vale por 3 dias.</p>
      {webmail && <a className="auth-ghost" href={webmail[1]} target="_blank" rel="noreferrer">{webmail[0]} <span aria-hidden>↗</span></a>}
      <div className="auth-row">
        <span className="auth-p !m-0">Não chegou? {esperar > 0 ? <span className="opacity-70">Reenviar em {esperar}s</span> : (
          <button type="button" className="link-btn !p-0" disabled={pending || !email} onClick={() => start(async () => { const r = await resendVerificationByEmailAction(email); setAviso(r.ok ? "Enviamos um novo link." : "Aguarde um pouco antes de pedir outro."); setEsperar(60); })}>Reenviar</button>)}</span>
        <a href="/entrar" className="text-sm">Voltar para entrar</a>
      </div>
      {aviso && <p className="ok mt-3" role="status">{aviso}</p>}
    </div>
  );
}
