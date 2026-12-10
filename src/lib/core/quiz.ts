import { rs } from "../rust";
/** Regras puras do quiz ao vivo (sem banco): pontuação, código de entrada e leitura do texto das perguntas. */
export type Pergunta = { texto: string; opcoes: string[]; certa: number; segundos: number };

/** 1000 pontos por resposta certa na hora; cai até 500 conforme o tempo se esgota. Errada ou fora do tempo: 0. (Núcleo Rust: quiz.rs) */
export const pontosDaResposta = (certa: boolean, ms: number, segundos: number) => rs<number>("pontosDaResposta", certa, ms, segundos);

const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sem O/0/I/1 para não confundir na lousa
export function gerarCodigo(rand: (n: number) => number = (n) => Math.floor(Math.random() * n)): string {
  return Array.from({ length: 6 }, () => ALFABETO[rand(ALFABETO.length)]).join("");
}
export const normalizarCodigo = (s: string) => rs<string>("normalizarCodigo", s);

export const normalizarApelido = (s: string) => rs<string>("normalizarApelido", s);

/**
 * Formato do professor (uma pergunta por bloco, separado por linha em branco):
 *   Quanto é 2+2?
 *   * 4
 *   - 3
 *   - 5
 * "*" marca a certa; "-" as erradas (2 a 4 opções). Opcional: "[20s]" no fim da pergunta define os segundos.
 */
export const lerPerguntas = (texto: string) => rs<{ perguntas: Pergunta[]; erros: string[] }>("lerPerguntas", texto);

export const perguntasParaTexto = (ps: Pergunta[]) => rs<string>("perguntasParaTexto", ps);

export function ranking<T extends { id: string; score: number; nickname: string }>(jogadores: T[]) {
  return [...jogadores].sort((a, b) => b.score - a.score || a.nickname.localeCompare(b.nickname, "pt-BR")).map((j, i) => ({ ...j, pos: i + 1 }));
}

/** Valida perguntas vindas do construtor ou da GizIA (formato estruturado). */
export const validarPerguntas = (entrada: unknown) => rs<{ perguntas: Pergunta[]; erros: string[] }>("validarPerguntas", entrada);

export * from "./quiz-modos";
