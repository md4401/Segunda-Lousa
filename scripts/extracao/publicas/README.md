# Extração de questões de instituições públicas

Scripts usados para extrair questões de PDFs oficiais (Enem/Inep, Unioeste, UDESC, UEG, UFAM) para JSONL no formato de `scripts/extracao/lib.py`.
Os caminhos (`/tmp/w/...`, pasta de downloads do Enem) estão fixos nos scripts; ajuste antes de reutilizar.

Resultado importado no Neon como `status = curation` (ver `data/questoes-extraidas/publicas-*.jsonl`):

| Fonte | Questões |
|---|---|
| Enem 2009 e 2011–2025 (regular) | 2.868 |
| Enem PPL 2020–2022 | 539 |
| UFAM PSC 2021–2027 | 965 |
| UDESC 2015–2023 | 945 |
| UEG 2022/1–2027/1 | 607 |
| Unioeste 2025 (Padrão, tarde) | 70 |

Correção de 10/12: a leitura em duas colunas cortava palavras na junção das colunas (cerca de metade dos enunciados do Enem); agora a calha é detectada por página. Enem e UFAM foram reextraídos e reimportados.

Limitações conhecidas: Enem 2010 e 1998–2008 não extraídos; UDESC 2019/1 tarde e 2024/1 são PDFs escaneados (sem OCR); língua estrangeira da UDESC (29–36) não extraída; figuras só anexadas para parte das questões do Enem; questões sem gabarito (anuladas ou não casadas) ficam com `answer` nulo.
Importar: `pnpm db:importar-questoes data/questoes-extraidas/publicas-*.jsonl` (idempotente).
