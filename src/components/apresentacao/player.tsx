"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { SlideView } from "./slide-view";
import type { Deck, ImagemBaixada } from "@/lib/core/deck";

/** Tela cheia para apresentar: setas, espaço, toque, F (tela cheia), N (notas), Esc (sair). Transição do deck entre os slides. */
export function Player({ deck, imagens, inicio = 0, notas = false, onSair }: { deck: Deck; imagens: Record<string, ImagemBaixada>; inicio?: number; notas?: boolean; onSair: () => void }) {
  const total = deck.slides.length + 1;
  const [i, setI] = useState(Math.min(Math.max(inicio, 0), total - 1));
  const [verNotas, setVerNotas] = useState(false);
  const [controles, setControles] = useState(true);
  const raiz = useRef<HTMLDivElement>(null);
  const toque = useRef<number | null>(null);
  const escondeCtl = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const ir = useCallback((d: number) => setI((x) => Math.min(Math.max(x + d, 0), total - 1)), [total]);
  const sairRef = useRef(onSair); sairRef.current = onSair;

  useEffect(() => {
    raiz.current?.requestFullscreen?.().catch(() => {});
    const aoSair = () => { if (!document.fullscreenElement) sairRef.current(); };
    document.addEventListener("fullscreenchange", aoSair);
    return () => { document.removeEventListener("fullscreenchange", aoSair); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); };
  }, []);
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"].includes(e.key)) { e.preventDefault(); ir(1); }
      else if (["ArrowLeft", "ArrowUp", "PageUp", "Backspace"].includes(e.key)) { e.preventDefault(); ir(-1); }
      else if (e.key === "Home") setI(0);
      else if (e.key === "End") setI(total - 1);
      else if (e.key.toLowerCase() === "n" && notas) setVerNotas((v) => !v);
      else if (e.key.toLowerCase() === "f") { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else raiz.current?.requestFullscreen?.().catch(() => {}); }
      else if (e.key === "Escape") sairRef.current();
    };
    window.addEventListener("keydown", tecla);
    return () => window.removeEventListener("keydown", tecla);
  }, [ir, total, notas]);
  const mexeu = () => { setControles(true); clearTimeout(escondeCtl.current); escondeCtl.current = setTimeout(() => setControles(false), 2500); };
  useEffect(() => { mexeu(); return () => clearTimeout(escondeCtl.current); }, []);

  const s = i > 0 ? deck.slides[i - 1] : undefined;
  const nota = s && "notas" in s ? s.notas : undefined;
  const tr = deck.transicao && deck.transicao !== "nenhuma" ? `tr-${deck.transicao}` : "";
  return (
    <div ref={raiz} role="dialog" aria-modal="true" aria-label="Apresentação" className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-black text-white" onMouseMove={mexeu}
      onTouchStart={(e) => { toque.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => { if (toque.current == null) return; const dx = e.changedTouches[0].clientX - toque.current; toque.current = null; if (Math.abs(dx) > 40) ir(dx < 0 ? 1 : -1); }}>
      <div key={i} className={tr} style={{ width: "min(100vw, calc((100vh - var(--pad, 0px)) * 16 / 9))", ["--pad" as string]: verNotas ? "9rem" : "0px" }}>
        <SlideView deck={deck} indice={i} imagens={imagens} />
      </div>
      {verNotas && <div className="absolute inset-x-0 bottom-0 max-h-36 overflow-auto bg-black/85 px-6 py-3 text-base leading-snug"><p className="mb-1 text-xs uppercase tracking-wide text-white/50">Notas de fala</p>{nota || <span className="text-white/50">Sem notas neste slide.</span>}</div>}
      <button type="button" aria-label="Slide anterior" className="absolute inset-y-0 left-0 w-1/5 cursor-w-resize opacity-0" onClick={() => ir(-1)} />
      <button type="button" aria-label="Próximo slide" className="absolute inset-y-0 right-0 w-1/5 cursor-e-resize opacity-0" onClick={() => ir(1)} />
      <div className={`absolute left-1/2 top-3 flex -translate-x-1/2 items-center gap-2 rounded-full bg-black/70 px-3 py-1.5 text-sm transition-opacity ${controles ? "opacity-100" : "pointer-events-none opacity-0"}`}>
        <button type="button" className="rounded-full px-2 py-1 hover:bg-white/15" onClick={() => ir(-1)} aria-label="Anterior" disabled={i === 0}>←</button>
        <span aria-live="polite">{i + 1} / {total}</span>
        <button type="button" className="rounded-full px-2 py-1 hover:bg-white/15" onClick={() => ir(1)} aria-label="Próximo" disabled={i === total - 1}>→</button>
        {notas && <button type="button" className="rounded-full px-2 py-1 hover:bg-white/15" onClick={() => setVerNotas((v) => !v)} aria-pressed={verNotas}>Notas</button>}
        <button type="button" className="rounded-full px-2 py-1 hover:bg-white/15" onClick={onSair}>Sair</button>
      </div>
    </div>
  );
}
