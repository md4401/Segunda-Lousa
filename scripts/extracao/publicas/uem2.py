import re, sys, os, json, subprocess
sys.path.insert(0, '/tmp/w/scripts')
import uepg, uem, pdfplumber, pypdfium2 as pdfium

QH = re.compile(r'^[—–\-_\s]*Quest[ãa]o\s+(\d{1,2})(?:\s*/\s*\d{1,2})?\s*[—–\-_\s]*$')
ITEM = uem.ITEM; RNG = uem.RNG; FOOT = re.compile(r'(UEM/CVU|Caderno de Prova|^\d{1,2}$|^Vestibular (de|do) |^Prova [123]$|^UEM [–-] Comiss|^(G|GA|GAB|GABA|GABAR|GABARI|GABARIT|GABARITO|ABARITO|BARITO|ARITO|RITO|ITO)\s*[12]?(\s+(Arte|Biologia|Educação Física|Filosofia|Física|Geografia|História|Matemática|Química|Sociologia))?$)', re.I)

def gab_blocks(pdf):
    """{prova: [ {n: (soma|None, star)} , ...]} ; novo bloco quando a numeração reinicia."""
    t = subprocess.run(['pdftotext', '-layout', pdf, '-'], capture_output=True, text=True).stdout
    res = {}; prova = None; last = 99
    for ln in t.splitlines():
        m = re.search(r'PROVA\s+(\d)\b', ln)
        if m and re.search(r'GABARITO|CONHECIMENTOS|L[ÍI]NGUA', ln.upper() + ' ') and 'Questão' not in ln:
            prova = int(m[1]); last = 99; continue
        if re.search(r'ANEXO\s+II\b', ln): break
        m = re.match(r'^\s*(\d{2})(?:/\d{2})?(\*?)\s+(\d{2})(\*?)\s+((?:\d{2}-?)+)\s*$', ln)
        a = re.match(r'^\s*(\d{2})(?:/\d{2})?(\*?)\s+ANULAD', ln)
        if prova is None: continue
        if m:
            n = int(m[1]); soma = m[3]; alts = [int(x) for x in m[5].strip('-').split('-')]
            val = (soma, bool(m[2] or m[4])) if sum(alts) == int(soma) else (None, False)
        elif a: n = int(a[1]); val = (None, False)
        else: continue
        bl = res.setdefault(prova, [])
        if not bl or n <= last: bl.append({})
        bl[-1][n] = val; last = n
    return res

HEAD = re.compile(r'^(L[ÍI]NGUA PORTUGUESA|LITERATURAS?(\s+EM\s+L[ÍI]NGUA\s+PORTUGUESA)?|L[ÍI]NGUA ESTRANGEIRA|ESPANHOL|FRANC[ÊE]S|ING[LÊE]+S)(\s*[–-]\s*\w+)?$')

def cols_layout(pdf):
    out = []
    with pdfplumber.open(pdf) as d:
        for pi, p in enumerate(d.pages):
            g = uepg.gutter(p); W, H = p.width, p.height
            for c, (x0, wd) in enumerate(((0, g), (g, W-g))):
                t = subprocess.run(['pdftotext', '-layout', '-f', str(pi+1), '-l', str(pi+1), '-x', str(int(x0)), '-y', '0', '-W', str(int(wd)+1), '-H', str(int(H)), pdf, '-'], capture_output=True, text=True).stdout
                out.append((pi, c, x0, x0+wd, [l.rstrip() for l in t.replace('\x0c', '').split('\n')]))
    return out

def parse(pdf, groups=False):
    """Retorna lista de seções [{n: q}] (nova seção quando o número de questão se repete: línguas estrangeiras) e blocos de texto."""
    chunks = cols_layout(pdf) if groups else uepg.cols(pdf)
    secs = [{}]; gactive = False; last_pre = []; gblocks = []; cur = None; curitem = None; blocks = []; pending = []; seq = 0; first_q = False
    for pi, c, x0, x1, ls in chunks:
        lines = [l.strip() for l in ls if l.strip() and not FOOT.search(l.strip())]
        if not lines: continue
        has_h = any(QH.match(l) for l in lines)
        first_item = bool(ITEM.match(lines[0])) or lines[0][0].islower()
        text_col = not has_h and not (cur is not None and first_item)
        txt = None
        for s in lines:
            if groups and HEAD.match(s):
                gactive = True; gblocks = []; last_pre = []; cur = None; curitem = None; txt = None; continue
            if groups and re.fullmatch(r'\d{1,3}', s): continue
            m = QH.match(s)
            if m:
                n = int(m[1]); seq += 1
                if n in secs[-1]:
                    # número repetido: nova seção só se parecer reinício (n pequeno em relação ao último)
                    secs.append({})
                cur = {'n': n, 'stem': [], 'items': [], 'pg': pi+1, 'col': c, 'pre': [], 'seq': seq}; secs[-1][n] = cur; curitem = None; txt = None; first_q = True
                if groups:
                    if gblocks: last_pre = list(gblocks); gblocks = []
                    cur['pre'] = list(last_pre) if gactive else []
                    pending = []; continue
                for b in pending:
                    if b['rng'] is None and first_q and re.match(r'^(Leia|Observe|Analise|Considere|Com base)', b['lines'][0], re.I): b['rng'] = [n]
                pending = []
                continue
            if text_col:
                if txt is None or re.match(r'^(Leia|Observe|Analise|Texto\s+\d+|Considere)\b', s, re.I) and len(txt['lines']) > 3:
                    txt = {'lines': [], 'rng': None, 'seq': seq}; blocks.append(txt); pending.append(txt)
                txt['lines'].append(re.sub(r'^(\d{1,3})\s+', r'\1  ', s) if groups else s)
                if groups:
                    if gactive and txt not in gblocks: gblocks.append(txt)
                    continue
                mr = RNG.search(s)
                if mr and txt['rng'] is None: txt['rng'] = list(range(int(mr[1]), int(mr[2]) + 1)) if re.search(r'\ba\b|à', s[mr.start():mr.end()]) else [int(mr[1]), int(mr[2])]
                continue
            mi = ITEM.match(s)
            if cur is not None and mi:
                curitem = [mi[1], [mi[2]]]; cur['items'].append(curitem); continue
            if cur is None: continue
            (curitem[1] if curitem else cur['stem']).append(s)
    allq = [q for sec in secs for q in sec.values()]
    for b in ([] if groups else blocks):
        if b['rng'] is None: continue
        for n in b['rng']:
            cand = [q for q in allq if q['n'] == n and q['seq'] > b['seq']]
            if cand: min(cand, key=lambda q: q['seq'])['pre'].append(b)
    return secs

