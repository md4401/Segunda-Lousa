import sys,re,json,os
sys.path.insert(0,'/tmp/w/ufscar/scripts')
import pdfplumber,pypdfium2 as pdfium
from PIL import Image
from reader import page_lines

D='/tmp/w/ufscar/pdf/'
OUT='/tmp/w/ufscar/out/'
BASE='https://www.ufscar.br/acesso-a-informacao/cursinho/'
GAB=json.load(open('/tmp/w/ufscar/gabaritos.json'))
HDR=re.compile(r'(P[ÁA]G\.?\s*\d+|CURSO PR[ÉE][- ]VESTIBULAR|PROCESSO SELETIVO\s*\d{4}|PROVA DE (HABILIDADES|CONHECIMENTOS)|AVALIA[ÇC][ÃA]O DE HABILIDADES|^\d{1,2}/\d{1,2}/\d{4}|PROC\.?\s*SELETIVO|UNIVERSIDADE FEDERAL DE S|N[ÚU]CLEO DE EXTENS)',re.I)
MARK=re.compile(r'^0*(\d{1,2})\s*\.?$')
ALT=re.compile(r'^\(?([a-e])\)\s*(.*)$')
RANGE=re.compile(r'quest[õo]es?\s+(?:de\s+)?0*(\d{1,2})\s*(?:a|e|à|até|ao?)\s*0*(\d{1,2})',re.I)
RANGE1=re.compile(r'quest[ãa]o\s+0*(\d{1,2})\b',re.I)
FIGW=re.compile(r'figura|gr[áa]fico|tabela|tirinha|charge|imagem|mapa|esquema|ilustra|desenho|quadrinho|foto|cartaz|infogr[áa]fico|diagrama|anúncio|propaganda|tela\b|pintura|cena|abaixo',re.I)

def collect(pdf):
    """Retorna lista de itens (pg, kind, text, top, bottom, x0, x1, H, W) em ordem de leitura, sem cabeçalhos."""
    items=[]
    with pdfplumber.open(pdf) as doc:
        for pi,page in enumerate(doc.pages):
            H=page.height; W=page.width
            imgs=[(im['x0'],im['top'],im['x1'],im['bottom']) for im in page.images if (im['x1']-im['x0'])>40 and (im['bottom']-im['top'])>30]
            # desenhos vetoriais grandes (figuras) também contam
            for r in page.rects+page.curves:
                pass
            for l in page_lines(page):
                if l['top']>H-34 or l['top']<14 or re.search(r'([A-Za-z])\1{3,}',l['text']): continue
                if HDR.search(l['text']) and len(l['text'])<120: continue
                items.append(dict(pg=pi+1,H=H,W=W,imgs=imgs,**l))
    return items

def flow_same(a,b):
    return a['pg']==b['pg'] and a['kind']==b['kind'] and a['top']>=b['top']-1

