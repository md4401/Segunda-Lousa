/** Figuras da questão: recortes dos PDFs oficiais, imagens enviadas e fórmulas (geradas em 3x, por isso o tamanho na tela é um terço). */
export function Figuras({ ids, figs, className = "" }: { ids?: string[]; figs?: { id: string; width: number; latex?: string | null }[]; className?: string }) {
  const list = figs ?? ids?.map((id) => ({ id, width: 0, latex: null }));
  if (!list?.length) return null;
  return (
    <div className={`questao-figs ${className}`}>
      {list.map((f) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={f.id} src={`/api/questao-imagem/${f.id}`} alt={f.latex ? `Fórmula: ${f.latex}` : "Figura da questão"} loading="lazy" style={f.latex ? { width: f.width / 3, maxWidth: "100%", height: "auto" } : undefined} />
      ))}
    </div>
  );
}
