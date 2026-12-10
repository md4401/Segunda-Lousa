"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SlideView } from "@/components/apresentacao/slide-view";
import { Player } from "@/components/apresentacao/player";
import { useToast } from "@/components/ui/toast";
import { CAPAS, FUNDOS, LAYOUTS, proximoId, slideNovo, TEMAS_DECK, TRANSICOES, temaPorId, trocarModelo, type Deck, type ImagemBaixada, type LayoutId, type Slide } from "@/lib/core/deck";
import { compartilharAction, duplicarApresentacaoAction, excluirApresentacaoAction, salvarApresentacaoAction, trocarFotoAction } from "../actions";

type D = Omit<Deck, "imagens">;
type Menu = null | "inserir" | "temas" | "fundo" | "capa" | "trans" | "compartilhar";
type Salvo = "salvo" | "pendente" | "salvando" | "erro";

const MAX_HIST = 60;

export function Editor({ id, inicial, imagens: imgsIniciais, publicToken }: { id: string; inicial: D; imagens: Record<string, ImagemBaixada>; publicToken: string | null }) {
  const avisar = useToast();
  const [deck, setDeck] = useState<D>(inicial);
  const [imagens, setImagens] = useState(imgsIniciais);
  const [sel, setSel] = useState(0); // 0 = capa; n = slide n (1…)
  const [menu, setMenu] = useState<Menu>(null);
  const [salvo, setSalvo] = useState<Salvo>("salvo");
  const [erroSalvar, setErroSalvar] = useState<string | null>(null);
  const [apresentando, setApresentando] = useState(false);
  const [token, setToken] = useState(publicToken);
  const [passado, setPassado] = useState<D[]>([]);
  const [futuro, setFuturo] = useState<D[]>([]);
  const [arrasto, setArrasto] = useState<number | null>(null);
  const [buscaFoto, setBuscaFoto] = useState<string | null>(null);
  const [buscando, setBuscando] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const ultimo = useRef(deck); ultimo.current = deck;
  const barra = useRef<HTMLDivElement>(null);
  const lastGroup = useRef<string | null>(null);

  const slide = sel > 0 ? deck.slides[sel - 1] : undefined;
  const chave = slide ? slide.id ?? String(sel - 1) : "capa";
  const deckCheio = useMemo<Deck>(() => ({ ...deck, imagens }), [deck, imagens]);

  // ---- salvar (com espera de 1,2 s depois da última mudança)
  const salvar = useCallback(async () => {
    clearTimeout(timer.current); timer.current = undefined;
    const d = ultimo.current;
    setSalvo("salvando");
    const r = await salvarApresentacaoAction(id, { titulo: d.titulo, subtitulo: d.subtitulo, tema: d.tema, capaImagem: d.capaImagem, fundo: d.fundo, capaEstilo: d.capaEstilo, transicao: d.transicao, slides: d.slides }).catch((): { ok?: true; erro?: string } => ({ erro: "Sem conexão." }));
    if (ultimo.current !== d) { setSalvo("pendente"); return false; }
    if (r.ok) { setSalvo("salvo"); setErroSalvar(null); return true; }
    setSalvo("erro"); setErroSalvar(r.erro ?? "Não foi possível salvar."); return false;
  }, [id]);
  const agendar = useCallback(() => { setSalvo("pendente"); clearTimeout(timer.current); timer.current = setTimeout(() => { void salvar(); }, 1200); }, [salvar]);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    const aviso = (e: BeforeUnloadEvent) => { if (salvo === "pendente" || salvo === "salvando" || salvo === "erro") e.preventDefault(); };
    window.addEventListener("beforeunload", aviso);
    return () => window.removeEventListener("beforeunload", aviso);
  }, [salvo]);

  /** Aplica uma mudança no deck, guardando o estado anterior para desfazer. `agrupar` junta digitação seguida num só passo. */
  const mudar = useCallback((fn: (d: D) => D, agrupar?: string) => {
    setDeck((d) => {
      const n = fn(d);
      if (n === d) return d;
      setPassado((p) => (agrupar && lastGroup.current === agrupar ? p : [...p.slice(-(MAX_HIST - 1)), d]));
      lastGroup.current = agrupar ?? null;
      setFuturo([]);
      return n;
    });
    agendar();
  }, [agendar]);
  const desfazer = () => { const p = passado.at(-1); if (!p) return; setFuturo((f) => [deck, ...f]); setPassado(passado.slice(0, -1)); setDeck(p); setSel((s) => Math.min(s, p.slides.length)); lastGroup.current = null; agendar(); };
  const refazer = () => { const f = futuro[0]; if (!f) return; setPassado((p) => [...p, deck]); setFuturo(futuro.slice(1)); setDeck(f); lastGroup.current = null; agendar(); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement;
      if (alvo.closest("input,textarea,select,[contenteditable]")) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") { e.preventDefault(); if (e.shiftKey) refazer(); else desfazer(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") { e.preventDefault(); refazer(); }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });
  useEffect(() => {
    if (!menu) return;
    const fora = (e: MouseEvent) => { if (!barra.current?.contains(e.target as Node)) setMenu(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setMenu(null); };
    document.addEventListener("mousedown", fora); document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", fora); document.removeEventListener("keydown", esc); };
  }, [menu]);

  // ---- operações em slides
  const setSlide = (fn: (s: Slide) => Slide, agrupar?: string) => { if (!slide) return; const i = sel - 1; mudar((d) => ({ ...d, slides: d.slides.map((s, k) => (k === i ? fn(s) : s)) }), agrupar ? `${agrupar}:${slide.id}` : undefined); };
  const inserir = (layout: LayoutId) => { const novo = slideNovo(layout, proximoId(deck.slides)); mudar((d) => ({ ...d, slides: [...d.slides.slice(0, sel), novo, ...d.slides.slice(sel)] })); setSel(sel + 1); setMenu(null); };
  const duplicar = () => { if (!slide) return; const c = { ...slide, id: proximoId(deck.slides) } as Slide; const im = imagens[chave]; if (im) setImagens((m) => ({ ...m, [c.id as string]: im })); mudar((d) => ({ ...d, slides: [...d.slides.slice(0, sel), c, ...d.slides.slice(sel)] })); setSel(sel + 1); };
  const excluir = () => { if (!slide || deck.slides.length <= 1) return; mudar((d) => ({ ...d, slides: d.slides.filter((_, k) => k !== sel - 1) })); setSel(Math.max(1, sel - 1)); };
  const mover = (de: number, para: number) => { if (de === para || para < 0 || para >= deck.slides.length) return; mudar((d) => { const l = [...d.slides]; const [x] = l.splice(de, 1); l.splice(para, 0, x); return { ...d, slides: l }; }); setSel(para + 1); };

  // ---- fotos
  const procurar = async (busca: string) => {
    setBuscando(true);
    const r = await trocarFotoAction(id, chave, busca);
    setBuscando(false);
    if (r.erro || !r.imagem) { avisar(r.erro ?? "Não achei foto.", "error"); return; }
    setImagens((m) => ({ ...m, [chave]: r.imagem! }));
    if (slide) setSlide((s) => ("imagem" in s ? { ...s, imagem: { ...(s.imagem ?? {}), busca } } as Slide : s));
    else mudar((d) => ({ ...d, capaImagem: { busca } }));
  };
  const tirarFoto = () => { setImagens((m) => { const { [chave]: _x, ...r } = m; void _x; return r; }); if (slide) setSlide((s) => { if (s.layout !== "topicos") return s; const { imagem: _i, ...r } = s; void _i; return r as Slide; }); else mudar((d) => ({ ...d, capaImagem: undefined })); };

  const baixar = async () => { if (salvo !== "salvo" && !(await salvar())) { avisar("Corrija o que impede de salvar antes de baixar.", "error"); return; } window.location.href = `/api/assistente/arquivo/${id}`; };
  const apresentar = async () => { if (salvo === "pendente") await salvar(); setApresentando(true); };
  const ligarLink = async (ligar: boolean) => { const r = await compartilharAction(id, ligar); if (r.erro) avisar(r.erro, "error"); else setToken(r.token ?? null); };
  const url = token && typeof window !== "undefined" ? `${window.location.origin}/apresentacao/${token}` : "";

  const t = temaPorId(deck.tema);
  const btn = (m: Exclude<Menu, null>, rotulo: string) => (
    <button type="button" className="btn btn-ghost btn-sm" aria-haspopup="true" aria-expanded={menu === m} onClick={() => setMenu(menu === m ? null : m)}>{rotulo} <span aria-hidden>▾</span></button>
  );
  const estado = salvo === "salvo" ? "Salvo" : salvo === "erro" ? "Não salvo" : "Salvando…";

  return (
    <div className="space-y-3">
      {/* barra de cima */}
      <div className="flex flex-wrap items-center gap-2">
        <Link href="/app/apresentacoes" className="btn btn-ghost btn-sm" aria-label="Voltar para apresentações">←</Link>
        <input aria-label="Título da apresentação" className="input !min-h-9 min-w-0 flex-1 !border-transparent !bg-transparent font-semibold sm:max-w-md" value={deck.titulo} maxLength={100} onChange={(e) => { const v = e.target.value; mudar((d) => ({ ...d, titulo: v }), "titulo"); }} />
        <span className={`text-xs ${salvo === "erro" ? "text-danger" : "text-ink-soft"}`} role="status">{estado}</span>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="relative">
            <button type="button" className="btn btn-ghost btn-sm" aria-expanded={menu === "compartilhar"} onClick={() => setMenu(menu === "compartilhar" ? null : "compartilhar")}>Compartilhar</button>
            {menu === "compartilhar" && (
              <div className="deck-menu !left-auto right-0 w-80 p-3">
                <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" checked={!!token} onChange={(e) => void ligarLink(e.target.checked)} /> Link público (só leitura)</label>
                <p className="hint mt-1">Quem tiver o link vê os slides sem entrar na conta. As notas de fala não aparecem.</p>
                {token && <div className="mt-2 flex gap-2"><input readOnly className="input !min-h-9 text-xs" value={url} onFocus={(e) => e.currentTarget.select()} aria-label="Link público" />
                  <button type="button" className="btn btn-sm" onClick={() => { void navigator.clipboard.writeText(url).then(() => avisar("Link copiado.", "success")); }}>Copiar</button></div>}
              </div>)}
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void apresentar()}>▶ Apresentar</button>
          <button type="button" className="btn btn-sm" onClick={() => void baixar()}>⬇ Baixar</button>
        </div>
      </div>

      {/* barra de ferramentas */}
      <div ref={barra} className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-white px-2 py-1.5">
        <button type="button" className="btn btn-ghost btn-sm" onClick={desfazer} disabled={!passado.length} aria-label="Desfazer" title="Desfazer (Ctrl+Z)">↶</button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={refazer} disabled={!futuro.length} aria-label="Refazer" title="Refazer (Ctrl+Y)">↷</button>
        <span className="mx-1 h-5 w-px bg-line" aria-hidden />
        <div className="relative">{btn("inserir", "+ Novo slide")}
          {menu === "inserir" && <div className="deck-menu">{LAYOUTS.map((l) => <button key={l.id} type="button" className="item" onClick={() => inserir(l.id)}>{l.nome}</button>)}</div>}</div>
        <div className="relative">{btn("temas", "Temas")}
          {menu === "temas" && (
            <div className="deck-menu w-[min(92vw,34rem)]"><div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {TEMAS_DECK.map((x) => (
                <button key={x.id} type="button" className="tema" aria-pressed={deck.tema === x.id} onClick={() => { mudar((d) => ({ ...d, tema: x.id })); setMenu(null); }} style={deck.tema === x.id ? { background: "var(--color-brand-tint)", borderColor: "var(--color-brand)" } : undefined}>
                  <span className="tema-prev"><SlideView deck={{ ...deckCheio, tema: x.id }} indice={sel} /></span><b>{x.nome}</b></button>))}
            </div></div>)}</div>
        <div className="relative">{btn("fundo", "Fundo")}
          {menu === "fundo" && (
            <div className="deck-menu"><p className="hint px-2 pb-1">Vale para os slides de fundo claro.</p>
              {FUNDOS.map((f) => (
                <button key={f.id} type="button" className="item" aria-current={(deck.fundo ?? "") === f.id} onClick={() => { mudar((d) => ({ ...d, fundo: f.id || undefined })); setMenu(null); }}>
                  <span aria-hidden className="h-5 w-5 rounded border border-line" style={{ background: `#${f.id || t.claro}` }} />{f.nome}</button>))}
            </div>)}</div>
        <div className="relative">{btn("capa", "Capa")}
          {menu === "capa" && (
            <div className="deck-menu w-[min(92vw,30rem)]"><div className="grid grid-cols-3 gap-2">
              {CAPAS.map((c) => (
                <button key={c.id} type="button" className="tema" aria-pressed={(deck.capaEstilo ?? "lateral") === c.id} onClick={() => { mudar((d) => ({ ...d, capaEstilo: c.id })); setSel(0); setMenu(null); }} style={(deck.capaEstilo ?? "lateral") === c.id ? { background: "var(--color-brand-tint)", borderColor: "var(--color-brand)" } : undefined}>
                  <span className="tema-prev"><SlideView deck={{ ...deckCheio, capaEstilo: c.id }} indice={0} /></span><b>{c.nome}</b></button>))}
            </div></div>)}</div>
        <div className="relative">{btn("trans", "Transições")}
          {menu === "trans" && (
            <div className="deck-menu">{TRANSICOES.map((x) => (
              <button key={x.id} type="button" className="item" aria-current={(deck.transicao ?? "nenhuma") === x.id} onClick={() => { mudar((d) => ({ ...d, transicao: x.id })); setMenu(null); }}>{x.nome}</button>))}
              <p className="hint px-2 pt-1">Aparecem ao apresentar e no link público. O PowerPoint baixado não leva transições.</p></div>)}</div>
      </div>

      <div className="grid gap-3 lg:grid-cols-[11rem_minmax(0,1fr)]">
        {/* miniaturas */}
        <nav aria-label="Slides" className="flex gap-2 overflow-x-auto pb-1 lg:max-h-[70vh] lg:flex-col lg:overflow-y-auto lg:overflow-x-hidden lg:pr-1">
          {Array.from({ length: deck.slides.length + 1 }, (_, i) => (
            <div key={i === 0 ? "capa" : deck.slides[i - 1].id ?? i} className="flex w-32 shrink-0 items-start gap-1.5 lg:w-full"
              draggable={i > 0} onDragStart={() => setArrasto(i - 1)} onDragOver={(e) => { if (arrasto !== null && i > 0) e.preventDefault(); }} onDrop={() => { if (arrasto !== null && i > 0) mover(arrasto, i - 1); setArrasto(null); }} onDragEnd={() => setArrasto(null)}>
              <span className="w-4 pt-1 text-right text-xs text-ink-soft">{i + 1}</span>
              <button type="button" className="slide-th" aria-current={sel === i} aria-label={i === 0 ? "Capa" : `Slide ${i + 1}`} onClick={() => setSel(i)} style={arrasto === i - 1 ? { opacity: 0.4 } : undefined}>
                <SlideView deck={deckCheio} indice={i} />
              </button>
            </div>))}
        </nav>

        <div className="min-w-0 space-y-3">
          <div className="overflow-hidden rounded-xl border border-line shadow-sm"><SlideView deck={deckCheio} indice={sel} /></div>

          <section className="card" aria-label={sel === 0 ? "Editar capa" : `Editar slide ${sel + 1}`}>
            {sel === 0 ? (
              <div className="space-y-3">
                <h2 className="text-base">Capa</h2>
                <Campo label="Título" valor={deck.titulo} max={100} onChange={(v) => mudar((d) => ({ ...d, titulo: v }), "titulo")} />
                <Campo label="Subtítulo" valor={deck.subtitulo ?? ""} max={120} onChange={(v) => mudar((d) => ({ ...d, subtitulo: v || undefined }), "subtitulo")} />
                <Foto temFoto={!!imagens.capa} busca={buscaFoto ?? deck.capaImagem?.busca ?? ""} onBusca={setBuscaFoto} buscando={buscando} onBuscar={(b) => void procurar(b)} onTirar={tirarFoto} credito={imagens.capa?.credito} />
              </div>
            ) : slide && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-sm font-semibold" htmlFor="modelo">Modelo</label>
                  <select id="modelo" className="input !min-h-9 !w-auto" value={slide.layout} onChange={(e) => setSlide((s) => trocarModelo(s, e.target.value as LayoutId))}>{LAYOUTS.map((l) => <option key={l.id} value={l.id}>{l.nome}</option>)}</select>
                  <div className="ml-auto flex flex-wrap gap-1.5">
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => mover(sel - 1, sel - 2)} disabled={sel < 2} aria-label="Mover para cima">↑</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => mover(sel - 1, sel)} disabled={sel >= deck.slides.length} aria-label="Mover para baixo">↓</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={duplicar}>Duplicar</button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={excluir} disabled={deck.slides.length <= 1}>Excluir</button>
                  </div>
                </div>
                <Campos s={slide} set={setSlide} />
                {(slide.layout === "imagem" || slide.layout === "topicos") && (
                  <Foto temFoto={!!imagens[chave]} busca={buscaFoto ?? ("imagem" in slide ? slide.imagem?.busca : "") ?? ""} onBusca={setBuscaFoto} buscando={buscando} onBuscar={(b) => void procurar(b)} onTirar={slide.layout === "topicos" ? tirarFoto : undefined} credito={imagens[chave]?.credito} adicionar={slide.layout === "topicos" && !("imagem" in slide && slide.imagem)} onAdicionar={() => { const b = slide.layout === "topicos" ? slide.titulo : ""; setSlide((s) => (s.layout === "topicos" ? { ...s, imagem: { busca: b } } : s)); setBuscaFoto(b); }} />)}
                <div className="field !mb-0"><label htmlFor="fundo-slide">Fundo deste slide</label>
                  <select id="fundo-slide" className="input !min-h-9 sm:!w-60" value={slide.fundo ?? ""} onChange={(e) => setSlide((s) => ({ ...s, fundo: e.target.value || undefined }))}>
                    <option value="">Igual ao da apresentação</option>{FUNDOS.filter((f) => f.id).map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}</select>
                  <span className="hint">Vale para slides de fundo claro (tópicos, número, comparação, linha do tempo, atividade e citação).</span></div>
                <div className="field !mb-0"><label htmlFor="notas">Notas de fala</label>
                  <textarea id="notas" className="input" style={{ minHeight: 84 }} maxLength={1500} value={slide.notas ?? ""} placeholder="O que você vai dizer neste slide (só você vê)." onChange={(e) => { const v = e.target.value; setSlide((s) => ({ ...s, notas: v || undefined }), "notas"); }} /></div>
              </div>)}
            {erroSalvar && <p className="err mt-3" role="alert">Não salvei: {erroSalvar} Corrija e tente de novo.</p>}
          </section>

          <details className="hint"><summary className="cursor-pointer">Outras ações</summary>
            <div className="mt-2 flex gap-2">
              <form action={() => duplicarApresentacaoAction(id)}><button className="btn btn-ghost btn-sm">Duplicar apresentação</button></form>
              <form action={() => excluirApresentacaoAction(id)} onSubmit={(e) => { if (!confirm("Excluir esta apresentação? Não dá para desfazer.")) e.preventDefault(); }}><button className="btn btn-ghost btn-sm !text-danger">Excluir apresentação</button></form>
            </div></details>
        </div>
      </div>
      {apresentando && <Player deck={deckCheio} imagens={imagens} inicio={sel} notas onSair={() => setApresentando(false)} />}
    </div>
  );
}

