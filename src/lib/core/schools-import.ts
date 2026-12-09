/** Leitura do Censo Escolar (Inep) para o catálogo de escolas. Funções puras, testáveis sem o arquivo real. */
import { rs } from "../rust";

/** "COLEGIO SAO JOAO BATISTA" → "Colegio Sao Joao Batista" (sem inventar acentos que o Inep não traz). Núcleo Rust: schools_import.rs */
export const titleCase = (s: string) => rs<string>("titleCase", s);

export const DEPENDENCIA: Record<string, string> = { "1": "Federal", "2": "Estadual", "3": "Municipal", "4": "Privada" };
export const REQUIRED = ["CO_ENTIDADE", "NO_ENTIDADE", "SG_UF", "NO_MUNICIPIO"] as const;

export type SchoolRow = { inepCode: string; name: string; nameNorm: string; city: string; cityNorm: string; uf: string; neighborhood: string | null; dependency: string | null };

export const missingColumns = (headers: string[]) => rs<(typeof REQUIRED)[number][]>("missingColumns", headers);

/** Converte uma linha do CSV em registro, ou null se a escola não deve entrar (inativa, fora do EF/EM, dado inválido). */
export const toSchool = (r: Record<string, string>) => rs<SchoolRow | null>("toSchool", r);
