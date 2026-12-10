"use client";
import Link from "next/link";
import { useState } from "react";
import { Modal } from "@/components/ui/modal";
import { ADAPT_TAGS } from "@/lib/adaptar";
import { sugerirVersoesAction, gerarVersoesAction } from "@/app/app/provas/[id]/adaptar/actions";

type V = { id: string; nome: string; para: string; tags: string[]; pedidos: string[]; ativa: boolean; fonteGrande: boolean };
const PASSOS = ["Material e alunos", "O que cada aluno precisa", "Como receber"] as const;

export function AdaptButton({ assessmentId, title, total, iaOk }: { assessmentId: string; title: string; total: number; iaOk: boolean }) {
  const [open, setOpen] = useState(false);
  const [passo, setPasso] = useState(0);
  const [alunos, setAlunos] = useState("");
  const [docs, setDocs] = useState<File[]>([]);
  const [versoes, setVersoes] = useState<V[]>([]);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState<{ id: string; nome: string; adaptadas: number; total: number }[] | null>(null);
  const [aviso, setAviso] = useState<string | undefined>();
  const [mostrar, setMostrar] = useState<string | null>(null);

  const fechar = () => { setOpen(false); if (feito) { setPasso(0); setFeito(null); setVersoes([]); } };
  const ativas = versoes.filter((v) => v.ativa);
  const set = (id: string, p: Partial<V>) => setVersoes((l) => l.map((v) => (v.id === id ? { ...v, ...p } : v)));

  const continuar = async () => {
    setBusy(true); setErro(null);
    const fd = new FormData(); fd.set("alunos", alunos); docs.forEach((f) => fd.append("docs", f));
    try {
      const r = await sugerirVersoesAction(assessmentId, fd);
      if (!r.ok) setErro(r.error);
      else { setVersoes(r.versoes.map((v) => ({ ...v, ativa: true, fonteGrande: false }))); setPasso(1); }
    } catch { setErro("Não consegui enviar. Verifique o tamanho dos arquivos (até 4 MB no total) e tente de novo."); }
    setBusy(false);
  };
  const gerar = async () => {
    setBusy(true); setErro(null);
    try {
      const r = await gerarVersoesAction(assessmentId, ativas.map((v) => ({ nome: v.nome, para: v.para, tags: v.tags, pedidos: v.pedidos, fonteGrande: v.fonteGrande })));
      if (!r.ok) setErro(r.error); else { setFeito(r.criadas); setAviso(r.aviso); }
    } catch { setErro("A geração demorou ou falhou. Veja em Provas se alguma versão foi criada antes de tentar de novo."); }
    setBusy(false);
  };
  const novaVersao = () => setVersoes((l) => [...l, { id: `v${Date.now()}`, nome: `Versão ${l.length + 1}`, para: "", tags: ["Comando em destaque", "Texto em blocos"], pedidos: [], ativa: true, fonteGrande: false }]);

  return (
    <>
      <button type="button" className="btn btn-ghost" onClick={() => { setOpen(true); setPasso(0); setErro(null); }} data-testid="adaptar">Adaptar</button>
      <Modal open={open} onClose={fechar} title="Adaptar prova" solid wide>
        <div className="mb-4 grid grid-cols-3 border-b border-line text-center text-sm" role="tablist" aria-label="Passos da adaptação">
          {PASSOS.map((p, n) => <span key={p} role="tab" aria-selected={passo === n && !feito} className={`border-b-2 px-2 py-2 ${passo === n && !feito ? "border-brand font-semibold text-ink" : "border-transparent text-ink-soft"}`}>{n + 1}. {p}</span>)}
        </div>
        {!iaOk ? <p className="text-sm">Adaptar usa a GizIA, e ela não está ativada nesta instalação.</p> : feito ? (
          <div className="space-y-3" role="status">
            <p className="text-lg font-semibold">{feito.length} versão(ões) criada(s)</p>
            <p className="hint">A prova original não mudou. Cada versão é uma cópia que você pode revisar, editar e baixar.</p>
            <ul className="space-y-2">{feito.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line p-3"><span><strong>{c.nome}</strong> <span className="hint">· {c.adaptadas} de {c.total} questões adaptadas</span></span>
                <span className="flex gap-3"><Link className="btn btn-sm" href={`/app/provas/${c.id}`}>Revisar</Link><Link className="btn btn-ghost btn-sm" href={`/app/provas/${c.id}/previa`}>Baixar</Link></span></li>))}</ul>
            {aviso && <p className="card-amber text-sm">{aviso}</p>}
            <button type="button" className="btn btn-ghost" onClick={fechar}>Fechar</button>
          </div>
        ) : passo === 0 ? (
          <div className="space-y-4">
            <div><p className="text-sm text-ink-soft">Conte para quem é a adaptação. Antes de gerar, mostramos o que cada aluno precisa.</p></div>
            <div className="rounded-lg border border-line p-3"><p className="font-semibold">{title}</p><p className="hint">{total} questão(ões)</p></div>
            <div className="field"><label htmlFor="ad-alunos">Conte sobre os alunos</label>
              <textarea id="ad-alunos" className="input" style={{ minHeight: 110 }} maxLength={3000} value={alunos} onChange={(e) => setAlunos(e.target.value)} placeholder="Ex.: um aluno se perde em textos longos e responde melhor com imagens; outro lê devagar e precisa de mais tempo." />
              <span className="hint">Como eles leem, o que ajuda, o que atrapalha. Pedidos sobre o material também valem. Prefira não colocar nomes completos nem diagnósticos.</span></div>
            <div className="field"><label htmlFor="ad-docs">Documentos sobre os alunos <span className="muted font-normal">(opcional)</span></label>
              <input id="ad-docs" type="file" multiple accept=".pdf,.docx" className="input" onChange={(e) => setDocs(Array.from(e.target.files ?? []).slice(0, 3))} />
              <span className="hint">PEI, laudo ou relatório, em PDF ou DOCX (até 4 MB no total). Lemos esses documentos só para entender os alunos e descartamos em seguida: eles não ficam salvos.</span></div>
            {erro && <p className="text-sm text-danger" role="alert">{erro}</p>}
            <div className="flex justify-end"><button type="button" className="btn" disabled={busy} onClick={() => void continuar()}>{busy ? "Lendo…" : "Ver o que cada aluno precisa →"}</button></div>
          </div>
        ) : passo === 1 ? (
          <div className="space-y-3">
            <h3 className="text-xl">{versoes.length} versão(ões) sugerida(s)</h3>
            <p className="text-sm text-ink-soft">{alunos.trim() || docs.length ? "Agrupamos os alunos por necessidade parecida. " : "Sem um aluno específico, sugerimos adaptações que ajudam qualquer leitor. "}Ajuste o que muda como quiser.</p>
            {versoes.map((v) => (
              <div key={v.id} className="space-y-2 rounded-xl border border-line p-3">
                <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={v.ativa} onChange={(e) => set(v.id, { ativa: e.target.checked })} />{v.nome}{v.para && <span className="badge badge-gray font-normal">{v.para}</span>}</label>
                <p className="text-sm font-semibold">O que muda</p>
                <div className="flex flex-wrap items-center gap-2">
                  {v.tags.map((t) => <span key={t} className="badge">{t}<button type="button" className="ml-1" aria-label={`Remover ${t}`} onClick={() => set(v.id, { tags: v.tags.filter((x) => x !== t) })}>×</button></span>)}
                  {ADAPT_TAGS.some((t) => !v.tags.includes(t.id)) && (
                    <select aria-label={`Adicionar adaptação à ${v.nome}`} className="input !w-auto !py-0.5 text-sm" value="" onChange={(e) => { if (e.target.value) set(v.id, { tags: [...v.tags, e.target.value] }); }}>
                      <option value="">+ Adicionar</option>{ADAPT_TAGS.filter((t) => !v.tags.includes(t.id)).map((t) => <option key={t.id} value={t.id}>{t.id}</option>)}</select>)}
                </div>
                <div className="field !mb-0"><label htmlFor={`ped-${v.id}`} className="text-sm">Pedidos sobre o material <span className="muted font-normal">(opcional)</span></label>
                  <input id={`ped-${v.id}`} className="input" maxLength={200} value={v.pedidos[0] ?? ""} onChange={(e) => set(v.id, { pedidos: e.target.value ? [e.target.value] : [] })} placeholder="Ex.: usar exemplos do dia a dia" /></div>
              </div>))}
            <button type="button" className="btn btn-ghost btn-sm" disabled={versoes.length >= 4} onClick={novaVersao}>+ Criar outra versão</button>
            {erro && <p className="text-sm text-danger" role="alert">{erro}</p>}
            <div className="flex justify-between"><button type="button" className="btn btn-ghost" onClick={() => setPasso(0)}>← Voltar</button>
              <button type="button" className="btn" disabled={!ativas.length || ativas.some((v) => !v.tags.length)} onClick={() => setPasso(2)}>Continuar com {ativas.length} versão(ões) →</button></div>
          </div>
        ) : (
          <div className="space-y-3">
            <h3 className="text-xl">Como cada versão vai chegar</h3>
            <p className="text-sm text-ink-soft">Cada versão vira uma cópia da prova, pronta para revisar e baixar em PDF ou Word. A original não muda.</p>
            {ativas.map((v) => (
              <div key={v.id} className="space-y-2 rounded-xl border border-line p-3">
                <p className="font-semibold">{v.nome}{v.para ? ` · ${v.para}` : ""}</p>
                <div className="rounded-lg border border-line p-2 text-sm"><strong>Prova adaptada</strong> <span className="badge badge-gray">PDF e Word</span> <span className="badge badge-gray">Impressa ou digital</span></div>
                <label className="flex items-center gap-2 font-normal text-sm"><input type="checkbox" checked={v.fonteGrande} onChange={(e) => set(v.id, { fonteGrande: e.target.checked })} />Letra ampliada no PDF (+20%)</label>
                <button type="button" className="link-btn" aria-expanded={mostrar === v.id} onClick={() => setMostrar(mostrar === v.id ? null : v.id)}>Mostrar adaptações {mostrar === v.id ? "▴" : "▾"}</button>
                {mostrar === v.id && <ul className="list-disc pl-5 text-sm">{v.tags.map((t) => <li key={t}><strong>{t}:</strong> {ADAPT_TAGS.find((x) => x.id === t)?.dica}</li>)}{v.pedidos.map((p) => <li key={p}>Pedido: {p}</li>)}</ul>}
              </div>))}
            <p className="hint">A GizIA reescreve o texto sem mudar números, dados nem a resposta certa. Confira cada versão antes de aplicar. Gasta créditos.</p>
            {erro && <p className="text-sm text-danger" role="alert">{erro}</p>}
            <div className="flex justify-between"><button type="button" className="btn btn-ghost" disabled={busy} onClick={() => setPasso(1)}>← Voltar</button>
              <button type="button" className="btn" disabled={busy} onClick={() => void gerar()}>{busy ? "Gerando…" : `Gerar ${ativas.length} versão(ões)`}</button></div>
          </div>
        )}
      </Modal>
    </>
  );
}