function Campo({ label, valor, onChange, max, multi }: { label: string; valor: string; onChange: (v: string) => void; max: number; multi?: boolean }) {
  const id = `c-${label.replace(/\W/g, "")}`;
  return (
    <div className="field !mb-0"><label htmlFor={id}>{label}</label>
      {multi ? <textarea id={id} className="input" style={{ minHeight: 72 }} maxLength={max} value={valor} onChange={(e) => onChange(e.target.value)} /> : <input id={id} className="input !min-h-9" maxLength={max} value={valor} onChange={(e) => onChange(e.target.value)} />}</div>
  );
}

function Lista({ label, valor, onChange, max, n }: { label: string; valor: string[]; onChange: (v: string[]) => void; max: number; n: number }) {
  return (
    <fieldset className="field !mb-0"><legend className="mb-1 text-sm font-semibold">{label}</legend>
      <div className="space-y-1.5">
        {valor.map((v, k) => (
          <div key={k} className="flex gap-1.5">
            <input className="input !min-h-9" aria-label={`${label} ${k + 1}`} maxLength={max} value={v} onChange={(e) => onChange(valor.map((x, j) => (j === k ? e.target.value : x)))} />
            <button type="button" className="btn btn-ghost btn-sm" aria-label={`Remover ${label} ${k + 1}`} onClick={() => onChange(valor.filter((_, j) => j !== k))}>×</button>
          </div>))}
        {valor.length < n && <button type="button" className="link-btn" onClick={() => onChange([...valor, ""])}>+ Adicionar</button>}
      </div></fieldset>
  );
}

