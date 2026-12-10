"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { estadoAction, tentarDeNovoAction, type Estado } from "../actions";
import type { Meta } from "@/lib/core/deck";

const PASSOS = [
  { id: "Entendendo o pedido", texto: "Entendendo o pedido" },
  { id: "Escrevendo os slides", texto: "Escrevendo os slides e as notas de fala" },
  { id: "Buscando as fotos", texto: "Buscando fotos livres para ilustrar" },
  { id: "Pronto", texto: "Montando a apresentação" },
];

/** Tela de acompanhamento: mostra o pedido e em que etapa a geração está. Recarrega sozinha quando termina. */
export function Acompanhar({ id, titulo, meta, inicial }: { id: string; titulo: string; meta?: Meta; inicial: Estado }) {
  const router = useRouter();
  const [e, setE] = useState<Estado>(inicial);
  const [tentando, setTentando] = useState(false);
  useEffect(() => {
    if (e.status === "pronto") { router.refresh(); return; }
    if (e.status === "erro") return;
    const t = setInterval(async () => { const r = await estadoAction(id).catch(() => null); if (r) setE(r); }, 2500);
    return () => clearInterval(t);
  }, [e.status, id, router]);
  const etapa = e.etapa === "Ajustando o roteiro" ? "Escrevendo os slides" : e.etapa;
  const atual = Math.max(0, PASSOS.findIndex((p) => p.id === etapa));
  const resumo = [meta?.disciplina && `Disciplina: ${meta.disciplina}`, meta?.ano && `Ano: ${meta.ano}`, meta?.minutos && `Duração: ${meta.minutos} minutos`, meta?.idioma && `Idioma: ${meta.idioma}`].filter(Boolean);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="card-tint">
        <p className="hint mb-1">Seu pedido</p>
        <p className="font-semibold">{meta?.assunto ?? titulo}</p>
        {resumo.length > 0 && <p className="hint mt-1">{resumo.join(" · ")}</p>}
        {meta?.detalhes && <p className="mt-2 text-sm">{meta.detalhes}</p>}
        {meta?.anexo && <p className="hint mt-2">Arquivo de apoio: {meta.anexo}</p>}
      </div>
      {e.status === "erro" ? (
        <div className="card-danger" role="alert">
          <p className="font-semibold">Não consegui gerar a apresentação.</p>
          <p className="mt-1 text-sm">{e.erro ?? "Algo deu errado."}</p>
          <div className="mt-3 flex gap-2">
            {meta && <button type="button" className="btn btn-sm" disabled={tentando} onClick={async () => { setTentando(true); const r = await tentarDeNovoAction(id); if (r.erro) setE({ status: "erro", erro: r.erro }); else setE({ status: "gerando", etapa: "Entendendo o pedido" }); setTentando(false); }}>Tentar de novo</button>}
            <Link className="btn btn-ghost btn-sm" href="/app/apresentacoes/nova">Mudar o pedido</Link>
          </div>
        </div>
      ) : (
        <div className="card" aria-live="polite">
          <p className="mb-3 font-semibold">Gerando sua apresentação…</p>
          <ol className="space-y-2.5">
            {PASSOS.map((p, k) => {
              const s = k < atual ? "feito" : k === atual ? "atual" : "depois";
              return (
                <li key={p.id} data-s={s} className="gera-passo flex items-center gap-3 text-sm">
                  <span aria-hidden className={`gera-dot grid h-5 w-5 place-items-center rounded-full text-[11px] text-white ${s === "feito" ? "bg-ok" : s === "atual" ? "bg-brand" : "bg-line"}`}>{s === "feito" ? "✓" : ""}</span>
                  <span className={s === "depois" ? "text-ink-soft" : "font-medium"}>{p.texto}</span>
                </li>);
            })}
          </ol>
          <p className="hint mt-4">Costuma levar de 1 a 2 minutos. Pode sair desta página: a apresentação fica na sua Biblioteca quando terminar.</p>
        </div>
      )}
    </div>
  );
}
