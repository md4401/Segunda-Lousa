"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

const KEY = "sl-cookies-ok";

/** Aviso de cookies (LGPD). Hoje só usamos o cookie essencial de sessão; sem rastreamento nem publicidade. */
export function CookieNotice() {
  const [show, setShow] = useState(false);
  useEffect(() => { try { if (!localStorage.getItem(KEY)) setShow(true); } catch { setShow(true); } }, []);
  if (!show) return null;
  const ok = () => { try { localStorage.setItem(KEY, "1"); } catch {} setShow(false); };
  return (
    <div role="region" aria-label="Aviso de cookies" className="fixed inset-x-3 bottom-3 z-[60] mx-auto max-w-xl rounded-2xl bg-white p-4 shadow-2xl ring-1 ring-line sm:left-auto sm:right-4 sm:mx-0">
      <p className="text-sm text-ink">Usamos apenas cookies essenciais para manter você logado e o site funcionando. Não usamos cookies de publicidade nem de rastreamento. <Link href="/privacidade" className="font-semibold text-brand-dark underline">Política de privacidade</Link></p>
      <div className="mt-3 flex justify-end"><button type="button" onClick={ok} className="btn btn-sm">Entendi</button></div>
    </div>
  );
}