def parse(pdf,nq_expected):
    items=collect(pdf)
    qs=[]; cur=None; target=None; unseen=set(range(1,nq_expected+1)); exp=1
    blocks=[]; blk=None
    def to_support(it,t):
        nonlocal blk
        if blk is None or it['pg']!=blk['pg'] or it['kind']!=blk['kind'] or it['top']-blk['last_bottom']>38:
            blk=dict(lines=[],rng=None,pg=it['pg'],kind=it['kind'],first_top=it['top'],last_bottom=it['bottom'],used=False,x0=it['x0'],x1=it['x1'])
            blocks.append(blk)
        blk['lines'].append(t); blk['last_bottom']=it['bottom']
        r=RANGE.search(t)
        if r: blk['rng']=(int(r.group(1)),int(r.group(2)))
    prev=None
    for it in items:
        t=it['text'].strip()
        if not t: continue
        m=MARK.match(t)
        if m and prev is not None and prev['pg']==it['pg'] and prev['kind']==it['kind'] and 0<=it['top']-prev['top']<=22 and re.search(r'\b(e|a|à|às|de|ao|a|questões|questão|até)$',prev['text'].strip(),re.I): m=None
        prev=it
        if m and any(o is not it and o['pg']==it['pg'] and o['kind']==it['kind'] and abs(o['top']-it['top'])<2 and not MARK.match(o['text'].strip()) for o in items): m=None
        if m and int(m.group(1)) in unseen and int(m.group(1))<=exp+3:
            exp=int(m.group(1))
            cur=dict(n=exp,pg=it['pg'],kind=it['kind'],items=[it],top=it['top'],stem=[],alts={},cura=None,state='stem',last=it,sup=None,switch=False,mkind=it['kind'])
            for b in reversed(blocks):
                if b['rng'] and b['rng'][0]<=exp<=b['rng'][1]:
                    if 'full' not in b:
                        idx=blocks.index(b)
                        if idx>0 and blocks[idx-1]['pg']==b['pg'] and 0<=b['first_top']-blocks[idx-1]['last_bottom']<=24 and not blocks[idx-1]['rng']: idx-=1
                        b['full']=[l for bb in blocks[idx:] for l in bb['lines']]
                    cur['sup']=b; break
            qs.append(cur); unseen.discard(exp); exp=min(unseen) if unseen else 999
            target=None; blk=None; continue
        a=ALT.match(t)
        if a:
            k=a.group(1); tg=None
            if cur is not None and cur['state']!='closed' and len(cur['alts'])<5 and 'abcde'[len(cur['alts'])]==k: tg=cur
            else:
                for q in reversed(qs[-4:]):
                    if len(q['alts'])<5 and q['alts'] and 'abcde'[len(q['alts'])]==k: tg=q; break
            if tg is not None:
                if tg['last'] is not None and tg['alts'] and not flow_same(it,tg['last']): tg['switch']=True
                tg['alts'][k]=[a.group(2)]; tg['cura']=k; tg['state']='alts'; tg['last']=it; tg['items'].append(it); target=tg; continue
        # linha comum
        if target is not None and target['state']=='alts':
            if flow_same(it,target['last']) and not (target['cura']=='e' and (it['top']-target['last']['bottom']>20 or (it['kind']=='full')!=(target['last']['kind']=='full'))):
                target['alts'][target['cura']].append(t); target['last']=it; target['items'].append(it); continue
            if len(target['alts'])<5:
                # troca de coluna/página no meio das alternativas: ignora texto solto, espera próximo rótulo
                if not flow_same(it,target['last']): continue
            target['state']='closed' if len(target['alts'])==5 else target['state']
            if len(target['alts'])==5: target=None
            else: continue
        if cur is not None and cur['state']=='stem' and (it['kind']!='full' or cur['mkind']=='full') and flow_same(it,cur['last']) or (cur is not None and cur['state']=='stem' and cur['last'] is not None and it['pg']==cur['last']['pg'] and it['kind']!='full' and it['kind']!=cur['last']['kind'] and not cur['stem']==[] and False):
            cur['stem'].append(t); cur['last']=it; cur['items'].append(it); continue
        if cur is not None and cur['state']=='stem' and it['kind']!='full' and cur['kind']==it['kind'] and it['pg']==cur['pg']:
            cur['stem'].append(t); cur['last']=it; cur['items'].append(it); continue
        if cur is not None and cur['state']=='stem' and it['kind']=='full' and cur['mkind']!='full': cur['state']='stem_done'
        to_support(it,t)
    qs.sort(key=lambda q:q['n'])
    return qs,items

def join(ls):
    s=' '.join(ls)
    s=re.sub(r'(\w)- (\w)',lambda m: m.group(1)+m.group(2) if m.group(2).islower() else m.group(0),s)  # hifenização de quebra de linha
    return re.sub(r'\s+',' ',s).strip()

MATH=re.compile(r'[=√²³×÷π^∑≤≥≠∆]|\d\s*/\s*\d|\d\s*x\s*10|\bx\s*[²2]\b|\blog\b|\bsen\b|\bcos\b')
FIGSTRONG=re.compile(r'figura|gr[áa]fico|tabela|tirinha|charge|imagem|mapa|esquema|ilustra|desenho|quadrinho|foto|cartaz|infogr[áa]fico|diagrama|an[úu]ncio|propaganda|tela\b|pintura|abaixo representa|ao lado',re.I)
EXAMS={2005:'12/12/2004',2006:None,2007:'03/12/2006',2008:'dezembro de 2007',2013:'13/01/2013'}

def region(q,pdf_pages):
    """segmentos de recorte (pg, x0,y0,x1,y1) cobrindo suporte (mesma página) + questão"""
    segs={}
    for it in q['items']:
        g=segs.setdefault(it['pg'],[1e9,1e9,0,0,set()])
        g[0]=min(g[0],it['x0']); g[1]=min(g[1],it['top']); g[2]=max(g[2],it['x1']); g[3]=max(g[3],it['bottom']); g[4].add(it['kind'])
    sup=q['sup']
    return segs

