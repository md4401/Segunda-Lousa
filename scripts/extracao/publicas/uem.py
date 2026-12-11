import re, sys, os
sys.path.insert(0, '/tmp/w/scripts')
import uepg, pdfplumber, pypdfium2 as pdfium
from PIL import Image
QH = re.compile(r'^[—–\-_\s]*Quest[ãa]o\s+(\d{1,2})\s*[—–\-_\s]*$')
ITEM = re.compile(r'^\s*(01|02|04|08|16)\)\s*(.*)$')
LEIA = re.compile(r'^(Leia|Observe|Analise|Considere|Com base|Texto\s+\d+|Os textos|O texto|A charge|A tirinha|A figura)\b', re.I)
RNG = re.compile(r'quest(?:ões|ao|ão) (?:de )?(\d{1,2})\s*(?:a|e|à)\s*(\d{1,2})', re.I)

FOOT = re.compile(r'(UEM/CVU|Caderno de Prova|^\d{1,2}$|^Vestibular (de|do) )', re.I)

def parse(pdf):
    chunks = uepg.cols(pdf)
    qs = {}; cur = None; curitem = None; blocks = []; pending = []
    for pi, c, x0, x1, ls in chunks:
        lines = [l.strip() for l in ls if l.strip() and not FOOT.search(l.strip())]
        if not lines: continue
        has_h = any(QH.match(l) for l in lines)
        first_item = bool(ITEM.match(lines[0])) or lines[0][0].islower()
        text_col = not has_h and not (cur is not None and first_item)
        txt = None
        for s in lines:
            m = QH.match(s)
            if m:
                n = int(m[1])
                if n in qs: cur = None; continue
                cur = {'n': n, 'stem': [], 'items': [], 'pg': pi+1, 'col': c, 'pre': []}; qs[n] = cur; curitem = None; txt = None
                if pending:
                    for b in pending:
                        if b['rng'] is None and re.match(r'^(Leia|Observe|Analise|Considere|Com base)', b['lines'][0], re.I): b['rng'] = [n]
                    pending = []
                continue
            if text_col:
                if txt is None or re.match(r'^(Leia|Observe|Analise|Texto\s+\d+|Considere)\b', s, re.I) and len(txt['lines']) > 3:
                    txt = {'lines': [], 'rng': None}; blocks.append(txt); pending.append(txt)
                txt['lines'].append(s)
                mr = RNG.search(s)
                if mr and txt['rng'] is None: txt['rng'] = list(range(int(mr[1]), int(mr[2]) + 1)) if re.search(r'\ba\b|à', s[mr.start():mr.end()]) else [int(mr[1]), int(mr[2])]
                continue
            mi = ITEM.match(s)
            if cur is not None and mi:
                curitem = [mi[1], [mi[2]]]; cur['items'].append(curitem); continue
            if cur is None: continue
            (curitem[1] if curitem else cur['stem']).append(s)
    for b in blocks:
        if b['rng']:
            for n in b['rng']:
                if n in qs: qs[n]['pre'].append(b)
    return qs, blocks

def build(pdf, gab, url_p, url_g, edicao, exam, fase, ano, lim=50):
    qs, pres = parse(pdf)
    rows = []
    for n, q in sorted(qs.items()):
        gl = gab.get(n)
        if not gl or len(gl) != 1 or gl[0][0] is None or not re.fullmatch(r'\d{2}', gl[0][0]): continue
        soma = gl[0][0]
        stem = re.sub(r'\s+', ' ', ' '.join(uepg.dehyph(q['stem']))).strip()
        items = [(k, re.sub(r'\s+', ' ', ' '.join(uepg.dehyph(t))).strip()) for k, t in q['items']]
        notas = []; qual = 'ok'; tem_fig = False
        enun = stem
        if q['pre']:
            body = '\n\n'.join('\n'.join(b['lines']) for b in q['pre'])
            enun = body + '\n\n' + stem
        if len(items) != 5: notas.append('Proposições lidas (%d) ≠ 5.' % len(items)); qual = 'revisar'
        keys = {k for k, _ in items}
        bits = [f'{b:02d}' for b in (1, 2, 4, 8, 16) if int(soma) & b]
        if int(soma) > 31 or not set(bits) <= keys: notas.append('Gabarito inconsistente com proposições lidas.'); qual = 'revisar'
        alltxt = stem + ' ' + ' '.join(t for _, t in items)
        if re.search(r'\b(figura|gráfico|imagem|charge|tirinha|tabela|mapa|ilustra|esquema|fotografia|infográfico|quadro|cartum|diagrama|abaixo|acima|circuito|fluxograma)\b', alltxt, re.I) or re.search(r'[∑∫√∆→⇌]|[𝑎-𝑧𝐴-𝑍]', alltxt) or any(len(t) < 2 for _, t in items): tem_fig = True
        if q['pre']: tem_fig = tem_fig  # texto-base já incluído
        if not q['pre'] and re.search(r'\b(texto|canção|poema|música|crônica|conto|trecho|excerto|fragmento|charge|tirinha|reportagem|notícia)\b', stem, re.I):
            notas.append('Texto de apoio fora do enunciado: conferir na prova original.'); qual = 'revisar'
        if tem_fig:
            qual = 'revisar'
            if not notas: notas.append('Tem figura/fórmula: conferir o recorte anexado.')
        rows.append(dict(edicao_id=edicao, instituicao='UEM', exam=exam, ano=ano, fase=fase, numero=n, disciplina='interdisciplinar', titulo=stem[:70], enunciado=enun,
                         alternativas=[{'key': k, 'text': t} for k, t in items], gabarito=soma, url_prova=url_p, url_gabarito=url_g, pagina=q['pg'], versao=None,
                         tem_figura=tem_fig, qualidade=qual, notas=' '.join(notas)))
    return rows, qs

def crops(pdf, n, outdir, nome, scale=2.2):
    doc = pdfium.PdfDocument(pdf); segs = []; open_ = False
    with pdfplumber.open(pdf) as d:
        for pi, p in enumerate(d.pages):
            g = uepg.gutter(p); H = p.height; W = p.width
            ws = p.extract_words()
            hs = []
            for i, w in enumerate(ws[:-1]):
                if w['text'].lower() in ('questão', 'questao') and re.fullmatch(r'\d{2}', ws[i+1]['text']) and abs(ws[i+1]['top'] - w['top']) < 2:
                    hs.append((int(ws[i+1]['text']), 0 if w['x0'] < g else 1, w['top']))
            hs.sort(key=lambda t: (t[1], t[2]))
            for col in (0, 1):
                x0, x1 = (0, g) if col == 0 else (g, W)
                hc = [h for h in hs if h[1] == col]; top_lim, bot_lim = 30.0, H - 30.0
                if open_:
                    first = hc[0][2] if hc else bot_lim
                    segs.append((pi, x0, x1, top_lim, uepg.trim(p, x0, x1, top_lim, first - 2))); open_ = not hc
                for k, h in enumerate(hc):
                    if h[0] == n:
                        end = hc[k+1][2] - 2 if k+1 < len(hc) else bot_lim
                        segs.append((pi, x0, x1, h[2] - 4, uepg.trim(p, x0, x1, h[2] - 4, end)))
                        if k+1 < len(hc): return uepg.render(doc, segs, outdir, nome, scale)
                        open_ = True
    return uepg.render(doc, segs, outdir, nome, scale)
