/**
 * Sinais de que uma questão extraída de PDF não está pronta para ir numa prova (cabeçalho de caderno no meio do texto,
 * disciplina trocada, símbolo perdido, texto de apoio que não veio…). Usado ao montar a prova e na auditoria do banco.
 * Regras pensadas para errar pelo lado de deixar de fora: o banco tem milhares de questões, então perder uma boa custa pouco
 * e uma ruim na prova custa a confiança do professor.
 */
export type QuestaoS = { statement: string | null; alternatives: { key: string; text: string }[]; subject?: string };
export type Suspeita =
  | "cabecalho-de-area" | "cabecalho-de-caderno" | "direitos-autorais" | "alternativa-com-disciplina" | "comeca-com-alternativa"
  | "so-instrucao" | "texto-corrompido" | "simbolo-perdido" | "enunciado-vazio-de-apoio" | "figura-ausente" | "outra-disciplina" | "enunciado-curtissimo";

const AREA = /CI[ÊE]NCIAS DA NATUREZA|CI[ÊE]NCIAS HUMANAS|LINGUAGENS,? C[ÓO]DIGOS|MATEM[ÁA]TICA E SUAS TECNOLOGIAS|Quest[õo]es? de \d+ a \d+/;
const CADERNO = /SSA\s*[–-]\s*\d\s*[ªa]\s*FASE|\bCADERNO\s+\d|PROVA\s+DE\s+CONHECIMENTOS|P[ÁA]GINA\s+\d+\s+DE\s+\d+/i;
const DIREITOS = /autoriza[çc][aã]o por escrito|sujeito [àa] responsabilidade|todos os direitos reservados|reprodu[çc][aã]o (total|parcial) (sem|é proibida)/i;
const DISC_FIM = /\s(Matem[áa]tica|F[íi]sica|Qu[íi]mica|Biologia|Hist[óo]ria|Geografia|Portugu[êe]s|Ingl[êe]s|Literatura|Reda[çc][aã]o|Filosofia|Sociologia|Linguagens|Ci[êe]ncias da Natureza|Ci[êe]ncias Humanas)\s*$/;
const INSTRUCAO = /^\s*(F[ÍI]SICA|QU[ÍI]MICA|MATEM[ÁA]TICA|BIOLOGIA|HIST[ÓO]RIA|GEOGRAFIA|PORTUGU[ÊE]S|INGL[ÊE]S)\s+(Nas|Para|Considere)\b|^\s*Aten[çc][ãa]o:\s*Para responder|^\s*Leia o texto a seguir para responder [àa]s? (pr[óo]xima|quest)/i;
const PERDIDO = /\b(para|é|de|em|que|a|o|se|ponto|valor|igual a|vale|valor de|função|equação|vértice|raiz|dada por|definida por)\s+[.,;:](\s|$)|\(\s*\)\s*[.,]|\bx\s*=\s*[.,;]/;
const SEM_APOIO = /\b(Texto\s+(I{1,3}|IV|\d+)\b|na cena transcrita|no trecho (acima|abaixo|transcrito)|do texto (acima|anterior)|ao longo do texto|segundo o texto|de acordo com o texto|com base no texto|(sobre|a partir d)o texto[- ]base|texto[- ]base)\b/i;
const CITA_FIGURA = /\b(observe|analise|considere|veja|examine|leia)\s+(atentamente\s+)?(a|o|as|os)\s+(figura|imagem|gr[áa]fico|mapa|tabela|charge|tirinha|foto(grafia)?|esquema|diagrama|ilustra[çc][ãa]o|quadrinho)s?\b|\b(figura|imagem|gr[áa]fico|mapa|tabela|charge|tirinha)s?\s+(abaixo|a seguir|acima|ao lado)\b|\bna (figura|imagem)\b/i;

