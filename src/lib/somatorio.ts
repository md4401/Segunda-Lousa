/** Questão de somatório (UFSC, UEM, UEPG): alternativas com chaves "01","02","04"…; o gabarito é a soma dos itens corretos (ex.: "21"). */
export const isSomatorio = (alts: { key: string }[] | null | undefined): boolean =>
  !!alts && alts.length >= 2 && alts.every((a) => /^\d{2}$/.test(a.key));

/** Chave de gabarito de somatório: só dígitos (1 a 3), sem ser o marcador "*" de discursiva. */
export const isChaveSomatorio = (key: string): boolean => /^\d{1,3}$/.test(key);

/** Normaliza a resposta lançada: soma inteira ou "-" para branco. */
export function normalizeSomatorio(raw: string): { value: string; error?: string } {
  const t = raw.trim();
  if (t === "" || t === "-" || t.toUpperCase() === "X") return { value: "-" };
  if (!/^\d{1,3}$/.test(t)) return { value: "", error: "Informe a soma (número inteiro) ou - para em branco." };
  return { value: String(Number(t)).padStart(2, "0") };
}
