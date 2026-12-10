import sys, os, json
sys.path.insert(0, '/tmp/w/scripts')
import uem, uem_gab
D = '/tmp/w/uem/ed/'; OUT = '/tmp/w/out/uem'; os.makedirs(OUT, exist_ok=True)
U = 'https://www.vestibular.uem.br/provas/'
ED = []
for y in (16, 17, 18, 20, 21, 22, 23, 24, 25): ED.append(('ve', y))
for y in (17, 18, 19, 23, 24, 25): ED.append(('in', y))
allrows = []; man = []
for kind, y in ED:
    tag = '%s%d' % (kind, y); pdf = D + tag + '_P1.pdf'; gp = D + tag + '_gab.pdf'
    if not (os.path.exists(pdf) and os.path.exists(gp)) or os.path.getsize(pdf) < 10000: print('falta', tag); continue
    if uem_gab.provisorio(gp): print('provisório, pulado', tag); continue
    g = uem_gab.text_decode(gp)
    if len(g) < 30: g = uem_gab.decode(gp)
    ano = 2000 + y
    nome = 'Vestibular de %s %d' % ('Verão' if kind == 've' else 'Inverno', ano)
    p1 = 'P1G1' if y <= 19 else 'P1'
    urlp = U + ('%s%d/%s.pdf' % (kind, y, p1)); urlg = U + ('%s%d/%s.pdf' % (kind, y, 'GabDef1' if (kind, y) == ('ve', 16) else 'gabdef'))
    rows, qs = uem.build(pdf, g, urlp, urlg, 'uem-' + tag, 'UEM ' + nome, 'Prova 1 · Conhecimentos Gerais', ano)
    for r in rows:
        if r['tem_figura'] or 'Texto de apoio' in r['notas']:
            im = uem.crops(pdf, r['numero'], OUT, '%s__%d' % (r['edicao_id'], r['numero']))
            if im: man.append({'instituicao': 'UEM', 'exam': r['exam'], 'ano': ano, 'fase': r['fase'], 'numero': r['numero'], 'imagens': im, 'pagina': r['pagina']}); r['tem_figura'] = True
    print(tag, 'gab', len(g), 'qs', len(qs), 'rows', len(rows), 'ok', sum(r['qualidade'] == 'ok' for r in rows), flush=True)
    allrows += rows
with open('/tmp/w/out/publicas-uem.jsonl', 'w') as fh:
    for r in allrows: fh.write(json.dumps(r, ensure_ascii=False) + '\n')
with open(OUT + '/manifesto.jsonl', 'w') as fh:
    for m in man: fh.write(json.dumps(m, ensure_ascii=False) + '\n')
print('total', len(allrows), 'imagens', len(man))
