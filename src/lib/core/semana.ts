import { rs } from "../rust";
// Núcleo Rust (rust/core/src/semana.rs e listas.rs).
/** Segunda-feira (YYYY-MM-DD) da semana da data dada. */
export const semanaDe = (iso: string) => rs<string>("semanaDe", iso);
/** "Texto | https://…" por linha → links válidos (só http/https). */
export const lerLinks = (txt: string) => rs<{ label: string; url: string }[]>("lerLinks", txt);
