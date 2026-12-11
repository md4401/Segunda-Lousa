import sys, os, json, re
sys.path.insert(0, '/tmp/w2/scripts'); sys.path.insert(0, '/tmp/w/scripts')
import uem2, uem, uem_gab
R = '/tmp/w2/uem/raw/'; OUT = '/tmp/w2/out/uem2'; os.makedirs(OUT, exist_ok=True)
U = 'https://www.vestibular.uem.br/provas/'
DISC = [('ART', 'Arte', 'arte'), ('BIO', 'Biologia', 'biologia'), ('EDF', 'Educação Física', 'educacao-fisica'), ('FIL', 'Filosofia', 'filosofia'), ('FIS', 'Física', 'fisica'),
        ('GEO', 'Geografia', 'geografia'), ('HIS', 'História', 'historia'), ('MAT', 'Matemática', 'matematica'), ('QUI', 'Química', 'quimica'), ('SOC', 'Sociologia', 'sociologia')]
LANG = [('Espanhol', 'espanhol'), ('Francês', 'frances'), ('Inglês', 'ingles')]
ED = [('ve', 16), ('ve', 17), ('ve', 18), ('ve', 19), ('ve', 20), ('in', 17), ('in', 18), ('in', 19)]
allrows = []; man = []; resumo = []

def mapgab(sec, blk):
    """casa seção parseada com bloco do gabarito; por número ou, se divergir, por posição."""
    ks = sorted(sec); gk = sorted(blk)
    if ks == gk or set(ks) <= set(gk): return {n: blk[n] for n in ks if n in blk}
    if len(ks) == len(gk): return {k: blk[g] for k, g in zip(ks, gk)}
    return {n: blk[n] for n in ks if n in blk}

def finish(rows, pdf, tag, ordinal_of, ano, prov):
    for r in rows:
        txt = r['enunciado'] + ' '.join(a['text'] for a in r['alternativas'])
        if r['disciplina'] in ('espanhol', 'frances', 'ingles') and re.search(r'\b(linhas?|lignes?|línea|líneas|lines?)\b', txt, re.I) and not r['_pre']:
            r['qualidade'] = 'revisar'; r['notas'] = (r['notas'] + ' Texto-base de língua estrangeira (linhas citadas) não incluído: conferir na prova original.').strip()
        if prov:
            r['qualidade'] = 'revisar'; r['notas'] = (r['notas'] + ' Gabarito oficial ainda PROVISÓRIO no site da UEM.').strip()
        weak = any(len(a['text']) < 14 for a in r['alternativas'])
        if weak and r['qualidade'] == 'ok': r['qualidade'] = 'revisar'; r['tem_figura'] = True; r['notas'] = (r['notas'] + ' Proposição curta: conferir o recorte anexado.').strip()
        if r['tem_figura'] or 'Texto de apoio' in r['notas'] or 'linhas citadas' in r['notas']:
            im = uem2.crops(pdf, r['numero'], OUT, '%s__%d' % (r['edicao_id'], r['numero']), ordinal=ordinal_of(r))
            if im:
                man.append({'instituicao': 'UEM', 'exam': r['exam'], 'ano': ano, 'fase': r['fase'], 'numero': r['numero'], 'imagens': im, 'pagina': r['pagina']}); r['tem_figura'] = True

