import sys, os, json, re, subprocess
sys.path.insert(0, '/tmp/w/scripts')
import utfpr, uem
utfpr.MODE = 'dot'
uem.ITEM = re.compile(r'^\s*\(?([A-E])[\.\)]\s+(.*)$')
D = '/tmp/w/uenp/'; OUT = '/tmp/w/out/uenp'; os.makedirs(OUT, exist_ok=True)
U = 'https://vestibular.uenp.edu.br/historico/docs/%d/%d_%s.pdf'
def gab(p):
    res = {}
    for ln in utfpr.txt(p).splitlines():
        t = re.sub(r'Anulada', 'X', ln); t = re.sub(r'\b[A-Za-zÀ-ú]{2,}\b', ' ', t)
        toks = re.findall(r'\d+|(?<![A-Za-z0-9])[A-EX](?![A-Za-z0-9])', t); cur = None
        for tk in toks:
            if tk.isdigit():
                cur = int(tk) if 1 <= int(tk) <= 80 and len(tk) <= 2 else None
            elif cur is not None:
                res.setdefault(cur, []).append(tk)
    return res
def disc(p):
    cur = None; d = {}
    for ln in utfpr.txt(p).splitlines():
        m = re.match(r'^\s*Prova de (Biologia|Filosofia|Física|Geografia|História|Língua [^–]+?|INGLÊS|Matemática|Química|Sociologia)\s*(?:[–-].*)?$', ln)
        if m: cur = m[1].strip(); continue
        m = re.match(r'^\s*(\d{2})\.\s', ln)
        if m and cur and int(m[1]) not in d: d[int(m[1])] = cur.replace('Língua Estrangeira Moderna: ', 'Língua Estrangeira – ').replace('INGLÊS', 'Língua Estrangeira – Inglês')
    return d
allrows = []; man = []
for ano in range(2021, 2027):
    g = gab(D+'%d_Gabarito_Definitivo.pdf' % ano)
    for ver in ('ingles', 'espanhol'):
        pdf = D+'%d_prova_%s.pdf' % (ano, ver); dr = disc(pdf)
        gb = {}
        for n, L in g.items():
            if len(L) >= 2: gb[n] = L[0] if ver == 'ingles' else L[1]
            elif ver == 'ingles': gb[n] = L[0]
        gb = {n: v for n, v in gb.items() if v in 'ABCDEX'}
        rows, qs = utfpr.build(pdf, gb, U % (ano, ano, 'prova_'+ver), U % (ano, ano, 'Gabarito_Definitivo'), 'uenp-%d-%s' % (ano, ver), 'UENP Vestibular %d' % ano, 'Prova única' + (' (opção Espanhol)' if ver == 'espanhol' else ''), ano, dr, inst='UENP')
        if ver == 'espanhol':
            rows = [r for r in rows if 31 <= r['numero'] <= 36]
            for r in rows: r['disciplina'] = 'Língua Estrangeira – Espanhol'
        keep = [r for r in rows if [a['key'] for a in r['alternativas']] == list('ABCDE') and all(a['text'] for a in r['alternativas'])]
        for r in keep:
            if r['tem_figura'] or 'Texto de apoio' in r['notas']:
                im = utfpr.crops2(pdf, r['numero'], OUT, '%s__%d' % (r['edicao_id'], r['numero']))
                if im: man.append({'instituicao': 'UENP', 'exam': r['exam'], 'ano': ano, 'fase': r['fase'], 'numero': r['numero'], 'imagens': im, 'pagina': r['pagina']}); r['tem_figura'] = True
        print(ano, ver, 'gab', len(g), 'qs', len(qs), 'rows', len(rows), 'keep', len(keep), 'ok', sum(r['qualidade'] == 'ok' for r in keep), flush=True)
        allrows += keep
with open('/tmp/w/out/publicas-uenp.jsonl', 'w') as fh:
    for r in allrows: fh.write(json.dumps(r, ensure_ascii=False)+'\n')
with open(OUT+'/manifesto.jsonl', 'w') as fh:
    for m in man: fh.write(json.dumps(m, ensure_ascii=False)+'\n')
print('total', len(allrows), 'imagens', len(man))