function Foto({ temFoto, busca, onBusca, buscando, onBuscar, onTirar, credito, adicionar, onAdicionar }: { temFoto: boolean; busca: string; onBusca: (v: string) => void; buscando: boolean; onBuscar: (b: string) => void; onTirar?: () => void; credito?: string; adicionar?: boolean; onAdicionar?: () => void }) {
  if (adicionar) return <button type="button" className="btn btn-ghost btn-sm" onClick={onAdicionar}>+ Adicionar foto</button>;
  return (
    <div className="field !mb-0"><label htmlFor="busca-foto">Foto {temFoto ? "" : "(nenhuma foto no momento)"}</label>
      <div className="flex flex-wrap gap-1.5">
        <input id="busca-foto" className="input !min-h-9 min-w-48 flex-1" maxLength={80} value={busca} placeholder="Descreva em inglês: Florence cathedral dome" onChange={(e) => onBusca(e.target.value)} />
        <button type="button" className="btn btn-sm" disabled={buscando || busca.trim().length < 2} onClick={() => onBuscar(busca)}>{buscando ? "Buscando…" : temFoto ? "Buscar outra foto" : "Buscar foto"}</button>
        {temFoto && onTirar && <button type="button" className="btn btn-ghost btn-sm" onClick={onTirar}>Tirar foto</button>}
      </div>
      <span className="hint">{credito ?? "Fotos livres do Wikimedia Commons; o crédito aparece no slide."}</span></div>
  );
}

