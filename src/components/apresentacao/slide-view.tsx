import type { CSSProperties, ReactNode } from "react";
import { chaveDe, fundoCitacao, temaComFundo, temaPorId, type Deck, type ImagemBaixada, type Slide, type TemaDeck } from "@/lib/core/deck";

/**
 * Slide desenhado na tela, espelho do .pptx (mesmas coordenadas em polegadas, num quadro de 10 × 5,625).
 * Tudo escala com a largura do quadro (unidade cqw), então serve igual para miniatura, editor e tela cheia.
 */
const W = 10, H = 5.625, M = 0.65;
const pct = (v: number, total: number) => `${(v / total) * 100}%`;
/** pontos do PowerPoint (quadro de 720 pt) → cqw */
const pt = (n: number) => `${((n * 100) / 720).toFixed(3)}cqw`;
const mix = (a: string, b: string, t: number) => { const f = (i: number) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0"); return `${f(0)}${f(2)}${f(4)}`.toUpperCase(); };
const fonte = (f: string) => (f === "Georgia" ? "var(--font-serif), Georgia, serif" : "var(--font-sans), Calibri, system-ui, sans-serif");
const src = (i: ImagemBaixada) => `data:${i.dataUrl}`;

type Box = { x: number; y: number; w: number; h: number };
const pos = ({ x, y, w, h }: Box): CSSProperties => ({ position: "absolute", left: pct(x, W), top: pct(y, H), width: pct(w, W), height: pct(h, H) });

function Forma({ x, y, w, h, cor, redondo, raio, op = 1, borda, filho, style }: Box & { cor: string; redondo?: boolean; raio?: number; op?: number; borda?: string; filho?: ReactNode; style?: CSSProperties }) {
  return <div style={{ ...pos({ x, y, w, h }), background: `#${cor}`, opacity: op, borderRadius: redondo ? "50%" : raio ? `${(raio / w) * 100}%/${(raio / h) * 100}%` : 0, border: borda, ...style }}>{filho}</div>;
}

type TxtProps = Box & { children: ReactNode; size: number; cor: string; fam: string; bold?: boolean; italic?: boolean; align?: "left" | "center" | "right"; v?: "top" | "middle" | "bottom"; op?: number };
function Txt({ x, y, w, h, children, size, cor, fam, bold, italic, align = "left", v = "top", op }: TxtProps) {
  return (
    <div style={{ ...pos({ x, y, w, h }), display: "flex", flexDirection: "column", justifyContent: v === "middle" ? "center" : v === "bottom" ? "flex-end" : "flex-start", fontFamily: fonte(fam), fontSize: pt(size), lineHeight: 1.12, fontWeight: bold ? 700 : 400, fontStyle: italic ? "italic" : "normal", color: `#${cor}`, textAlign: align, opacity: op, overflow: "hidden", overflowWrap: "anywhere" }}>
      <div>{children}</div>
    </div>
  );
}

function Foto({ im, box, credito = true }: { im: ImagemBaixada | undefined; box: Box; credito?: boolean }) {
  if (!im) return null;
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src(im)} alt="" style={{ ...pos(box), objectFit: "cover" }} />
      {credito && <Txt x={box.x} y={box.y + box.h + 0.03} w={box.w} h={0.22} size={7} cor="6B7280" fam="Calibri" align="right">{im.credito}</Txt>}
    </>
  );
}

function Arte({ x, y, w, h, escuro, t }: Box & { escuro: boolean; t: TemaDeck }) {
  const cx = x + w / 2, cy = y + h / 2, r = Math.min(w, h) / 2;
  return (
    <>
      <Forma x={cx - r} y={cy - r} w={2 * r} h={2 * r} cor={escuro ? t.primaria : t.secundaria} redondo op={escuro ? 0.45 : 1} />
      <Forma x={cx - r * 0.62} y={cy - r * 0.62} w={r * 1.24} h={r * 1.24} cor={t.primaria} redondo op={escuro ? 0.65 : 0.85} />
      <Forma x={cx + r * 0.35} y={cy - r * 0.95} w={r * 0.6} h={r * 0.6} cor={t.destaque} redondo />
      <Forma x={cx - r * 0.2} y={cy - r * 0.2} w={r * 0.4} h={r * 0.4} cor="FFFFFF" redondo op={0.75} />
    </>
  );
}

