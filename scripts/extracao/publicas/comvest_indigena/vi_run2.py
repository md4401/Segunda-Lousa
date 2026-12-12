import sys, json, os
sys.path.insert(0,'/tmp/w/scripts')
from vi_build2 import *
OUT='/tmp/wt-ufscar-comvest/data/questoes-extraidas/publicas-comvest-indigena-2019-2021.jsonl'
FD='/tmp/wt-ufscar-comvest/data/figuras-questoes/comvest-indigena-pre2022'
os.makedirs(FD,exist_ok=True)
for f in os.listdir(FD): os.remove(os.path.join(FD,f))
out=open(OUT,'w'); man=open(FD+'/manifesto.jsonl','w')
summary={}
for y in ED:
    cfg=ED[y]; rows=build(y)
    P=pdfplumber.open(f"{D}/{cfg['pdf']}")
    valid=lambda n: len(rows[n]['alts'])==4 and all(len(clean(a))>1 for a in rows[n]['alts'].values()) and not rows[n]['dep'] and '(cid:' not in rows[n]['stem']+' '.join(rows[n]['alts'].values())+rows[n]['shared'] and rows[n]['gab'] in list('ABCD')
    sel=[]
    for blk,a,z in cfg['blocks']:
        ns=list(range(a,z+1)); want=ns[0::2]; used=set()
        for n in want:
            c=n
            if not valid(c):
                c=next((m for m in (n+1,n-1,n+3,n-3) if m in ns and m not in want and valid(m) and m not in used),None)
            if c is not None and valid(c): sel.append(c); used.add(c)
    sel=sorted(set(sel)); summary[y]=sel
    for n in sel:
        r=rows[n]
        enun=(r['shared']+' ' if r['shared'] else '')+r['stem']
        enun=enun.strip()
        alts=[{'key':k.upper(),'text':clean(r['alts'][k])} for k in 'abcd']
        need_img=r['fig'] or r['form'] or r['figkw'] or r['blk'] in ('matematica','fisica','quimica')
        notas=['Vestibular Indígena Unicamp/UFSCar %d, prova única de 50 questões (A-D); edição reproduzida só em parte: questões alternadas dentro de cada área (linguagens, biologia, química, física, matemática, humanas), %d de 50. Fonte: Comvest/Vestibular Unicamp %d.'%(y,len(sel),y)]
        imgs=[]
        if need_img:
            notas.append('Tem figura/fórmula: ver recorte PNG e conferir o texto extraído.')
            for k,(pi,reg) in enumerate(r['regions']):
                page=P.pages[pi]
                im=page.crop(reg).to_image(resolution=130)
                fn=f'comvest-indigena-{y}__{n}__{k}.png'
                im.save(os.path.join(FD,fn))
                from PIL import Image
                w,h=Image.open(os.path.join(FD,fn)).size
                imgs.append({'arquivo':fn,'w':w,'h':h})
        q='revisar' if need_img else 'ok'
        exam=f'Comvest {y} · Vestibular Indígena'
        out.write(json.dumps(dict(edicao_id=f'comvest-indigena-{y}',instituicao='comvest',exam=exam,ano=y,fase='Vestibular Indígena',numero=n,disciplina=r['disc'],titulo=(r['stem'] or enun)[:70],enunciado=enun,alternativas=alts,gabarito=r['gab'],url_prova=cfg['up'],url_gabarito=cfg['ug'],pagina=r['page'],versao=None,tem_figura=bool(imgs),qualidade=q,notas=' '.join(notas)),ensure_ascii=False)+'\n')
        if imgs: man.write(json.dumps(dict(instituicao='comvest',exam=exam,ano=y,fase='Vestibular Indígena',numero=n,imagens=imgs,pagina=r['page']),ensure_ascii=False)+'\n')
out.close(); man.close()
for y,s in summary.items(): print(y,len(s),s)
