/** Adaptações de prova para leitores diferentes. O professor escolhe; a GizIA reescreve o texto sem mudar o conteúdo avaliado. */
export const ADAPT_TAGS = [
  { id: "Comando em destaque", dica: "Põe em negrito o que o aluno deve fazer (calcule, marque, explique)." },
  { id: "Texto em blocos", dica: "Divide enunciados longos em parágrafos curtos, um assunto por bloco." },
  { id: "Destaque do essencial", dica: "Negrito nos dados e palavras-chave que o aluno precisa usar." },
  { id: "Estrutura previsível", dica: "Mesma ordem em todas as questões: contexto, dados, comando." },
  { id: "Linguagem simples", dica: "Troca palavras difíceis por mais comuns, sem mudar o conteúdo." },
  { id: "Frases curtas", dica: "Quebra frases longas em frases diretas." },
  { id: "Apoio de vocabulário", dica: "Explica termos difíceis entre parênteses, sem entregar a resposta." },
  { id: "Passo a passo", dica: "Organiza o enunciado em etapas numeradas quando faz sentido." },
] as const;
export const TAGS_PADRAO = ["Comando em destaque", "Texto em blocos", "Destaque do essencial", "Estrutura previsível"];
export const tagValida = (t: string) => ADAPT_TAGS.some((x) => x.id === t);
export type VersaoSugerida = { id: string; nome: string; para: string; tags: string[]; pedidos: string[] };
