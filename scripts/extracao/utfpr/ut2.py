"""Extrator UTFPR v2: analise por palavras (pdfplumber), colunas detectadas por pagina
(1, 2 ou 3), cabecalhos em varios formatos, textos de apoio e recortes PNG."""
import re, os, subprocess
import pdfplumber, pypdfium2 as pdfium

DISC = ['PORTUGUÊS','LÍNGUA PORTUGUESA','MATEMÁTICA','FÍSICA','QUÍMICA','BIOLOGIA','HISTÓRIA','GEOGRAFIA','INGLÊS','LÍNGUA INGLESA','CIÊNCIAS','LITERATURA','LÍNGUA ESTRANGEIRA']
HF = re.compile(r'(^Exame de Sele[çc][ãa]o\b|CONTINUA NA PR[ÓO]XIMA P[ÁA]GINA|UTFPR VESTIBULAR|Exame de Sele[çc][ãa]o\s*-\s*Ensino|Exame de Seleção\s*•|^\s*\d+\s*•|•\s*Exame|VESTIBULAR (DE )?(VER[ÃA]O|INVERNO)|CONCURSO VESTIBULAR|Caderno de Prova|PROCESSO SELETIVO|^\s*P[áa]gina\s+\d+|^\s*Rascunho\s*$)', re.I)
ALT = re.compile(r'^\(?([A-Ea-e])\)\s*(.*)$')

def _cols_thr(ws, W, thr, mingap=9):
    cov = [0] * (int(W) + 2)
    for w in ws:
        for x in range(max(0, int(w['x0'])), min(int(W), int(w['x1'])) + 1): cov[x] += 1
    segs = []; start = None; gap = 0; last = 0
    for x in range(len(cov)):
        if cov[x] > thr:
            if start is None: start = x
            last = x; gap = 0
        else:
            gap += 1
            if start is not None and gap >= mingap:
                segs.append((start, last)); start = None
    if start is not None: segs.append((start, last))
    out = []
    for s in segs:
        if out and (s[1] - s[0] < 110 or out[-1][1] - out[-1][0] < 110): out[-1] = (out[-1][0], s[1])
        else: out.append(s)
    if not out: return [(0, W)]
    b = [0] + [(out[i][1] + out[i+1][0]) / 2 for i in range(len(out) - 1)] + [W]
    return [(b[i], b[i+1]) for i in range(len(out))]

def _score(words, cols):
    sc = 0
    bs = [c[1] for c in cols[:-1]]
    for w in words:
        for bx in bs:
            if w['x0'] < bx - 1 < w['x1'] - 1: sc += 3
    # linhas com lacuna interna grande (colunas fundidas)
    rows = {}
    for w in words:
        c = [i for i, (a_, b_) in enumerate(cols) if a_ <= (w['x0'] + w['x1']) / 2 < b_]
        rows.setdefault((round(w['top'] / 3), c[0] if c else 0), []).append(w)
    for r in rows.values():
        r.sort(key=lambda w: w['x0'])
        for p, q in zip(r, r[1:]):
            if q['x0'] - p['x1'] > 22: sc += 1
    return sc

def columns(words, W, H=842):
    """Intervalos de coluna: testa varios limiares e fica com o layout de menor penalidade."""
    ws = [w for w in words if (w['x1'] - w['x0']) < 0.42 * W and 0.055 * H < w['top'] and w['bottom'] < 0.95 * H]
    if not ws: return [(0, W)]
    best = None
    for thr, mg in [(t, g) for g in (9, 6, 4) for t in (0, 1, 2, 3, 5, 8, 12)]:
        cols = _cols_thr(ws, W, thr, mg)
        sc = _score(ws, cols)
        if best is None or (sc, -len(cols)) < (best[0], -len(best[1])): best = (sc, cols)
    return best[1]

def page_lines(page, top_m=16, bot_m=16):
    W, H = page.width, page.height
    words = page.extract_words(keep_blank_chars=False, use_text_flow=False, x_tolerance=2, y_tolerance=2, extra_attrs=['size'])
    words = [w for w in words if w['top'] > top_m and w['bottom'] < H - bot_m]
    cols = columns(words, W, H)
    res = []
    for ci, (c0, c1) in enumerate(cols):
        cw = [w for w in words if c0 <= (w['x0'] + w['x1']) / 2 < c1]
        cw.sort(key=lambda w: (w['top'], w['x0']))
        lines = []
        for w in cw:
            if lines and abs(lines[-1]['top'] - w['top']) < 3.2:
                L = lines[-1]; L['w'].append(w); L['top'] = min(L['top'], w['top']); L['bottom'] = max(L['bottom'], w['bottom'])
            else: lines.append(dict(top=w['top'], bottom=w['bottom'], w=[w]))
        xs = sorted(min(w['x0'] for w in L['w']) for L in lines); cl = xs[int(0.12 * len(xs))] if xs else c0
        for L in lines:
            L['cl'] = cl
            L['w'].sort(key=lambda w: w['x0'])
            L['text'] = ' '.join(w['text'] for w in L['w']).strip()
            L['x0'] = L['w'][0]['x0']; L['x1'] = L['w'][-1]['x1']; L['c0'] = c0; L['c1'] = c1; L['col'] = ci; L['H'] = H; L['W'] = W
            sz = [w['size'] for w in L['w']]; L['sub'] = (max(sz) - min(sz)) > 1.4 and min(sz) < 0.86 * max(sz)
        res.append(lines)
    return res

