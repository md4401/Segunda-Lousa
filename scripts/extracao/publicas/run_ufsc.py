import sys, os, json, re
sys.path.insert(0, '/tmp/w/scripts')
import ufsc, ufsc_crop
D = '/tmp/w/ufsc/pdf/'; G = '/tmp/w/ufsc/gab/'
OUT = '/tmp/w/out/ufsc'; os.makedirs(OUT, exist_ok=True)
ED = [
 # (ano, tag, nome_exam, prova, gabarito(pdf|html), url_prova, url_gab, g_loader)
 (2024, 'p1_2024', 'g1_2024.pdf', 'Prova 1', 'https://vestibularunificado2024.ufsc.br/provas-e-gabaritos/', 'https://vestibularunificado2024.ufsc.br/provas-e-gabaritos/', 'ufsc-2024'),
 (2024, 'p2_2024', 'g2_2024.pdf', 'Prova 2', 'https://vestibularunificado2024.ufsc.br/provas-e-gabaritos/', 'https://vestibularunificado2024.ufsc.br/provas-e-gabaritos/', 'ufsc-2024'),
 (2026, 'p1_2026', 'g1_2026.pdf', 'Prova 1', 'https://vestibularunificado2026.ufsc.br/provas-e-gabaritos-definitivos/', 'https://vestibularunificado2026.ufsc.br/provas-e-gabaritos-definitivos/', 'ufsc-2026'),
 (2026, 'p2_2026', 'g2_2026.pdf', 'Prova 2', 'https://vestibularunificado2026.ufsc.br/provas-e-gabaritos-definitivos/', 'https://vestibularunificado2026.ufsc.br/provas-e-gabaritos-definitivos/', 'ufsc-2026'),
 (2019, 'p1_20192', '../gab/g20192p1.html', 'Prova 1', 'https://php.coperve.ufsc.br/vestibular20192/provas/20192-p1-amarela.pdf', 'http://php.coperve.ufsc.br/vestibular20192/gabaritos/definitivo/vestgab01_p1_AMARELA.html', 'ufsc-2019-2'),
 (2019, 'p2_20192', '../gab/g20192p2.html', 'Prova 2', 'https://php.coperve.ufsc.br/vestibular20192/provas/20192-p2-amarela.pdf', 'http://php.coperve.ufsc.br/vestibular20192/gabaritos/definitivo/vestgab01_p2_AMARELA.html', 'ufsc-2019-2'),
]
rows_all = []; man = []
for ano, tag, gab, fase, up, ug, edid in ED:
    pdf = D + tag + '.pdf'
    if not os.path.exists(pdf) or os.path.getsize(pdf) < 10000: print('falta', tag); continue
    g = ufsc.gabarito_html(D + gab) if gab.endswith('.html') else None
    exam = 'UFSC Vestibular %s%s' % (ano, ' (2º semestre)' if tag.endswith('20192') else '')
    rows, gg, qs = ufsc.build(pdf, D + gab, up, ug, edid + '-' + fase[-1], exam, ano, fase, 'amarela', g=g)
    # recortes para questões revisar (fórmulas/figuras/textos-imagem)
    for r in rows:
        if r['qualidade'] == 'revisar' and (r['tem_figura'] or 'Fórmulas' in r['notas'] or 'imagem na prova' in r['notas']):
            anchor = [int(x) for x in re.findall(r'Texto de apoio (\d+) é imagem', r['notas'])] or None
            nome = '%s__%d' % (r['edicao_id'], r['numero'])
            im = ufsc_crop.recorta(pdf, r['numero'], OUT, nome, extra_anchor=anchor)
            if im:
                r['tem_figura'] = True
                man.append({'instituicao': 'UFSC', 'exam': exam, 'ano': ano, 'fase': fase, 'numero': r['numero'], 'imagens': im, 'pagina': r['pagina']})
    print(tag, len(rows), 'ok:', sum(r['qualidade'] == 'ok' for r in rows), 'sem gabarito/abertas:', len(qs) - len(rows))
    rows_all += rows
with open('/tmp/w/out/publicas-ufsc.jsonl', 'w') as f:
    for r in rows_all: f.write(json.dumps({k: v for k, v in r.items() if k != 'somatorio'}, ensure_ascii=False) + '\n')
with open(OUT + '/manifesto.jsonl', 'w') as f:
    for m in man: f.write(json.dumps(m, ensure_ascii=False) + '\n')
print('total', len(rows_all), 'imagens', len(man))
