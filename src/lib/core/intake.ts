import { rs } from "../rust";
export type MsgIntake = { role: "user" | "assistant"; content: string; isError?: boolean };

/**
 * Trava de criação (núcleo Rust: rust/core/src/intake.rs): a GizIA só cria prova, plano de aula ou apresentação depois de entrevistar o professor.
 * Vale quando (a) já houve ao menos uma resposta da GizIA com perguntas nesta conversa, e (b) a chamada vem com confirmado=true,
 * ou quando o professor pede expressamente para não perguntar.
 */
export const podeCriar = (historico: MsgIntake[], confirmado: unknown) =>
  rs<{ ok: true } | { ok: false; motivo: string }>("podeCriar", historico, confirmado === true);