def all_lines(pdf, first=0):
    out = []
    with pdfplumber.open(pdf) as d:
        for pi, p in enumerate(d.pages):
            if pi < first: continue
            for lines in page_lines(p):
                for L in lines:
                    if (HF.search(L['text']) and len(L['text']) < 90) or '_____' in L['text'] or '.....' in L['text']: continue
                    if re.fullmatch(r'\s*\d{1,3}\s*', L['text']) and (L['bottom'] > 0.95 * L['H'] or (L['top'] < 0.075 * L['H'] and L['x0'] > 0.6 * L['W'])): continue
                    L['pg'] = pi; out.append(L)
    return out

HEADS = {
  'q':  re.compile(r'^QUEST[ÃA]O\s+(\d{1,2})\)?\s*[-–—.:]?\s*(.*)$', re.I),
  'dot': re.compile(r'^(\d{2})\.\s*(.*)$'),
  'sp': re.compile(r'^(\d{2})(?!\d)(?:\s+([A-ZÁÉÍÓÚÂÊÔÃÕÇ“"(¿¡‘\'].*))?$'),
  'par': re.compile(r'^(\d{1,2})\)\s+(\S.*)$'),
}

def parse(lines, mode, maxn=80, dup_ok=True):
    """Devolve lista de questoes: dict(num, head, stem[], items[(k,[linhas])], pre[], dup)."""
    H = HEADS[mode]; qs = []; cur = None; expect = 1; orphan = []; indup = False; dexp = 0
    for i, L in enumerate(lines):
        t = L['text']; m = H.match(t); isq = False; dup = False
        if m:
            n = int(m[1])
            if ((L['x0'] - L['cl']) < 40 or mode == 'q') and 1 <= n <= maxn:
                if n in range(expect, expect + 4): isq = True; indup = False
                elif indup and n == dexp: isq = True; dup = True
                elif dup_ok and cur is not None and cur['alt'] == 'E' and expect > 8 and expect - 14 <= n < expect: isq = True; dup = True; indup = True
        if isq:
            if not qs: orphan = [o for o in orphan if o['pg'] == L['pg']]
            cur = dict(num=n, head=L, stem=[], items=[], pre=orphan, alt=None, dup=dup, lines=[L], closed=False)
            first = (m[2] or '').strip()
            if first: cur['stem'].append(dict(L, text=first))
            orphan = []
            if dup: dexp = n + 1
            else: expect = n + 1
            qs.append(cur); continue
        if cur is None: orphan.append(L); continue
        if cur['closed']: orphan.append(L); continue
        am = ALT.match(t)
        want = 'A' if cur['alt'] is None else (chr(ord(cur['alt']) + 1) if cur['alt'] < 'E' else None)
        if am and want and am[1].upper() == want and (L['x0'] - L['cl']) < 45:
            cur['alt'] = want; cur['items'].append((want, [dict(L, text=am[2])])); cur['lines'].append(L); continue
        if cur['alt'] == 'E':
            prev = cur['lines'][-1]
            newcol = (prev['pg'], prev['col']) != (L['pg'], L['col'])
            lh = max(8.0, prev['bottom'] - prev['top'])
            if newcol: stop = not (prev['bottom'] > prev['H'] - 100 and L['top'] < 120)
            else: stop = (L['top'] - prev['bottom']) > 0.9 * lh + 2
            if stop: cur['closed'] = True; orphan.append(L); continue
        cur['lines'].append(L)
        if cur['alt'] is None: cur['stem'].append(L)
        else: cur['items'][-1][1].append(L)
    share(qs)
    return qs

