import sys, os, json
sys.path.insert(0, '/tmp/w/scripts')
import uepg
D = '/tmp/w/uepg/'; B = 'https://www2.uepg.br/cps/wp-content/uploads/sites/270/2025/12/'
GAB = 'EDITAL-N-51_2025-_CPS_GABARITO-VESTIBULAR-2025_Apos-Recursos'
G = uepg.gabarito(D + GAB + '.pdf')
OUT = '/tmp/w/out/uepg'; os.makedirs(OUT, exist_ok=True)
JOBS = [('Conhecimentos-Gerais-2025', 'cg', 'Conhecimentos Gerais', 'UEPG Vestibular 2025 · Conhecimentos Gerais')] + \
       [(f, 'voc', 'Provas Vocacionadas · Grupo %d' % i, 'UEPG Vestibular 2025 · Grupo %d' % i) for i, f in enumerate(['Grupo-1-Por-Mat-His-2025', 'Grupo-2-Por-Mat-Fis-2025', 'Grupo-3-Por-Geo-His-2025', 'Grupo-4-Qui-Bio-Fis-2025', 'Grupo-5-Qui-Mat-Fis-2025', 'Grupo-6-Por-Biol-His-2025'], 1)]
allrows = []; man = []
for f, tipo, fase, exam in JOBS:
    pdf = D + f + '.pdf'
    rows, qs, tx, rg = uepg.build(pdf, G, B + f + '.pdf', B + GAB + '.pdf', 'uepg-2025-' + f[:7].lower(), exam, fase, 2025, tipo)
    for r in rows:
        if r['tem_figura']:
            im = uepg.crops(pdf, r['numero'], OUT, '%s__%d' % (r['edicao_id'], r['numero']))
            if im: man.append({'instituicao': 'UEPG', 'exam': exam, 'ano': 2025, 'fase': r['fase'], 'numero': r['numero'], 'imagens': im, 'pagina': r['pagina']})
    print(f, len(rows), 'ok', sum(r['qualidade'] == 'ok' for r in rows), 'faixas', rg, flush=True)
    allrows += rows
with open('/tmp/w/out/publicas-uepg.jsonl', 'w') as fh:
    for r in allrows: fh.write(json.dumps(r, ensure_ascii=False) + '\n')
with open(OUT + '/manifesto.jsonl', 'w') as fh:
    for m in man: fh.write(json.dumps(m, ensure_ascii=False) + '\n')
print('total', len(allrows), 'imagens', len(man))
