/** Modos de partida, times e sobrevivência do quiz ao vivo. Regras puras (sem banco e sem Rust), seguras para usar no navegador. */
export type Modo = "classico" | "times" | "sem_pontos" | "sobrevivencia";

export const MODOS: { value: Modo; label: string; desc: string }[] = [
  { value: "classico", label: "Clássico", desc: "Cada aluno por si. Pontos por acerto e rapidez, pódio individual no final." },
  { value: "times", label: "Times", desc: "Os alunos entram em dois times (Amarelo e Azul) e a média do time conta. Pódio de times com os destaques de cada um." },
  { value: "sem_pontos", label: "Sem pontos", desc: "Diagnóstico sem ranking. Só aparece a distribuição das respostas na tela, bom para turma tímida." },
  { value: "sobrevivencia", label: "Sobrevivência", desc: "Errou ou não respondeu, assiste até o fim. Partida curta e tensa, para revisão rápida." },
];
export const modoValido = (s: unknown): Modo => (MODOS.some((m) => m.value === s) ? (s as Modo) : "classico");
export const rotuloDoModo = (m: Modo) => MODOS.find((x) => x.value === m)?.label ?? "Clássico";

export const TIMES = [
  { id: "amarelo", nome: "Amarelo", cor: "#F5B301", fundo: "#FEF3C7", texto: "#7A4B00" },
  { id: "azul", nome: "Azul", cor: "#2F6BFF", fundo: "#DBE7FF", texto: "#12307A" },
] as const;
export const timePorId = (id: string | null | undefined) => TIMES.find((t) => t.id === id) ?? null;

/** Time com menos gente (empate: o primeiro da lista), para manter os times equilibrados conforme os alunos entram. */
export function escolherTime(contagem: Record<string, number>): string {
  return [...TIMES].sort((a, b) => (contagem[a.id] ?? 0) - (contagem[b.id] ?? 0))[0].id;
}

/** Placar dos times: média de pontos dos membros (time sem ninguém fica com 0). */
export function placarTimes(jogadores: { team: string | null; score: number }[]) {
  return TIMES.map((t) => {
    const m = jogadores.filter((j) => j.team === t.id);
    return { id: t.id, nome: t.nome, cor: t.cor, fundo: t.fundo, texto: t.texto, membros: m.length, media: m.length ? Math.round(m.reduce((s, j) => s + j.score, 0) / m.length) : 0 };
  }).sort((a, b) => b.media - a.media || a.nome.localeCompare(b.nome, "pt-BR")).map((t, i) => ({ ...t, pos: i + 1 }));
}

/** Quantas perguntas já foram encerradas (valem para eliminação): na pergunta em andamento, só as anteriores. */
export const encerradas = (state: string, current: number) => (state === "lobby" ? 0 : state === "question" ? Math.max(0, current) : current + 1);

/** No modo sobrevivência, quem sobrevive acertou TODAS as perguntas já encerradas. */
export function sobrevivente(respostas: { q: number; correct: boolean }[], total: number): boolean {
  const certas = new Set(respostas.filter((r) => r.correct && r.q < total).map((r) => r.q));
  return certas.size >= total;
}

/** Pergunta de verdadeiro ou falso = duas opções fixas "Verdadeiro" e "Falso" (não precisa de campo novo no banco). */
export const VF_OPCOES = ["Verdadeiro", "Falso"];
export const ehVF = (p: { opcoes: string[] }) => p.opcoes.length === 2 && p.opcoes[0] === VF_OPCOES[0] && p.opcoes[1] === VF_OPCOES[1];

/** Imagem de pergunta: data URL de foto reduzida no navegador (até ~220 KB). */
export const IMAGEM_MAX = 300_000;
export const imagemValida = (s: unknown): s is string => typeof s === "string" && s.length <= IMAGEM_MAX && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s);
/** Alinha as imagens às perguntas: mesmo tamanho, só data URLs válidas. */
export const alinharImagens = (bruto: unknown, n: number): (string | null)[] => Array.from({ length: n }, (_, i) => { const x = Array.isArray(bruto) ? bruto[i] : null; return imagemValida(x) ? x : null; });
/** Nome e sobrenome (modo sem anônimos). */
export const temSobrenome = (s: string) => s.trim().split(/\s+/).filter((w) => w.length > 1).length >= 2;
