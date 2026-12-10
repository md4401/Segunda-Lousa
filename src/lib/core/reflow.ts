/**
 * Enunciados extraídos de PDFs vêm com a quebra de linha do papel (colunas estreitas, linhas em branco no meio da frase).
 * Aqui juntamos só o que é claramente a mesma frase; parágrafos, listas (I., II., (A), ( )) e títulos ficam como estão.
 * Só para exibir e exportar: o texto guardado no banco não muda.
 */
const FIM = /[.:;?!)”"…\]]\s*$/;
const CABECALHO = /^\s*(\d+\.\s*)?SSA\s*[–-]\s*\d\s*[ªa]\s*FASE(\s+\d\s*[ºo]\s*DIA)?\s*$/i;
const PALAVRA_SOLTA = /\s(a|o|as|os|um|uma|de|da|do|das|dos|em|na|no|nas|nos|e|ou|que|com|por|para|ao|aos|à|às|se|como|pela|pelo|sua|seu)\s*$/i;
const ITEM = /^\s*(\(\s*\)|\(?[A-Ea-e]\)|[IVX]+[.)]|\d+[.)]|[-–•—]|[A-Z]{2,}\b)/;

export function reflowEnunciado(texto: string | null | undefined): string {
  const t = (texto ?? "").replace(/\r\n?/g, "\n");
  if (!t.includes("\n")) return t;
  // cabeçalho de página do caderno que veio no meio do enunciado (ex.: "SSA – 3ª FASE 2º DIA")
  const linhas = t.split("\n").map((l) => l.replace(/[ \t]+$/g, "")).filter((l) => !CABECALHO.test(l));
  const out: string[] = [];
  let i = 0;
  while (i < linhas.length) {
    let cur = linhas[i++];
    for (;;) {
      if (!cur.trim()) break;
      // próxima linha não vazia, passando por linhas em branco só quando a frase claramente continua
      let j = i; let pulou = 0;
      while (j < linhas.length && !linhas[j].trim()) { j++; pulou++; }
      if (j >= linhas.length) break;
      const prox = linhas[j];
      if (FIM.test(cur) || ITEM.test(prox)) break;
      const minuscula = /^[a-zà-öø-ÿ]/.test(prox.trim()) && !/,\s*$/.test(cur); // verso que continua em minúscula depois de vírgula fica como está
      const palavraSolta = PALAVRA_SOLTA.test(cur); // a linha terminou em "de", "a", "que"…: a frase não acabou
      if (!(minuscula || palavraSolta)) break;
      cur = `${cur.trimEnd()} ${prox.trimStart()}`;
      i = j + 1;
    }
    out.push(cur);
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n");
}
