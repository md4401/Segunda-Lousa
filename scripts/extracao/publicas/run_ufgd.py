import sys, os, json, re
sys.path.insert(0, '/tmp/w/scripts')
import utfpr, uem
utfpr.MODE = 'q'
uem.ITEM = re.compile(r'^\s*\(([A-E])\)\s*(.*)$')
D = '/tmp/w/ufgd/'; OUT = '/tmp/w/out/ufgd'; os.makedirs(OUT, exist_ok=True)
B = 'https://files.ufgd.edu.br/arquivos/arquivos/78/CENTRO-DE-SELECAO/editais_antigo/'
def gab19(p):
    res = {}; area = None
    for ln in utfpr.txt(p).splitlines():
        t = re.sub(r'\b[A-Za-zÀ-ú]{2,}\b', ' ', ln)
        toks = re.findall(r'\d+|(?<![A-Za-z0-9])[A-E](?![A-Za-z0-9])', t)
        if len(toks) >= 2 and toks[0].isdigit() and not toks[1].isdigit() and 1 <= int(toks[0]) <= 100: res.setdefault(int(toks[0]), toks[1])
    return res
g = gab19(D+'psv2019_gab.pdf'); print('gab', len(g), sorted(g.items())[:6], max(g))
pdf = D+'psv2019_A.pdf'
rows, qs = utfpr.build(pdf, g, B+'PSV-2019_TIPOA.pdf', B+'Edital_Homologacao_CCS_46_gabarito%20definitivo_PSV%202019.pdf', 'ufgd-2019-a', 'UFGD Vestibular 2019 (PSV-2019)', 'Prova A', 2019, None, inst='UFGD')
print(len(qs), len(rows))
import collections; print(collections.Counter(r['qualidade'] for r in rows), collections.Counter(len(r['alternativas']) for r in rows))
for r in rows[:3]: print(r['numero'], r['gabarito'], r['qualidade'], r['enunciado'][:80].replace('\n',' '), [a['text'][:20] for a in r['alternativas']])
keep = [r for r in rows if [a['key'] for a in r['alternativas']] == list('ABCDE') and all(a['text'] for a in r['alternativas'])]
man = []
for r in keep:
    if re.search(r'\bObserve\b|a seguir|\bseguinte', r['enunciado'], re.I) and not r['tem_figura']:
        r['tem_figura'] = True; r['qualidade'] = 'revisar'; r['notas'] = (r['notas'] + ' Pode ter figura/quadro: conferir o recorte anexado.').strip()
    if r['tem_figura'] or 'Texto de apoio' in r['notas']:
        im = uem.crops(pdf, r['numero'], OUT, '%s__%d' % (r['edicao_id'], r['numero']))
        if im: man.append({'instituicao': 'UFGD', 'exam': r['exam'], 'ano': 2019, 'fase': r['fase'], 'numero': r['numero'], 'imagens': im, 'pagina': r['pagina']}); r['tem_figura'] = True
print('keep', len(keep), 'imagens', len(man))
with open('/tmp/w/out/publicas-ufgd.jsonl', 'w') as fh:
    for r in keep: fh.write(json.dumps(r, ensure_ascii=False)+'\n')
with open(OUT+'/manifesto.jsonl', 'w') as fh:
    for m in man: fh.write(json.dumps(m, ensure_ascii=False)+'\n')
