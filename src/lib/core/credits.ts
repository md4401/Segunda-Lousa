import { rs } from "../rust";
/** Créditos de IA: 1 crédito = 1.000 tokens (entrada + saída). Regra no núcleo Rust (rust/core/src/credits.rs). */
export const TOKENS_POR_CREDITO = 1000;
export const creditsOf = (tokens: number) => rs<number>("creditsOf", tokens);
/** Estimativa quando o provedor não informa o uso: ~3,3 caracteres por token em português. */
export const estimateTokens = (chars: number) => rs<number>("estimateTokens", chars);
export const fmtCredits = (c: number) => (Math.round(c * 10) / 10).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