def build(y,nq,ncols=None):
    pdf=D+f'prova_{y}.pdf'
    qs,items=parse(pdf,nq)
    doc=pdfium.PdfDocument(pdf)
    plum=pdfplumber.open(pdf)
    exam=f'UFSCar Curso Pré-Vestibular · Processo Seletivo {y}'
    fase='Prova única · Habilidades básicas'
    out=[]; figs=[]; desc={'sem_alts':[],'alt_vazia':[]}
    os.makedirs(OUT+f'fig/{y}',exist_ok=True)
    for q in qs:
        n=q['n']
        alts=[{'key':k.upper(),'text':join(v)} for k,v in sorted(q['alts'].items())]
        if len(alts)!=5: desc['sem_alts'].append(n); continue
        if any(not a['text'] for a in alts): desc['alt_vazia'].append(n); continue
        stem=join(q['stem'])
        sup=join(q['sup'].get('full',q['sup']['lines'])) if q['sup'] else ''
        enun=(sup+'\n\n'+stem).strip() if sup else stem
        if not stem: desc['sem_alts'].append(n); continue
        g=GAB[str(y)].get(str(n))
        notas=[]; qual='ok'
        # figura
        regs=region(q,None)
        page_figs=False
        for pg,(x0,y0,x1,y1,kinds) in regs.items():
            p=plum.pages[pg-1]
            ys0=y0-(130 if q['sup'] is None or q['sup']['pg']!=pg else 0)
            if q['sup'] is not None and q['sup']['pg']==pg: ys0=min(y0,q['sup']['first_top'])
            for im in list(p.images):
                if im['bottom']>ys0-4 and im['top']<y1+4 and im['x1']>x0-5 and im['x0']<x1+5 and (im['x1']-im['x0'])>40 and (im['bottom']-im['top'])>30: page_figs=True
        txt_all=enun+' '+' '.join(a['text'] for a in alts)
        fig=bool(page_figs or FIGSTRONG.search(stem) or (q['sup'] and FIGSTRONG.search(sup[:300])))
        mathy=bool(MATH.search(txt_all))
        if g is None: notas.append('Questão anulada ou sem gabarito oficial legível (folha de respostas).'); qual='revisar'
        if q['switch']: notas.append('Alternativas atravessam coluna/página: conferir texto das alternativas.'); qual='revisar'
        if q['sup'] is None and re.search(r'\b(texto|trecho|poema|letra|música|charge|tirinha|gráfico|tabela|figura|mapa|imagem|fragmento|reportagem|notícia|artigo)\b',stem,re.I):
            notas.append('Pode depender de texto/imagem de apoio fora do enunciado extraído.'); qual='revisar'
        imgs=[]
        if fig or mathy:
            qual='revisar'
            if fig: notas.append('Tem figura/imagem na prova original.')
            if mathy: notas.append('Fórmulas/símbolos: conferir.')
            # recortes
            for k,(pg,(x0,y0,x1,y1,kinds)) in enumerate(sorted(regs.items())):
                page=doc[pg-1]; W,H=page.get_size()
                ys0=y0-4
                if q['sup'] is not None and q['sup']['pg']==pg: ys0=min(y0,q['sup']['first_top'])-4
                elif fig: ys0=y0-4
                full = ('full' in kinds) or (q['sup'] is not None and q['sup']['pg']==pg and q['sup']['kind']=='full')
                xa,xb=(18,W-18) if full else (max(8,x0-10),min(W-8,x1+10))
                ya,yb=max(0,ys0),min(H-30,y1+6)
                if yb-ya<25: continue
                sc=2.0
                im=page.render(scale=sc).to_pil().convert('RGB').crop((int(xa*sc),int(ya*sc),int(xb*sc),int(yb*sc)))
                nm=f'ufscar-{y}__{n}__{k}.png'
                im.convert('P',palette=Image.ADAPTIVE,colors=64).save(OUT+f'fig/{y}/'+nm,optimize=True)
                imgs.append({'arquivo':nm,'w':im.width,'h':im.height})
        if not qual=='ok': pass
        rec=dict(edicao_id=f'ufscar-{y}-cursinho',instituicao='UFSCar',exam=exam,ano=y,fase=fase,numero=n,disciplina='interdisciplinar',
                 titulo=stem[:70],enunciado=enun,alternativas=alts,gabarito=(g.upper() if g else None),
                 url_prova=BASE+f'prova_cursinho_{y}.pdf',url_gabarito=BASE+f'gabarito_cursinho_{y}.pdf',pagina=q['pg'],versao=None,
                 tem_figura=bool(fig),qualidade=qual,notas=' '.join(notas))
        out.append(rec)
        if imgs: figs.append(dict(instituicao='UFSCar',exam=exam,ano=y,fase=fase,numero=n,imagens=imgs,pagina=q['pg']))
    return out,figs,desc
