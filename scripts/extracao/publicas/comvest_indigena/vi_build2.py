import sys, os, re, json
sys.path.insert(0,'/tmp/w/scripts')
from vi import *
import pdfplumber
D='/tmp/w/comvest2'
B='https://www.comvest.unicamp.br/wp-content/uploads'
ED={
 2019:dict(pdf='vi2019.pdf',gab='g2019.pdf',up=f'{B}/2018/12/vi2019.pdf',ug=f'{B}/2018/12/gabarito_2019_VI.pdf',
   blocks=[('ling',1,14),('biologia',15,18),('quimica',19,22),('fisica',23,26),('matematica',27,38),('humanas',39,50)]),
 2020:dict(pdf='vi2020.pdf',gab='g2020.pdf',up=f'{B}/2019/12/prova_ind%C3%ADgena_2020.pdf',ug=f'{B}/2019/12/gabarito_Ind%C3%ADgena_2020.pdf',
   blocks=[('ling',1,14),('biologia',15,18),('quimica',19,22),('fisica',23,26),('matematica',27,38),('humanas',39,50)]),
 2021:dict(pdf='vi2021.pdf',gab='g2021.pdf',up=f'{B}/2021/06/vi2021.pdf',ug=f'{B}/2021/06/gabarito_Indigena_2021.pdf',
   blocks=[('ling',1,15),('biologia',16,18),('quimica',19,21),('fisica',22,26),('matematica',27,38),('humanas',39,50)]),
}
def sub_ling(t):
    if re.search(r'obra|pintura|exposi|artista|escultura|fotograf|museu|música|clipe|manto|cartaz|\barte\b',t,re.I) and not re.search(r'poema|poeta',t,re.I): return 'arte'
    if re.search(r'poema|poeta|romance|conto|escritor|escritora|literatur|verso|livro|narrativ|crônica',t,re.I): return 'literatura'
    return 'lingua-portuguesa'
def sub_hum(t):
    if re.search(r'mapa|clima|bioma|relevo|vegeta|fuso|escala|cartogr|hidr|migra|urbaniza|demogr|população|territ|garimpo|rio |bacia|solo|geogr|precipita|desmat|fronteira|região|regiões|IBGE|censo',t,re.I) and not re.search(r'século|colônia|imperi|ditadura|escravi|revolução',t,re.I): return 'geografia'
    if re.search(r'sociólog|sociedade|ação afirmativa|cotas|discrimina|trabalhador|desigualdade|cidadania|Constituição|direitos|racismo|classe|capital|cotas|Estado\b|política',t,re.I) and not re.search(r'século|colônia|imperi|ditadura|escravi|Revolução|Guerra',t,re.I): return 'sociologia'
    return 'historia'
OV0={(2022,10):'literatura',(2022,11):'arte',(2024,13):'arte',(2026,13):'literatura',(2022,39):'sociologia',(2023,45):'historia',(2023,49):'historia',(2025,41):'historia',(2026,41):'historia',(2026,45):'sociologia',(2026,47):'sociologia'}
OV={}
def disc(blk,t,key=None):
    if key in OV: return OV[key]
    if blk=='ling': return 'lingua-portuguesa'
    if blk=='humanas': return sub_hum(t)
    return blk
FIGRE=re.compile(r'imagem|figura|gr[áa]fico|tabela|mapa|charge|tirinha|ilustra|infogr|clima ?grama|foto|obra|desenho|diagrama|esquema|circuito|quadro|cartaz|meme|post |capa',re.I)
MATHCH=re.compile(r'[\U0001D400-\U0001D7FF√∑∫π²³÷≤≥≠∞°⋅×]')
def build(year, only_all=True):
    cfg=ED[year]; pdf=f"{D}/{cfg['pdf']}"
    g=gab(f"{D}/{cfg['gab']}")
    qs=parse(pdf)
    shared={}
    own={}
    for n in sorted(qs):
        o,nums,shl=split_shared(qs[n]['lines'])
        own[n]=o
        for k in nums: shared[k]=clean(' '.join(x[0] for x in shl))
    P=pdfplumber.open(pdf)
    # header tops per (page,col)
    heads={}
    for n,qd in qs.items():
        for sp in qd['spans']: heads.setdefault((sp[0],sp[1]),[]).append(sp[2])
    rows={}
    for n in sorted(qs):
        blk=next(b for b,a,z in cfg['blocks'] if a<=n<=z)
        st,al=alts_of(own[n])
        stem=clean(' '.join(x[0] for x in st))
        sh=shared.get(n,'')
        # figure/formula detection
        regions=[]; fig=False; form=False
        for sp in qs[n]['spans']:
            pi,col,top,bot=sp; page=P.pages[pi]
            x0,x1=(0,298) if col==0 else (298,page.width)
            nxt=[h for h in heads[(pi,col)] if h>top+1]
            end=min(nxt)-2 if nxt else 812
            end=max(end,bot)
            # extend through last text line only if no later header
            reg=(x0,max(top-3,0),x1,min(end,page.height))
            regions.append((pi,reg))
            c=page.crop(reg)
            if c.images: fig=True
            vec=[o for o in c.rects+c.curves+c.lines if o['top']>top+14 and o['height']>3]
            if len(vec)>=3: fig=True
            if any(not ch.get('upright',True) for ch in c.chars): fig=True
            if any(MATHCH.search(ch['text']) for ch in c.chars): form=True
        txt=(sh+' '+stem)
        if FIGRE.search(stem) : figkw=True
        else: figkw=False
        rows[n]=dict(n=n,blk=blk,disc=disc(blk,txt,(year,n)),stem=stem,shared=sh,alts=al,gab=g.get(n),fig=fig,form=form,figkw=figkw,regions=regions,
                     page=qs[n]['spans'][0][0]+1,dep=bool(re.search(r'quest[ãa]o anterior|texto 1 da',stem,re.I)))
    return rows
if __name__=='__main__':
    for y in ED:
        r=build(y)
        print(y,[ (n,'F' if v['fig'] else '', 'M' if v['form'] else '') for n,v in r.items() if v['fig'] or v['form']])