const KW: Record<string, RegExp> = {
  matematica: /equa[çc][aã]o|logaritm|matriz|polin[ôo]mi|probabilidade|tri[âa]ngulo|progress[aã]o|porcentagem|\bjuros\b|\bf\s*\(|ângulo|círculo|\breta\b|fra[çc][aã]o/gi,
  fisica: /velocidade|acelera[çc][aã]o|corrente el[ée]trica|resistor|campo (el[ée]trico|magn[ée]tico)|[óo]ptica|\blente\b|espelho|temperatura|calor\b|newton|joule|pot[êe]ncia/gi,
  quimica: /\bmol\b|[áa]cido|\bpH\b|rea[çc][aã]o qu[íi]mica|el[ée]tron|[áa]tomo|org[âa]nic|liga[çc][aã]o (qu[íi]mica|covalente|i[ôo]nica)|solu[çc][aã]o|entalpia|hidrocarbon|g\/mol|composto/gi,
  biologia: /c[ée]lula|\bDNA\b|\bgene\b|prote[íi]na|ecossistema|esp[ée]cie|organismo|fotoss[íi]ntese|bact[ée]ria|v[íi]rus|cromossom|metabolismo/gi,
  historia: /Revolu[çc][aã]o|Imp[ée]rio|Rep[úu]blica|Guerra Mundial|coloni|escravi|Iluminismo|Idade M[ée]dia|ditadura|monarquia|Get[úu]lio/gi,
  geografia: /\bclima\b|relevo|urbaniza[çc][aã]o|globaliza[çc][aã]o|bioma|hidrograf|geopol[íi]t|cartograf|demogr[áa]f|latitude|territ[óo]rio/gi,
  "lingua-portuguesa": /g[êe]nero textual|adv[ée]rbio|substantivo|ora[çc][aã]o|eu l[íi]rico|narrador|figura de linguagem|coes[aã]o|interlocutor|variedade lingu[íi]stica/gi,
};
const conta = (t: string, re: RegExp) => (t.match(re) ?? []).length;

/** Disciplina que o texto mais parece ser, quando for claramente outra que não a etiquetada. */
// Só nas disciplinas de conteúdo próprio: numa questão de Português, Inglês ou Literatura o texto-base pode tratar de qualquer assunto.
const CHECADAS = new Set(["matematica", "fisica", "quimica", "biologia", "historia", "geografia"]);
export function outraDisciplina(texto: string, subject: string): string | null {
  const meu = KW[subject]; if (!meu || !CHECADAS.has(subject)) return null;
  const proprio = conta(texto, meu);
  let melhor: [number, string] = [0, ""];
  for (const [k, re] of Object.entries(KW)) { if (k === subject) continue; const n = conta(texto, re); if (n > melhor[0]) melhor = [n, k]; }
  return melhor[0] >= 3 && melhor[0] >= 2.5 * Math.max(proprio, 1) ? melhor[1] : null;
}

/** Texto mais denso (até dígitos) para o conjunto enunciado + alternativas. */
export function suspeitasDaQuestao(q: QuestaoS, o: { temFigura?: boolean } = {}): Suspeita[] {
  const s = (q.statement ?? "").trim();
  const alts = q.alternatives.map((a) => a.text.trim());
  const todo = `${s} ${alts.join(" ")}`;
  const out: Suspeita[] = [];
  if (AREA.test(s) || alts.some((a) => AREA.test(a))) out.push("cabecalho-de-area");
  if (CADERNO.test(todo)) out.push("cabecalho-de-caderno");
  if (DIREITOS.test(todo)) out.push("direitos-autorais");
  if (alts.some((a) => DISC_FIM.test(` ${a}`) && a.split(/\s+/).length >= 2)) out.push("alternativa-com-disciplina");
  if (/^\s*\(?[A-E]\)\s/.test(s)) out.push("comeca-com-alternativa");
  if (INSTRUCAO.test(s) && s.length < 400) out.push("so-instrucao");
  // texto corrompido: glifos de outras escritas, caracteres de uso privado ou palavras com maiúscula no meio (OCR)
  const ocr = (todo.match(/\b[a-zà-ú]{2,}[A-ZÀ-Ú][a-zà-ú]*\b/g) ?? []).length;
  if (/[\u0590-\u08ff\ue000-\uf8ff\ufffd]/.test(todo) || ocr >= 3 || /\(cid:\d+\)/.test(todo)) out.push("texto-corrompido");
  if (PERDIDO.test(todo)) out.push("simbolo-perdido");
  if (s.length < 25) out.push("enunciado-curtissimo");
  if (SEM_APOIO.test(s) && s.length < 280 && !o.temFigura) out.push("enunciado-vazio-de-apoio");
  if (CITA_FIGURA.test(s) && !o.temFigura && s.length < 700 && (s.match(/\d/g) ?? []).length < 12) out.push("figura-ausente");
  if (q.subject && outraDisciplina(todo, q.subject)) out.push("outra-disciplina");
  return out;
}

/** Suspeitas que tiram a questão da montagem automática (as outras só aparecem na auditoria). */
export const GRAVES: Suspeita[] = ["cabecalho-de-area", "cabecalho-de-caderno", "direitos-autorais", "alternativa-com-disciplina", "comeca-com-alternativa", "so-instrucao", "texto-corrompido", "outra-disciplina", "enunciado-curtissimo", "enunciado-vazio-de-apoio", "figura-ausente"];
export const temSuspeitaGrave = (q: QuestaoS, o: { temFigura?: boolean } = {}) => suspeitasDaQuestao(q, o).some((x) => GRAVES.includes(x));

/** Chave para achar a mesma questão repetida: começo do enunciado, sem acento, espaço ou pontuação. */
export function chaveDuplicata(q: { statement: string | null; alternatives: { text: string }[] }): string {
  const base = (q.statement ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return base.length >= 40 ? base.slice(0, 110) : `${base}|${q.alternatives.map((a) => a.text.replace(/\W/g, "").toLowerCase().slice(0, 12)).join("")}`;
}