def share(qs):
    by = {}
    for q in qs:
        if not q['dup']: by.setdefault(q['num'], q)
    for q in qs:
        if not q['pre']: continue
        txt = ' '.join(l['text'] for l in q['pre'])
        m = re.search(r'QUEST[ÕO]ES\s+(\d{1,2})\s*(?:,|a|e|à|ao|até)\s*(\d{1,2})(?:\s*(?:,|e)\s*(\d{1,2}))?', txt, re.I)
        if not m: continue
        nums = [int(x) for x in m.groups() if x]
        if len(nums) == 2 and re.search(r'\d\s*(a|à|até)\s*\d', m[0], re.I): nums = list(range(nums[0], nums[1] + 1))
        for n in nums:
            o = by.get(n)
            if o is not None and o is not q and not o['pre']: o['pre'] = q['pre']; o['shared'] = True

def clean(ls):
    s = ' '.join(l['text'] for l in ls)
    s = re.sub(r'(\w)- (\w)', lambda m: m[1] + m[2] if m[2].islower() else m[0], s)
    return re.sub(r'\s+', ' ', s).strip()

def segments(q, with_pre=True):
    """Trechos (pg, c0, c1, top, bottom) cobrindo a questao (e o texto de apoio)."""
    ls = (q['pre'] if with_pre else []) + q['lines']
    segs = []
    for L in ls:
        k = (L['pg'], L['col'])
        if segs and segs[-1][0] == k: segs[-1][2] = max(segs[-1][2], L['bottom']); segs[-1][1] = min(segs[-1][1], L['top'])
        else: segs.append([k, L['top'], L['bottom'], L['c0'], L['c1']])
    return [(k[0], c0, c1, a - 3, b + 3) for k, a, b, c0, c1 in segs]

def crop(pdf, segs, outdir, nome, scale=2.2):
    os.makedirs(outdir, exist_ok=True)
    doc = pdfium.PdfDocument(pdf); out = []
    for k, (pg, c0, c1, t, b) in enumerate(segs):
        page = doc[pg]; Wp, Hp = page.get_size()
        x0 = max(0, c0 - 2); x1 = min(Wp, c1 + 2); t = max(0, t); b = min(Hp, b)
        if b - t < 8: continue
        img = page.render(scale=scale).to_pil()
        im = img.crop((int(x0 * scale), int(t * scale), int(x1 * scale), int(b * scale)))
        fn = '%s__%d.png' % (nome, k); im.save(os.path.join(outdir, fn), optimize=True)
        out.append({'arquivo': fn, 'w': im.width, 'h': im.height})
    return out

def has_graphics(pdf, segs):
    n = 0
    with pdfplumber.open(pdf) as d:
        for pg, c0, c1, t, b in segs:
            p = d.pages[pg]
            for im in p.images:
                if im['x1'] > c0 and im['x0'] < c1 and im['bottom'] > t and im['top'] < b and (im['x1'] - im['x0']) > 20 and (im['bottom'] - im['top']) > 14 and (im['x1'] - im['x0']) < 0.95 * p.width: n += 1
            for r in p.rects + p.curves:
                w = r['x1'] - r['x0']; h = r['bottom'] - r['top']
                if r['x1'] > c0 and r['x0'] < c1 and r['bottom'] > t and r['top'] < b and w > 12 and h > 12 and w < 0.95 * (c1 - c0 + 4): n += 1
    return n


def tag_disc(lines):
    cur = None; out = []; pagecur = {}
    for L in lines:
        s = re.sub(r'\s+', ' ', L['text'].strip().upper())
        if s in DISC or s in ('LÍNGUA ESTRANGEIRA - INGLÊS','LÍNGUA ESTRANGEIRA – INGLÊS','FILOSOFIA E SOCIOLOGIA','LITERATURA'):
            cur = s.title()
            cx = (L['x0'] + L['x1']) / 2
            if abs(cx - L['W'] / 2) < 0.1 * L['W'] and L['top'] < 0.2 * L['H']: pagecur[L['pg']] = (L['top'], cur)
            continue
        L['disc'] = cur; out.append(L)
    # titulos centralizados valem para a pagina inteira, em qualquer coluna
    for L in out:
        pc = pagecur.get(L['pg'])
        if pc and L['top'] >= pc[0]: L['disc'] = pc[1]
    return out

FIGW = re.compile(r'\b(figura|gráfico|imagem|charge|tirinha|tabela|mapa|ilustra|esquema|fotografia|infográfico|quadro|cartum|diagrama|circuito|fluxograma|cartaz|anúncio|propaganda|quadrinho|pintura|tela|obra de arte)\b', re.I)
MATHCH = re.compile(r'[∑∫√∆→⇌∈≥≤≠±×÷°²³½]|[𝑎-𝑧𝐴-𝑍]')
SUPW = re.compile(r'\b(texto|canção|poema|música|crônica|conto|trecho|fragmento|reportagem|notícia|tirinha|charge)\b', re.I)