function Decorar({ t, T }: { t: TemaDeck; T: TemaDeck }) {
  if (t.decor === "cantos") return <><Forma x={W - 1.3} y={-1.0} w={2.6} h={2.6} cor={T.secundaria} redondo op={0.7} /><Forma x={-0.9} y={H - 1.1} w={2.2} h={2.2} cor={T.destaque} redondo op={0.4} /></>;
  if (t.decor === "faixa") return <><Forma x={0} y={0} w={0.22} h={H} cor={T.primaria} /><Forma x={0.22} y={0} w={0.05} h={H} cor={T.destaque} /></>;
  if (t.decor === "caderno") return <>{Array.from({ length: 9 }, (_, k) => <Forma key={k} x={0} y={1.75 + k * 0.4} w={W} h={0.008} cor={T.secundaria} />)}<Forma x={0.45} y={0} w={0.012} h={H} cor={T.primaria} op={0.45} /></>;
  return null;
}

const CLARO = new Set(["topicos", "numero", "comparacao", "linha_do_tempo", "atividade", "citacao"]);

export function SlideView({ deck, indice, imagens, style, className }: { deck: Deck; indice: number; imagens?: Record<string, ImagemBaixada>; style?: CSSProperties; className?: string }) {
  const t = temaPorId(deck.tema);
  const img = imagens ?? deck.imagens ?? {};
  const s = indice > 0 ? deck.slides[indice - 1] : undefined;
  const claro = !!s && CLARO.has(s.layout);
  const T = claro ? temaComFundo(t, s!.fundo ?? deck.fundo) : t;
  const corpo = mix(T.escuro, "FFFFFF", 0.18);
  const total = indice + 1;
  const bg = !s ? t.escuro : conteudo(s, T, t).bg;

  return (
    <div className={className} style={{ position: "relative", width: "100%", aspectRatio: "16 / 9", overflow: "hidden", containerType: "inline-size", background: `#${bg}`, color: `#${T.escuro}`, ...style }}>
      {!s ? <Capa deck={deck} t={t} imagens={img} /> : <Corpo s={s} i={indice - 1} deck={deck} t={t} T={T} corpo={corpo} imagens={img} n={total} />}
    </div>
  );
}

function conteudo(s: Slide, T: TemaDeck, t: TemaDeck): { bg: string } {
  switch (s.layout) {
    case "secao": return { bg: t.primaria };
    case "destaque": case "encerramento": return { bg: t.escuro };
    case "citacao": return { bg: s.fundo ? T.claro : fundoCitacao(T) };
    case "imagem": return { bg: t.escuro };
    default: return { bg: T.claro };
  }
}

function Capa({ deck: d, t, imagens }: { deck: Deck; t: TemaDeck; imagens: Record<string, ImagemBaixada> }) {
  const estilo = d.capaEstilo ?? "lateral";
  const cf = imagens.capa;
  if (estilo === "centro") return (
    <>
      <Arte x={7.3} y={-0.9} w={3.4} h={3.4} escuro t={t} />
      <Forma x={W / 2 - 0.45} y={1.35} w={0.9} h={0.08} cor={t.destaque} />
      <Txt x={1} y={1.6} w={W - 2} h={1.9} size={d.titulo.length > 40 ? 32 : 40} bold cor="FFFFFF" fam={t.fonteTitulo} align="center" v="middle">{d.titulo}</Txt>
      {d.subtitulo && <Txt x={1.5} y={3.6} w={W - 3} h={0.9} size={17} cor={t.secundaria} fam={t.fonteCorpo} align="center">{d.subtitulo}</Txt>}
    </>
  );
  if (estilo === "foto" && cf) return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src(cf)} alt="" style={{ ...pos({ x: 0, y: 0, w: W, h: H }), objectFit: "cover" }} />
      <Forma x={0} y={0} w={W} h={H} cor={t.escuro} op={0.65} />
      <Forma x={M} y={1.55} w={0.9} h={0.08} cor={t.destaque} />
      <Txt x={M} y={1.75} w={8.2} h={1.9} size={d.titulo.length > 40 ? 32 : 42} bold cor="FFFFFF" fam={t.fonteTitulo}>{d.titulo}</Txt>
      {d.subtitulo && <Txt x={M} y={3.75} w={7.5} h={0.9} size={17} cor="FFFFFF" fam={t.fonteCorpo}>{d.subtitulo}</Txt>}
      <Txt x={M} y={H - 0.3} w={8.7} h={0.25} size={7} cor="FFFFFF" fam={t.fonteCorpo} align="right" op={0.75}>{cf.credito}</Txt>
    </>
  );
  return (
    <>
      {cf ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src(cf)} alt="" style={{ ...pos({ x: 5.4, y: 0, w: 4.6, h: H }), objectFit: "cover" }} />
          <Forma x={5.4} y={0} w={4.6} h={H} cor={t.escuro} op={0.3} />
          <Txt x={5.4} y={H - 0.3} w={4.5} h={0.25} size={7} cor="FFFFFF" fam={t.fonteCorpo} align="right" op={0.75}>{cf.credito}</Txt>
        </>
      ) : <Arte x={5.6} y={0.6} w={4.1} h={4.1} escuro t={t} />}
      <Forma x={M} y={1.55} w={0.9} h={0.08} cor={t.destaque} />
      <Txt x={M} y={1.75} w={cf ? 4.5 : 4.7} h={1.9} size={d.titulo.length > 40 ? 30 : 38} bold cor="FFFFFF" fam={t.fonteTitulo}>{d.titulo}</Txt>
      {d.subtitulo && <Txt x={M} y={3.75} w={4.5} h={0.9} size={16} cor={t.secundaria} fam={t.fonteCorpo}>{d.subtitulo}</Txt>}
    </>
  );
}

