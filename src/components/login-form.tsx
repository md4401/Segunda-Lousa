"use client";
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Form, Field, SubmitButton } from "@/components/form";
import { loginAction, requestLoginLinkAction } from "@/lib/auth-actions";

const provedor = (email: string) => {
  const d = email.split("@")[1]?.toLowerCase() ?? "";
  if (/gmail|googlemail/.test(d)) return ["Abrir Gmail", "https://mail.google.com"] as const;
  if (/outlook|hotmail|live|msn/.test(d)) return ["Abrir Outlook", "https://outlook.live.com/mail"] as const;
  return null;
};

export function LoginForm({ next, linkOn, reset }: { next: string; linkOn: boolean; reset?: boolean }) {
  const [modo, setModo] = useState<"link" | "senha">(linkOn ? "link" : "senha");
  const [email, setEmail] = useState("");
  const [enviado, setEnviado] = useState(false);
  const [erro, setErro] = useState("");
  const [esperar, setEsperar] = useState(0);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (esperar <= 0) return;
    const t = setTimeout(() => setEsperar((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [esperar]);

  function enviar(e?: React.FormEvent) {
    e?.preventDefault();
    setErro("");
    const fd = new FormData();
    fd.set("email", email); fd.set("next", next);
    start(async () => {
      const r = await requestLoginLinkAction(null, fd);
      if (r?.error) { setErro(r.error); return; }
      setEnviado(true); setEsperar(60);
    });
  }

  if (enviado) {
    const p = provedor(email);
    return (
      <div>
        <button type="button" className="auth-back" onClick={() => setEnviado(false)}><span aria-hidden>←</span> Voltar</button>
        <div className="auth-icon" aria-hidden>✉</div>
        <h1 className="auth-h">Verifique seu e-mail</h1>
        <p className="auth-p">Enviamos um link de acesso para <strong className="text-ink">{email}</strong>. Ele vale por 15 minutos e funciona uma única vez.</p>
        <p className="auth-note">Abra o link neste mesmo aparelho para entrar.</p>
        {p && <a className="auth-ghost" href={p[1]} target="_blank" rel="noreferrer">{p[0]} <span aria-hidden>↗</span></a>}
        <div className="auth-row">
          <span className="auth-p !m-0">Não chegou? {esperar > 0 ? <span className="opacity-70">Reenviar em {esperar}s</span> : <button type="button" className="link-btn !p-0" onClick={() => enviar()} disabled={pending}>Reenviar</button>}</span>
          <button type="button" className="link-btn" onClick={() => { setEnviado(false); setModo("senha"); }}>Entrar com senha</button>
        </div>
        {erro && <p className="err mt-3" role="alert">{erro}</p>}
      </div>
    );
  }

  return (
    <div>
      <h1 className="auth-h">Entrar</h1>
      <p className="auth-p">{modo === "link" ? "Receba um link no e-mail e entre sem precisar de senha." : "Entre com seu e-mail e senha."}</p>
      {reset && <p className="card-tint mb-4 text-sm">Senha alterada. Entre com a nova senha.</p>}
      {modo === "link" ? (
        <form onSubmit={enviar} className="auth-form">
          <Field label="E-mail" name="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <button type="submit" className="btn auth-cta" disabled={pending || !email}>{pending ? "Enviando…" : "✉ Enviar link de acesso"}</button>
          {erro && <p className="err" role="alert">{erro}</p>}
          <button type="button" className="auth-alt" onClick={() => setModo("senha")}>Entrar com senha</button>
        </form>
      ) : (
        <Form action={loginAction} className="auth-form">
          <input type="hidden" name="next" value={next} />
          <Field label="E-mail" name="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Field label="Senha" name="password" type="password" required autoComplete="current-password" />
          <SubmitButton className="btn auth-cta" pendingLabel="Entrando…">Entrar</SubmitButton>
          <div className="auth-row"><Link href="/recuperar" className="text-sm">Esqueci minha senha</Link>
            {linkOn && <button type="button" className="auth-alt !mt-0" onClick={() => setModo("link")}>Receber link por e-mail</button>}</div>
        </Form>
      )}
      <p className="auth-legal">Ao entrar, você concorda com nossos <Link href="/termos">Termos</Link> e a <Link href="/privacidade">Política de Privacidade</Link>.</p>
    </div>
  );
}