def rows_from(sec, gab, edicao, exam, fase, ano, disc, url_p, url_g, versao=None):
    rows = []
    for n, q in sorted(sec.items()):
        gv = gab.get(n)
        if not gv or gv[0] is None or not re.fullmatch(r'\d{2}', gv[0]): continue
        soma = gv[0]
        stem = re.sub(r'\s+', ' ', ' '.join(uepg.dehyph(q['stem']))).strip()
        items = [(k, re.sub(r'\s+', ' ', ' '.join(uepg.dehyph(t))).strip()) for k, t in q['items']]
        notas = []; qual = 'ok'; tem_fig = False
        enun = stem
        if q['pre']:
            body = '\n\n'.join('\n'.join(b['lines']) for b in q['pre']); enun = body + '\n\n' + stem
        if len(items) != 5: notas.append('Proposições lidas (%d) ≠ 5.' % len(items)); qual = 'revisar'
        keys = {k for k, _ in items}
        bits = [f'{b:02d}' for b in (1, 2, 4, 8, 16) if int(soma) & b]
        if int(soma) > 31 or not set(bits) <= keys: notas.append('Gabarito inconsistente com proposições lidas.'); qual = 'revisar'
        alltxt = stem + ' ' + ' '.join(t for _, t in items)
        if re.search(r'\b(figura|gráfico|imagem|charge|tirinha|tabela|mapa|ilustra|esquema|fotografia|infográfico|quadro|cartum|diagrama|abaixo|acima|circuito|fluxograma)\b', alltxt, re.I) or re.search(r'[∑∫√∆→⇌]|[𝑎-𝑧𝐴-𝑍]', alltxt) or any(len(t) < 2 for _, t in items): tem_fig = True
        if not q['pre'] and re.search(r'\b(texto|canção|poema|música|crônica|conto|trecho|excerto|fragmento|charge|tirinha|reportagem|notícia)\b', stem, re.I):
            notas.append('Texto de apoio fora do enunciado: conferir na prova original.'); qual = 'revisar'
        if tem_fig:
            qual = 'revisar'
            if not notas: notas.append('Tem figura/fórmula: conferir o recorte anexado.')
        if gv[1]: notas.append('Gabarito retificado/alterado pela banca.')
        rows.append(dict(_pre=bool(q['pre']), edicao_id=edicao, instituicao='UEM', exam=exam, ano=ano, fase=fase, numero=n, disciplina=disc, titulo=stem[:70], enunciado=enun,
                         alternativas=[{'key': k, 'text': t} for k, t in items], gabarito=soma, url_prova=url_p, url_gabarito=url_g, pagina=q['pg'], versao=versao,
                         tem_figura=tem_fig, qualidade=qual, notas=' '.join(notas)))
    return rows

def crops(pdf, n, outdir, nome, ordinal=0, scale=2.2):
    doc = pdfium.PdfDocument(pdf); segs = []; open_ = False; seen = -1
    with pdfplumber.open(pdf) as d:
        for pi, p in enumerate(d.pages):
            g = uepg.gutter(p); H = p.height; W = p.width
            ws = p.extract_words(); hs = []
            for i, w in enumerate(ws[:-1]):
                if w['text'].lower() in ('questão', 'questao') and re.fullmatch(r'\d{2}(/\d{2})?', ws[i+1]['text']) and abs(ws[i+1]['top'] - w['top']) < 2:
                    hs.append((int(ws[i+1]['text'][:2]), 0 if w['x0'] < g else 1, w['top']))
            hs.sort(key=lambda t: (t[1], t[2]))
            for col in (0, 1):
                x0, x1 = (0, g) if col == 0 else (g, W)
                if x1 - x0 < 20: continue
                hc = [h for h in hs if h[1] == col]; top_lim, bot_lim = 30.0, H - 30.0
                if open_:
                    first = hc[0][2] if hc else bot_lim
                    segs.append((pi, x0, x1, top_lim, uepg.trim(p, x0, x1, top_lim, first - 2))); open_ = not hc
                for k, h in enumerate(hc):
                    if h[0] == n:
                        seen += 1
                        if seen != ordinal: continue
                        end = hc[k+1][2] - 2 if k+1 < len(hc) else bot_lim
                        segs.append((pi, x0, x1, h[2] - 4, uepg.trim(p, x0, x1, h[2] - 4, end)))
                        if k+1 < len(hc): return uepg.render(doc, segs, outdir, nome, scale)
                        open_ = True
    return uepg.render(doc, segs, outdir, nome, scale)