for kind, y in ED:
    tag = '%s%d' % (kind, y); ano = 2000 + y
    nome = 'UEM Vestibular de %s %d' % ('Verão' if kind == 've' else 'Inverno', ano)
    gp = {2: R + tag + '_gab.pdf', 3: R + tag + '_gab.pdf'}
    if tag == 've16': gp = {2: R + 've16_gab2.pdf', 3: R + 've16_gab3.pdf'}
    gurl = lambda p: U + ('%s/GabDef%d.pdf' % (tag, p) if tag == 've16' else '%s/gabdef.pdf' % tag)
    prov = uem_gab.provisorio(gp[2])
    gb = {}
    for p in (2, 3):
        if os.path.exists(gp[p]): gb.update(uem2.gab_blocks(gp[p]))
    new19 = y >= 19 or tag == 've20'
    if tag == 've19':
        secs = uem2.parse(R + 've19_P1G1.pdf')
        rows = uem2.rows_from(secs[0], mapgab(secs[0], gb[1][0]), 'uem-ve19', nome, 'Prova 1 · Conhecimentos Gerais', ano, 'interdisciplinar', U + 've19/P1G1.pdf', gurl(1))
        finish(rows, R + 've19_P1G1.pdf', tag, lambda r: 0, ano, prov)
        allrows += rows; resumo.append((tag, 'Prova 1', len(secs[0]), len(rows)))
    # Prova 2: língua portuguesa / literatura / língua estrangeira
    p2 = R + tag + ('_P2_LLI.pdf' if new19 else '_P2.pdf')
    p2url = U + '%s/%s' % (tag, ('P2G1-LLI.pdf' if y == 19 else 'P2_lli.pdf') if new19 else 'P2G1.pdf')
    if os.path.exists(p2):
        secs = uem2.parse(p2, groups=True); blks = gb[2][:3]
        for si, sec in enumerate(secs[:3]):
            gab = mapgab(sec, blks[si]) if si < len(blks) else {}
            if si == 0:
                parts = [('Prova 2 · Língua Portuguesa e Literaturas', lambda n: n <= 15, lambda n: 'lingua-portuguesa' if n <= 10 else 'literatura', 'lp'),
                         ('Prova 2 · Língua Estrangeira (Espanhol)', lambda n: n >= 16, lambda n: 'espanhol', 'es')]
            else:
                parts = [('Prova 2 · Língua Estrangeira (%s)' % LANG[si][0], lambda n: True, lambda n, si=si: LANG[si][1], ['', 'fr', 'in'][si])]
            for fase, flt, dfn, sfx in parts:
                sub = {n: q for n, q in sec.items() if flt(n)}
                rows = []
                for n, q in sub.items():
                    rr = uem2.rows_from({n: q}, gab, 'uem-%s-p2-%s' % (tag, sfx), nome, fase, ano, dfn(n), p2url, gurl(2))
                    rows += rr
                for r in rows: r['_si'] = si
                finish(rows, p2, tag, lambda r: r['_si'] if r['numero'] >= 16 else 0, ano, prov)
                for r in rows: r.pop('_si')
                allrows += rows; resumo.append((tag, fase, len(sub), len(rows)))
    # conhecimentos específicos
    for k, (cod, dn, ds) in enumerate(DISC):
        if new19:
            pdf = R + '%s_P2_%s.pdf' % (tag, cod); blki = 3 + k; prova_g = 2
            purl = U + '%s/%s' % (tag, ('P2G1-%s.pdf' % cod) if y == 19 else 'P2_%s.pdf' % cod.lower()); fase = 'Prova 2 · Conhecimentos Específicos · ' + dn; pref = 'p2'
        else:
            pdf = R + '%s_P3_%s.pdf' % (tag, cod); blki = k; prova_g = 3
            purl = U + '%s/P3G1-%s.pdf' % (tag, cod); fase = 'Prova 3 · Conhecimentos Específicos · ' + dn; pref = 'p3'
        if not os.path.exists(pdf) or os.path.getsize(pdf) < 5000: print('falta', pdf); continue
        secs = uem2.parse(pdf); sec = secs[0]
        if prova_g not in gb or blki >= len(gb[prova_g]): print('sem bloco gab', tag, cod); continue
        gab = mapgab(sec, gb[prova_g][blki])
        rows = uem2.rows_from(sec, gab, 'uem-%s-%s-%s' % (tag, pref, cod.lower()), nome, fase, ano, ds, purl, gurl(prova_g))
        finish(rows, pdf, tag, lambda r: 0, ano, prov)
        allrows += rows; resumo.append((tag, fase, len(sec), len(rows)))
for r in allrows: r.pop('_pre', None)
for r in resumo: print(*r)
print('total', len(allrows), 'ok', sum(r['qualidade'] == 'ok' for r in allrows), 'imagens', len(man))
with open('/tmp/w2/out/publicas-uem-p2p3.jsonl', 'w') as fh:
    for r in allrows: fh.write(json.dumps(r, ensure_ascii=False) + '\n')
with open(OUT + '/manifesto.jsonl', 'w') as fh:
    for m in man: fh.write(json.dumps(m, ensure_ascii=False) + '\n')