/** Campos de cada modelo de slide, com os mesmos limites de tamanho que o servidor exige. */
function Campos({ s, set }: { s: Slide; set: (fn: (s: Slide) => Slide, agrupar?: string) => void }) {
  const up = <K extends string>(k: K, v: unknown) => set((x) => ({ ...x, [k]: v }) as Slide, k);
  switch (s.layout) {
    case "topicos": return <><Campo label="Título" valor={s.titulo} max={70} onChange={(v) => up("titulo", v)} /><Lista label="Tópicos" valor={s.topicos} max={95} n={5} onChange={(v) => up("topicos", v)} /></>;
    case "secao": return <><Campo label="Título" valor={s.titulo} max={70} onChange={(v) => up("titulo", v)} /><Campo label="Subtítulo" valor={s.subtitulo ?? ""} max={110} onChange={(v) => up("subtitulo", v || undefined)} /></>;
    case "destaque": return <><Campo label="Frase em destaque" valor={s.titulo} max={130} multi onChange={(v) => up("titulo", v)} /><Campo label="Apoio" valor={s.apoio ?? ""} max={140} onChange={(v) => up("apoio", v || undefined)} /></>;
    case "numero": return <><Campo label="Número" valor={s.numero} max={14} onChange={(v) => up("numero", v)} /><Campo label="Título" valor={s.titulo} max={90} onChange={(v) => up("titulo", v)} /><Campo label="Apoio" valor={s.apoio ?? ""} max={140} onChange={(v) => up("apoio", v || undefined)} /></>;
    case "citacao": return <><Campo label="Citação" valor={s.texto} max={220} multi onChange={(v) => up("texto", v)} /><Campo label="Autor" valor={s.autor ?? ""} max={90} onChange={(v) => up("autor", v || undefined)} /></>;
    case "comparacao": return (
      <>
        <Campo label="Título" valor={s.titulo} max={70} onChange={(v) => up("titulo", v)} />
        <div className="grid gap-3 sm:grid-cols-2">
          {(["esquerda", "direita"] as const).map((l) => (
            <div key={l} className="space-y-2"><Campo label={l === "esquerda" ? "Coluna da esquerda" : "Coluna da direita"} valor={s[l].titulo} max={40} onChange={(v) => up(l, { ...s[l], titulo: v })} />
              <Lista label={`Tópicos (${l})`} valor={s[l].topicos} max={80} n={4} onChange={(v) => up(l, { ...s[l], topicos: v })} /></div>))}
        </div>
      </>);
    case "linha_do_tempo": return (
      <>
        <Campo label="Título" valor={s.titulo} max={70} onChange={(v) => up("titulo", v)} />
        <fieldset className="field !mb-0"><legend className="mb-1 text-sm font-semibold">Marcos</legend>
          <div className="space-y-1.5">{s.eventos.map((e, k) => (
            <div key={k} className="flex gap-1.5">
              <input className="input !min-h-9 !w-28" aria-label={`Quando ${k + 1}`} maxLength={22} value={e.quando} onChange={(ev) => up("eventos", s.eventos.map((x, j) => (j === k ? { ...x, quando: ev.target.value } : x)))} />
              <input className="input !min-h-9" aria-label={`Marco ${k + 1}`} maxLength={80} value={e.texto} onChange={(ev) => up("eventos", s.eventos.map((x, j) => (j === k ? { ...x, texto: ev.target.value } : x)))} />
              <button type="button" className="btn btn-ghost btn-sm" aria-label={`Remover marco ${k + 1}`} disabled={s.eventos.length <= 2} onClick={() => up("eventos", s.eventos.filter((_, j) => j !== k))}>×</button>
            </div>))}
            {s.eventos.length < 5 && <button type="button" className="link-btn" onClick={() => up("eventos", [...s.eventos, { quando: "Quando", texto: "O que aconteceu" }])}>+ Adicionar marco</button>}</div></fieldset>
      </>);
    case "imagem": return <><Campo label="Título" valor={s.titulo ?? ""} max={70} onChange={(v) => up("titulo", v || undefined)} /><Campo label="Legenda" valor={s.imagem.legenda ?? ""} max={120} onChange={(v) => up("imagem", { ...s.imagem, legenda: v || undefined })} /></>;
    case "atividade": return <><Campo label="Título" valor={s.titulo} max={60} onChange={(v) => up("titulo", v)} /><Campo label="Enunciado" valor={s.enunciado} max={220} multi onChange={(v) => up("enunciado", v)} /><Lista label="Passos" valor={s.passos} max={90} n={4} onChange={(v) => up("passos", v)} /></>;
    case "encerramento": return <><Campo label="Título" valor={s.titulo} max={70} onChange={(v) => up("titulo", v)} /><Campo label="Apoio" valor={s.apoio ?? ""} max={160} onChange={(v) => up("apoio", v || undefined)} /></>;
  }
}
