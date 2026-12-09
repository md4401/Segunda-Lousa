import { rs } from "../rust";
/** Token assinado do QR do cartão: liga aplicação + aluno (HMAC-SHA256 no núcleo Rust: rust/core/src/card_token.rs). Não concede acesso sozinho; quem abre precisa estar autenticado e autorizado na turma. */
export const signCard = (appId: string, studentId: string, secret: string) => rs<string>("signCard", appId, studentId, secret);
export const verifyCard = (token: string, secret: string) => rs<{ appId: string; studentId: string } | null>("verifyCard", token, secret);
