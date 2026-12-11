/**
 * O PDF usa fontes só com alfabeto latino. Símbolos que elas não têm (grego, operadores, letras matemáticas) viravam "?".
 * Aqui trocamos cada um pela forma escrita mais legível. O Word e a tela mostram o símbolo original.
 */
const MAPA: Record<string, string> = {
  // gregas
  α: "alfa", β: "beta", γ: "gama", δ: "delta", ε: "epsilon", ζ: "zeta", η: "eta", θ: "teta", ι: "iota", κ: "capa", λ: "lambda", μ: "mi", ν: "ni", ξ: "csi", π: "pi", ρ: "ro", σ: "sigma", ς: "sigma", τ: "tau", υ: "upsilon", φ: "fi", χ: "qui", ψ: "psi", ω: "omega",
  Γ: "Gama", Δ: "Delta", Θ: "Teta", Λ: "Lambda", Ξ: "Csi", Π: "Pi", Σ: "Sigma", Φ: "Fi", Ψ: "Psi", Ω: "Omega", "∆": "Delta", ϑ: "teta", ϕ: "fi", ϵ: "epsilon",
  // operadores e relações
  "√": "raiz", "∛": "raiz cubica", "≤": "<=", "≥": ">=", "≠": "!=", "≈": "~", "≅": "~=", "≡": "==", "∞": "infinito", "∑": "soma", "∏": "produto", "∫": "integral", "∂": "d", "∇": "nabla",
  "∈": "pertence a", "∉": "nao pertence a", "⊂": "contido em", "⊆": "contido ou igual a", "⊃": "contem", "∪": "uniao", "∩": "interseccao", "∅": "vazio", "∀": "para todo", "∃": "existe", "∴": "logo", "∵": "pois",
  "∠": "angulo", "⊥": "perpendicular a", "∥": "//", "∝": "proporcional a", "±": "+-", "∓": "-+", "⋅": ".", "∙": ".", "∘": "o", "∗": "*",
  "→": "->", "←": "<-", "↔": "<->", "⇒": "=>", "⇔": "<=>", "⇐": "<=", "↑": "(sobe)", "↓": "(desce)", "⟶": "->", "⟹": "=>",
  "′": "'", "″": '"', "‴": "'''", "‰": "por mil", "‱": "por dez mil", "∶": ":", "⁄": "/", "∕": "/", "−": "-", "–": "-", "—": "-", "‐": "-", "‑": "-",
  ℝ: "R", ℕ: "N", ℤ: "Z", ℚ: "Q", ℂ: "C", ℓ: "l", ℏ: "h", "℃": "°C", "℉": "°F", "Å": "A",
  "•": "-", "◦": "o", "▪": "-", "■": "-", "□": "[ ]", "☐": "[ ]", "✓": "ok", "✔": "ok", "✗": "x", "✘": "x", "★": "*", "…": "...", "·": ".",
};
const SUP: Record<string, string> = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "⁺": "+", "⁻": "-", "ⁿ": "n", "⁽": "(", "⁾": ")" };
const SUB: Record<string, string> = { "₀": "0", "₁": "1", "₂": "2", "₃": "3", "₄": "4", "₅": "5", "₆": "6", "₇": "7", "₈": "8", "₉": "9", "₊": "+", "₋": "-", "₍": "(", "₎": ")" };

/** Tradução de um caractere que a fonte não tem. `prev` é o texto que veio antes (para Ω depois de número = "ohm"). */
export function simboloParaTexto(ch: string, prev = ""): string | null {
  if (ch === "Ω" || ch === "Ω") return /\d\s*$/.test(prev) ? "ohm" : "Omega";
  if (ch === "μ" || ch === "µ") return "mi";
  if (SUP[ch] !== undefined) return `^${SUP[ch]}`;
  if (SUB[ch] !== undefined) return `_${SUB[ch]}`;
  const m = MAPA[ch];
  if (m !== undefined) return m;
  return null;
}

/**
 * Converte `texto` para o que a fonte consegue desenhar. `tem(codePoint)` diz se a fonte possui o caractere.
 * Ordem: o próprio caractere, a forma compatível (letras matemáticas 𝑥→x, ﬁ→fi), a tabela de símbolos, e por fim "?".
 */
export function paraFonte(texto: string, tem: (cp: number) => boolean): string {
  let out = "";
  for (const ch of texto.normalize("NFC")) {
    const cp = ch.codePointAt(0)!;
    if (ch === "\n" || ch === " " || tem(cp)) { out += ch; continue; }
    const compat = ch.normalize("NFKC");
    if (compat !== ch && [...compat].every((c) => tem(c.codePointAt(0)!))) { out += compat; continue; }
    const t = simboloParaTexto(ch, out);
    if (t !== null) { out += t; continue; }
    // espaços e controles estranhos viram espaço; o resto vira "?"
    out += /[\u200b-\u200f\u00ad\ufeff]/.test(ch) ? "" : /\s|\u2028|\u2029/.test(ch) ? " " : "?";
  }
  return out;
}
