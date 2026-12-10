import re, os, json, pdfplumber, pypdfium2 as pdfium
from PIL import Image

def regioes(pdf, n, extra_anchor=None):
    """Lista de (pagina_idx, y0, y1) cobrindo a questão n: do 'NN)' (ou da âncora 'Texto k') até 'RESPOSTA'."""
    segs = []; started = False
    with pdfplumber.open(pdf) as doc:
        for pi, page in enumerate(doc.pages):
            ws = page.extract_words(keep_blank_chars=False)
            H = page.height
            # faixa de cabeçalho/rodapé (linha COPERVE ... PROVA)
            band = [w for w in ws if w['text'].upper().startswith('COPERVE')]
            top_lim, bot_lim = 30.0, H - 30.0
            for b in band:
                if b['top'] < H * 0.5: top_lim = max(top_lim, b['bottom'] + 4)
                else: bot_lim = min(bot_lim, b['top'] - 3)
            start_y = None
            if not started:
                cand = [w for w in ws if w['text'] == '%02d)' % n and w['x0'] < page.width * 0.2]
                if not cand:
                    cand = [w for i, w in enumerate(ws[:-1]) if w['text'].upper() in ('QUESTÃO', 'QUESTAO') and ws[i+1]['text'] == '%02d' % n and w['x0'] < page.width * 0.2]
                if cand:
                    start_y = cand[0]['top'] - 4
                    if extra_anchor:
                        a = [w for w in ws if w['text'] in ('Texto', 'Text') and w['top'] < start_y]
                        for w in a:
                            nxt = [x for x in ws if abs(x['top'] - w['top']) < 3 and x['text'] in [str(k) for k in extra_anchor]]
                            if nxt: start_y = min(start_y, w['top'] - 6)
                    started = True
                else:
                    continue
            y0 = start_y if start_y is not None else top_lim
            end = [w for w in ws if w['text'] == 'RESPOSTA' and w['top'] > y0]
            if end:
                segs.append((pi, max(y0, top_lim if start_y is None else y0), end[0]['bottom'] + 3)); return segs
            segs.append((pi, y0, bot_lim))
    return segs

def recorta(pdf, n, outdir, nome, extra_anchor=None, scale=2.2):
    segs = regioes(pdf, n, extra_anchor)
    if not segs: return []
    doc = pdfium.PdfDocument(pdf); out = []
    for k, (pi, y0, y1) in enumerate(segs):
        page = doc[pi]; W, H = page.get_size()
        if y1 - y0 < 25: continue
        img = page.render(scale=scale).to_pil().convert('RGB')
        s = scale
        crop = img.crop((int(20*s), int(max(0, y0)*s), int((W-20)*s), int(min(H, y1)*s)))
        arq = f'{nome}__{k}.png'
        crop.convert('P', palette=Image.ADAPTIVE, colors=64).save(os.path.join(outdir, arq), optimize=True)
        out.append({'arquivo': arq, 'w': crop.width, 'h': crop.height})
    return out