function Corpo({ s, i, deck, t, T, corpo, imagens, n }: { s: Slide; i: number; deck: Deck; t: TemaDeck; T: TemaDeck; corpo: string; imagens: Record<string, ImagemBaixada>; n: number }) {
  const MUTED = "6B7280";
  const chave = chaveDe(s, i);
  const titulo = (texto: string, w = W - 2 * M) => (
    <>
      <Txt x={M} y={0.4} w={w} h={0.85} size={texto.length > 48 ? 24 : 28} bold cor={T.escuro} fam={T.fonteTitulo} v="middle">{texto}</Txt>
      <Forma x={M} y={1.3} w={0.9} h={0.06} cor={T.destaque} />
    </>
  );
  const rodape = (cor = MUTED) => (
    <>
      <Txt x={M} y={H - 0.42} w={6} h={0.3} size={9} cor={cor} fam={T.fonteCorpo}>{deck.titulo}</Txt>
      <Txt x={W - M - 1} y={H - 0.42} w={1} h={0.3} size={9} cor={cor} fam={T.fonteCorpo} align="right">{n}</Txt>
    </>
  );
  switch (s.layout) {
    case "secao": return (
      <>
        <Txt x={M} y={0.7} w={3} h={1.6} size={90} bold cor="FFFFFF" fam={t.fonteTitulo} op={0.3}>{String(i + 1).padStart(2, "0")}</Txt>
        <Forma x={M} y={2.2} w={0.9} h={0.07} cor={t.destaque} />
        <Txt x={M} y={2.35} w={8} h={1.2} size={36} bold cor="FFFFFF" fam={t.fonteTitulo}>{s.titulo}</Txt>
        {s.subtitulo && <Txt x={M} y={3.6} w={7.5} h={0.8} size={16} cor={t.secundaria} fam={t.fonteCorpo}>{s.subtitulo}</Txt>}
      </>
    );
    case "topicos": {
      const comFoto = !!s.imagem; const largura = comFoto ? 5.1 : W - 2 * M;
      const linhas = s.topicos.length || 1; const passo = Math.min(0.82, 3.35 / linhas);
      return (
        <>
          <Decorar t={t} T={T} />
          {titulo(s.titulo)}
          {s.topicos.map((tp, k) => (
            <div key={k}>
              <Forma x={M} y={1.7 + k * passo + 0.1} w={0.16} h={0.16} cor={k % 2 ? T.destaque : T.primaria} redondo />
              <Txt x={M + 0.35} y={1.7 + k * passo} w={largura - 0.35} h={passo - 0.05} size={18} cor={corpo} fam={T.fonteCorpo}>{tp}</Txt>
            </div>
          ))}
          {comFoto && (imagens[chave] ? <Foto im={imagens[chave]} box={{ x: 6.15, y: 1.55, w: 3.2, h: 3.2 }} /> : <Arte x={6.15} y={1.55} w={3.2} h={3.2} escuro={false} t={T} />)}
          {rodape()}
        </>
      );
    }
    case "destaque": return (
      <>
        <Forma x={M} y={1.1} w={0.1} h={2.9} cor={t.destaque} />
        <Txt x={M + 0.4} y={1.0} w={8.2} h={2.5} size={s.titulo.length > 70 ? 28 : 34} bold cor="FFFFFF" fam={t.fonteTitulo} v="middle">{s.titulo}</Txt>
        {s.apoio && <Txt x={M + 0.4} y={3.55} w={8} h={0.7} size={16} cor={t.secundaria} fam={t.fonteCorpo}>{s.apoio}</Txt>}
        {rodape(mix(t.escuro, "FFFFFF", 0.5))}
      </>
    );
    case "numero": return (
      <>
        <Decorar t={t} T={T} />
        <Forma x={M} y={1.0} w={4.0} h={3.3} cor={T.primaria} raio={0.15} />
        <Txt x={M} y={1.0} w={4.0} h={3.3} size={s.numero.length > 6 ? 54 : 72} bold cor="FFFFFF" fam={T.fonteTitulo} align="center" v="middle">{s.numero}</Txt>
        <Txt x={5.2} y={1.3} w={4.2} h={1.6} size={26} bold cor={T.escuro} fam={T.fonteTitulo}>{s.titulo}</Txt>
        {s.apoio && <Txt x={5.2} y={3.0} w={4.1} h={1.3} size={16} cor={corpo} fam={T.fonteCorpo}>{s.apoio}</Txt>}
        {rodape()}
      </>
    );
    case "citacao": return (
      <>
        <Txt x={M} y={0.4} w={2} h={1.8} size={130} bold cor={T.primaria} fam="Georgia">“</Txt>
        <Txt x={M + 0.2} y={1.7} w={8.3} h={2.2} size={s.texto.length > 120 ? 22 : 26} italic cor={T.escuro} fam="Georgia">{s.texto}</Txt>
        {s.autor && <Txt x={M + 0.2} y={4.0} w={8} h={0.5} size={14} bold cor={T.primaria} fam={T.fonteCorpo}>— {s.autor}</Txt>}
        {rodape(mix(T.secundaria, T.escuro, 0.5))}
      </>
    );
    case "comparacao": {
      const col = (x: number, c: typeof s.esquerda, cor: string) => {
        const passo = Math.min(0.62, 2.3 / Math.max(c.topicos.length, 1));
        return (
          <>
            <Forma x={x} y={1.65} w={4.1} h={3.0} cor="FFFFFF" raio={0.1} borda={`${pt(1.25)} solid #${T.secundaria}`} style={{ boxSizing: "border-box" }} />
            <Forma x={x} y={1.65} w={4.1} h={0.55} cor={cor} />
            <Txt x={x + 0.2} y={1.65} w={3.7} h={0.55} size={16} bold cor="FFFFFF" fam={T.fonteTitulo} v="middle">{c.titulo}</Txt>
            {c.topicos.map((tp, k) => <Txt key={k} x={x + 0.2} y={2.35 + k * passo} w={3.7} h={passo - 0.04} size={14} cor="3B4252" fam={T.fonteCorpo}>•&nbsp; {tp}</Txt>)}
          </>
        );
      };
      return <><Decorar t={t} T={T} />{titulo(s.titulo)}{col(M, s.esquerda, T.primaria)}{col(W - M - 4.1, s.direita, mix(T.destaque, T.escuro, 0.25))}{rodape()}</>;
    }
    case "linha_do_tempo": {
      const k = s.eventos.length; const larg = (W - 2 * M) / k;
      return (
        <>
          <Decorar t={t} T={T} />
          {titulo(s.titulo)}
          <Forma x={M} y={2.95} w={W - 2 * M} h={0.05} cor={T.secundaria} />
          {s.eventos.map((e, j) => {
            const x = M + j * larg;
            return (
              <div key={j}>
                <Forma x={x + larg / 2 - 0.16} y={2.82} w={0.32} h={0.32} cor={j % 2 ? T.destaque : T.primaria} redondo borda={`${pt(2)} solid #${T.claro}`} style={{ boxSizing: "border-box" }} />
                <Txt x={x + 0.05} y={2.15} w={larg - 0.1} h={0.5} size={16} bold cor={T.primaria} fam={T.fonteTitulo} align="center" v="bottom">{e.quando}</Txt>
                <Txt x={x + 0.1} y={3.35} w={larg - 0.2} h={1.3} size={13} cor={corpo} fam={T.fonteCorpo} align="center">{e.texto}</Txt>
              </div>
            );
          })}
          {rodape()}
        </>
      );
    }
    case "imagem": {
      const im = imagens[chave];
      if (im) return (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src(im)} alt="" style={{ ...pos({ x: 0, y: 0, w: W, h: H }), objectFit: "cover" }} />
          <Forma x={0} y={H - 1.35} w={W} h={1.35} cor={t.escuro} op={0.75} />
          {s.titulo && <Txt x={M} y={H - 1.25} w={8.6} h={0.6} size={24} bold cor="FFFFFF" fam={t.fonteTitulo} v="middle">{s.titulo}</Txt>}
          <Txt x={M} y={H - 0.65} w={8.7} h={0.45} size={11} cor={t.secundaria} fam={t.fonteCorpo}>{[s.imagem.legenda, im.credito].filter(Boolean).join("  ·  ")}</Txt>
        </>
      );
      return (
        <>
          <Arte x={5.2} y={0.5} w={4.4} h={4.4} escuro t={t} />
          <Txt x={M} y={1.6} w={4.3} h={1.8} size={28} bold cor="FFFFFF" fam={t.fonteTitulo} v="middle">{s.titulo ?? s.imagem.legenda ?? ""}</Txt>
          {s.imagem.legenda && s.titulo && <Txt x={M} y={3.45} w={4.3} h={0.9} size={14} cor={t.secundaria} fam={t.fonteCorpo}>{s.imagem.legenda}</Txt>}
        </>
      );
    }
    case "atividade": return (
      <>
        <Forma x={0} y={0} w={3.2} h={H} cor={T.destaque} />
        <Forma x={0.55} y={1.0} w={2.1} h={2.1} cor="FFFFFF" redondo op={0.3} />
        <Txt x={0.55} y={1.0} w={2.1} h={2.1} size={60} cor="FFFFFF" fam={T.fonteTitulo} align="center" v="middle">✎</Txt>
        <Txt x={0.3} y={3.3} w={2.6} h={0.5} size={16} bold cor={T.escuro} fam={T.fonteTitulo} align="center">ATIVIDADE</Txt>
        <Txt x={3.7} y={0.5} w={5.7} h={0.8} size={26} bold cor={T.escuro} fam={T.fonteTitulo} v="middle">{s.titulo}</Txt>
        <Txt x={3.7} y={1.4} w={5.7} h={1.4} size={17} cor={corpo} fam={T.fonteCorpo}>{s.enunciado}</Txt>
        {s.passos.map((ps, k) => (
          <div key={k}>
            <Forma x={3.7} y={2.95 + k * 0.5 + 0.02} w={0.34} h={0.34} cor={T.primaria} redondo />
            <Txt x={3.7} y={2.95 + k * 0.5 + 0.02} w={0.34} h={0.34} size={12} bold cor="FFFFFF" fam={T.fonteTitulo} align="center" v="middle">{k + 1}</Txt>
            <Txt x={4.2} y={2.95 + k * 0.5} w={5.2} h={0.42} size={14} cor={corpo} fam={T.fonteCorpo} v="middle">{ps}</Txt>
          </div>
        ))}
      </>
    );
    case "encerramento": return (
      <>
        <Arte x={6.2} y={0.9} w={3.6} h={3.6} escuro t={t} />
        <Forma x={M} y={1.7} w={0.9} h={0.08} cor={t.destaque} />
        <Txt x={M} y={1.9} w={5.2} h={1.5} size={36} bold cor="FFFFFF" fam={t.fonteTitulo}>{s.titulo}</Txt>
        {s.apoio && <Txt x={M} y={3.5} w={5.2} h={1.0} size={16} cor={t.secundaria} fam={t.fonteCorpo}>{s.apoio}</Txt>}
      </>
    );
  }
}
