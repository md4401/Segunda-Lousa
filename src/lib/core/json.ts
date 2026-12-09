import { rs } from "../rust";
// Núcleo Rust (rust/core/src/json.rs).
/** Extrai o primeiro objeto JSON balanceado do texto (o modelo pode escrever algo antes/depois). */
export const extrairJson = (t: string) => rs<Record<string, unknown> | null>("extrairJson", t);

/** Interpreta a resposta do modelo: chamada de ferramenta, texto final ou formato inválido. Tolera variações de campo ("acao":"gerar_prova", "tool", "resposta"…). */
export const interpretarResposta = (j: Record<string, unknown>, ferramentas: string[]) =>
  rs<{ tipo: "ferramenta"; nome: string; args: unknown } | { tipo: "texto"; texto: string } | { tipo: "invalida" }>("interpretarResposta", j, ferramentas);
