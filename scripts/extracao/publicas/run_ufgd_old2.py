import sys, os, json, re
sys.path.insert(0, '/tmp/w/scripts')
import utfpr, uem
utfpr.MODE = 'dot'
uem.ITEM = re.compile(r'^\s*\(([A-E])\)\s*(.*)$')
D = '/tmp/w/ufgd/'; OUT = '/tmp/w/out/ufgd_old2'; os.makedirs(OUT, exist_ok=True)
B = 'https://files.ufgd.edu.br/arquivos/arquivos/78/CENTRO-DE-SELECAO/editais_antigo/'
def gab_cols(p):
    res = {}
    for ln in utfpr.txt(p).splitlines():
        t = re.sub(r'\*', '', ln); t = re.sub(r'\b[A-Za-zÀ-ú]{2,}\b', ' ', t)
        toks = re.findall(r'\d+|(?<![A-Za-z0-9])[A-E](?![A-Za-z0-9])', t)
        i = 0
        while i < len(toks):
            if toks[i].isdigit() and i+1 < len(toks) and not toks[i+1].isdigit() and 1 <= int(toks[i]) <= 100:
                res.setdefault(int(toks[i]), toks[i+1]); i += 2
            else: i += 1
    return res
EX = [(2009, 'psv2009_A', 'psv2009_gab', 'Prova_A_2009.pdf', 'Gabarito_2009.pdf'), (2010, 'psv2010_A', 'psv2010_gab', 'Prova_A_2010.pdf', 'Gabarito_2010.pdf'), (2011, 'psv2011_A', 'psv2011_gab', 'Prova_A_2011.pdf', 'Gabarito_2011.pdf'), (2012, 'psv2012_A', 'psv2012_gab', 'Prova_A_psv2012.pdf', 'Edital_Homologacao_Gabarito_Oficial_psv2012.pdf'),
      (2013, 'psv2013_A', 'psv2013_gab', 'Prova_A_Vestibular_2013.pdf', 'Edtal_Homologacao_Gabarito_oficial_psv2013.pdf')]
allrows = []; man = []
FT2 = re.compile(r'\s*(VESTIBULAR 20\d\d UFGD.*|PSV-20\d\d/UFGD.*|P[áa]gina \d+.*)$')
for ano, pv, gb, up, ug in EX:
    g = gab_cols(D+gb+'.pdf'); pdf = D+pv+'.pdf'
    rows, qs = utfpr.build(pdf, g, B+up, B+ug, 'ufgd-%d-a' % ano, 'UFGD Vestibular %d (PSV-%d)' % (ano, ano), 'Prova A', ano, None, inst='UFGD')
    keep = [r for r in rows if [a['key'] for a in r['alternativas']] == list('ABCDE') and all(a['text'] for a in r['alternativas'])]
    for r in keep:
        if re.search(r'\bObserve\b|a seguir|\bseguinte|figura|gráfico|tabela', r['enunciado'], re.I) and not r['tem_figura']:
            r['tem_figura'] = True; r['qualidade'] = 'revisar'; r['notas'] = (r['notas'] + ' Pode ter figura/quadro: conferir o recorte anexado.').strip()
        if r['tem_figura'] or 'Texto de apoio' in r['notas']:
            im = utfpr.crops2(pdf, r['numero'], OUT, '%s__%d' % (r['edicao_id'], r['numero']))
            if im: man.append({'instituicao': 'UFGD', 'exam': r['exam'], 'ano': ano, 'fase': r['fase'], 'numero': r['numero'], 'imagens': im, 'pagina': r['pagina']}); r['tem_figura'] = True
    print(ano, 'gab', len(g), 'qs', len(qs), 'rows', len(rows), 'keep', len(keep), 'ok', sum(r['qualidade'] == 'ok' for r in keep), flush=True)
    allrows += keep
with open('/tmp/w/out/publicas-ufgd-old2.jsonl', 'w') as fh:
    for r in allrows: fh.write(json.dumps(r, ensure_ascii=False)+'\n')
with open(OUT+'/manifesto.jsonl', 'w') as fh:
    for m in man: fh.write(json.dumps(m, ensure_ascii=False)+'\n')
print('total', len(allrows), 'imagens', len(man))
