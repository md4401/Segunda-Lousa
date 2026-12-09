import { rs } from "../rust";
/** Parecer descritivo: registros rápidos (tags) e notas do mês viram um rascunho em linguagem profissional. O professor sempre revisa. */
export const QUICK_TAGS: { id: string; label: string; tone: "pos" | "att"; phrase: string }[] = [
  { id: "participou", label: "Participou bem", tone: "pos", phrase: "participou ativamente das aulas" },
  { id: "colaborou", label: "Ajudou colegas", tone: "pos", phrase: "colaborou com os colegas nas atividades em grupo" },
  { id: "evoluiu", label: "Evoluiu", tone: "pos", phrase: "apresentou evolução na compreensão dos conteúdos" },
  { id: "autonomia", label: "Autonomia", tone: "pos", phrase: "mostrou autonomia na realização das tarefas" },
  { id: "dificuldade", label: "Dificuldade no conteúdo", tone: "att", phrase: "demonstrou dificuldade em acompanhar alguns conteúdos" },
  { id: "disperso", label: "Disperso / conversa", tone: "att", phrase: "teve momentos de dispersão que afetaram a concentração" },
  { id: "tarefa", label: "Tarefa atrasada", tone: "att", phrase: "deixou de entregar algumas atividades no prazo" },
  { id: "material", label: "Sem material", tone: "att", phrase: "esteve sem o material necessário em algumas aulas" },
  { id: "reforco", label: "Precisa de reforço", tone: "att", phrase: "se beneficiaria de atividades de reforço" },
];
const TAG = new Map(QUICK_TAGS.map((t) => [t.id, t]));
export const tagLabel = (id: string) => TAG.get(id)?.label ?? id;

export type OpinionInput = { name: string; periodLabel: string; tags: string[]; notes: string[]; attendancePct: number | null; average: number | null };

/** Frases por modelo (sem IA). Não inventa fatos: só usa o que foi registrado. Sem registros, devolve null. (Núcleo Rust: opinion.rs) */
export const templateOpinion = (i: OpinionInput) => rs<string | null>("templateOpinion", i, QUICK_TAGS.map(({ id, tone, phrase }) => ({ id, tone, phrase })));
