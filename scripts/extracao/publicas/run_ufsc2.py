import sys, os, json, re
sys.path.insert(0, '/tmp/w/scripts')
import ufsc, ufsc_crop
D = '/tmp/w2/ufsc/pdf/'; OUT = '/tmp/w2/out/ufsc2'; os.makedirs(OUT, exist_ok=True)
B = 'https://vestibularunificado20242.ufsc.br/files/2024/06/'
exam = 'UFSC Vestibular Unificado 2024 (2º semestre)'
rows_all = []; man = []
for lang, gf, pf, tag in (('Inglês', 'Gabarito-Ingles-Preliminar.pdf', 'Prova-Ingles-fig.pdf', 'ing'), ('Espanhol', 'Gabarito-Espanhol-Preliminar.pdf', 'Prova-Espanhol-fig.pdf', 'esp')):
    rows, g, qs = ufsc.build(D + pf, D + gf, B + pf, B + gf, 'ufsc-2024-2-' + tag, exam, 2024, 'Prova 1' if tag == 'ing' else 'Prova 1 · Caderno Espanhol', lang)
    if tag == 'esp': rows = [r for r in rows if 7 <= r['numero'] <= 10]  # demais questões idênticas às do caderno Inglês
    for r in rows:
        r['versao'] = lang if tag == 'esp' else None
        r['notas'] = (r['notas'] + ' Gabarito oficial PRELIMINAR (o site não publica o definitivo).').strip(); r['qualidade'] = 'revisar'
        if r['tem_figura'] or 'Fórmulas' in r['notas'] or 'imagem na prova' in r['notas']:
            anchor = [int(x) for x in re.findall(r'Texto de apoio (\d+) é imagem', r['notas'])] or None
            im = ufsc_crop.recorta(D + pf, r['numero'], OUT, '%s__%d' % (r['edicao_id'], r['numero']), extra_anchor=anchor)
            if im:
                r['tem_figura'] = True
                man.append({'instituicao': 'UFSC', 'exam': exam, 'ano': 2024, 'fase': r['fase'], 'numero': r['numero'], 'imagens': im, 'pagina': r['pagina']})
    print(tag, len(rows), sum(r['qualidade'] == 'ok' for r in rows)); rows_all += rows
with open('/tmp/w2/out/publicas-ufsc-2024-2.jsonl', 'w') as f:
    for r in rows_all: f.write(json.dumps({k: v for k, v in r.items() if k != 'somatorio'}, ensure_ascii=False) + '\n')
with open(OUT + '/manifesto.jsonl', 'w') as f:
    for m in man: f.write(json.dumps(m, ensure_ascii=False) + '\n')
print('total', len(rows_all), 'imagens', len(man))