def build(pdf, gb, url_p, url_g, edicao, exam, fase, ano, outdir, mode=None, dr=None, inst='UTFPR', first=0, only=None, skip=()):
    lines = tag_disc(all_lines(pdf, first))
    i0 = None
    for i, L in enumerate(lines):
        m = ALT.match(L['text'])
        if m and m[1].upper() == 'A' and any((ALT.match(x['text']) or [0, ''])[1].upper() == 'B' for x in lines[i+1:i+12]):
            i0 = i; break
    all_l = lines
    best = None
    for md in ([mode] if mode else ['q', 'dot', 'sp']):
        st = 0
        if i0 is not None:
            st = max(0, i0 - 30)
            for k in range(i0, max(-1, i0 - 120), -1):
                hm = HEADS[md].match(all_l[k]['text'])
                if hm and int(hm[1]) == 1: st = k; break
        qs = parse(all_l[st:], md)
        if best is None or len([q for q in qs if not q['dup']]) > len([q for q in best[1] if not q['dup']]): best = (md, qs)
    mode, qs = best
    rows = []; man = []; dupn = {}
    for q in qs:
        n = q['num']
        if q['dup']: dupn[n] = dupn.get(n, 0)
        lang = 'Espanhol' if q['dup'] else None
        a = gb.get(n)
        if isinstance(a, tuple): a = a[1] if q['dup'] else a[0]
        elif q['dup']: continue
        if a is None or a == 'L': continue
        if only and n not in only and not (q['dup'] and (n, 'esp') in only): continue
        if n in skip and not q['dup']: continue
        items = [(k, clean(ls)) for k, ls in q['items']]
        stem = clean(q['stem'])
        pre = clean(q['pre']) if q['pre'] else ''
        notas = []; qual = 'ok'
        if [k for k, _ in items] != list('ABCDE') or not all(t for _, t in items): continue
        segs = segments(q, with_pre=bool(q['pre']))
        fig = False
        ng = has_graphics(pdf, segments(q, with_pre=False))
        alltxt = stem + ' ' + ' '.join(t for _, t in items)
        if ng or any(l.get('sub') for l in q['lines'][1:]) or '(cid:' in alltxt or FIGW.search(alltxt) or MATHCH.search(alltxt) or any(len(t) < 6 for _, t in items): fig = True
        if re.search(r'apenas:|correta\(s\)|proposi|assertiv', stem, re.I) and not re.search(r'\bI\)', stem): fig = True
        suporte = bool(pre) or bool(SUPW.search(stem) and not re.search(r'\b(texto|trecho)\b.*\b(acima|a seguir|abaixo)\b', stem, re.I) and False)
        refer = bool(re.search(r'\b(texto|canção|poema|música|crônica|conto|trecho|fragmento|reportagem|notícia|tirinha|charge)\b', stem, re.I))
        enun = stem
        if pre: enun = pre + '\n\n' + stem; notas.append('Texto de apoio antes da questão: conferir o recorte anexado.'); qual = 'revisar'; fig = True
        elif refer: notas.append('Texto de apoio fora do enunciado: conferir na prova original.'); qual = 'revisar'; fig = True
        if a == 'X': notas.append('Questão anulada pela banca.'); qual = 'revisar'
        if fig:
            qual = 'revisar'
            if not notas: notas.append('Tem figura/fórmula: conferir o recorte anexado.')
        disc = (dr or {}).get(n) or q['head'].get('disc') or 'interdisciplinar'
        fs = fase
        if lang: fs = fase + ' (Espanhol)'; disc = 'Língua Espanhola'
        elif (dr or {}).get(n) and q['head'].get('disc') is None: pass
        row = dict(edicao_id=edicao, instituicao=inst, exam=exam, ano=ano, fase=fs, numero=n, disciplina=disc, titulo=stem[:70], enunciado=enun,
                   alternativas=[{'key': k, 'text': t} for k, t in items], gabarito=(None if a == 'X' else a), url_prova=url_p, url_gabarito=url_g,
                   pagina=q['head']['pg'] + 1, versao=None, tem_figura=fig, qualidade=qual, notas=' '.join(notas))
        if fig:
            nome = '%s__%d%s' % (edicao, n, 'e' if lang else '')
            im = crop(pdf, segs, outdir, nome)
            if im: man.append({'instituicao': inst, 'exam': exam, 'ano': ano, 'fase': fs, 'numero': n, 'imagens': im, 'pagina': row['pagina']})
            else: row['tem_figura'] = False
        rows.append(row)
    return rows, man, mode, qs
