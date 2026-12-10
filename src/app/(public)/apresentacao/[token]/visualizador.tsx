"use client";
import { useState } from "react";
import { SlideView } from "@/components/apresentacao/slide-view";
import { Player } from "@/components/apresentacao/player";
import type { Deck, ImagemBaixada } from "@/lib/core/deck";

type D = Omit<Deck, "imagens">;

export function Visualizador({ deck, imagens }: { deck: D; imagens: Record<string, ImagemBaixada> }) {
  const [i, setI] = useState(0);
  const [tela, setTela] = useState(false);
  const total = deck.slides.length + 1;
  const cheio: Deck = { ...deck, imagens };
  return (
    <div className="mx-auto max-w-5xl px-4 py-6">
      <h1 className="mb-3 text-2xl">{deck.titulo}</h1>
      <div className="overflow-hidden rounded-xl border border-line shadow-sm"><SlideView deck={cheio} indice={i} /></div>
      <div className="mt-3 flex items-center justify-center gap-3">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setI(Math.max(0, i - 1))} disabled={i === 0} aria-label="Slide anterior">←</button>
        <span className="text-sm" aria-live="polite">{i + 1} / {total}</span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setI(Math.min(total - 1, i + 1))} disabled={i === total - 1} aria-label="Próximo slide">→</button>
        <button type="button" className="btn btn-sm" onClick={() => setTela(true)}>▶ Tela cheia</button>
      </div>
      <div className="mt-4 flex gap-2 overflow-x-auto pb-2" role="list" aria-label="Slides">
        {Array.from({ length: total }, (_, k) => (
          <button key={k} type="button" role="listitem" className="slide-th !w-28 shrink-0" aria-current={i === k} aria-label={k === 0 ? "Capa" : `Slide ${k + 1}`} onClick={() => setI(k)}><SlideView deck={cheio} indice={k} /></button>))}
      </div>
      <p className="hint mt-4 text-center">Feito com a Segunda Lousa.</p>
      {tela && <Player deck={cheio} imagens={imagens} inicio={i} onSair={() => setTela(false)} />}
    </div>
  );
}
