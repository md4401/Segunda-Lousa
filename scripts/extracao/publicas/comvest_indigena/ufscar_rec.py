import sys, json, os, re
sys.path.insert(0,'/tmp/wt-ufscar/scripts/extracao/publicas/ufscar'); sys.path.insert(0,'/tmp/w/ufscar/scripts')
import ufscar as U, pypdfium2 as pdfium
from PIL import Image
miss={2005:[33,40],2006:[9],2007:[9,44],2008:[3,38],2013:[39]}
nq={2005:45,2006:45,2007:50,2008:50,2013:40}
OUT='/tmp/wt-ufscar-comvest/data/figuras-questoes/ufscar-recuperadas/'; os.makedirs(OUT,exist_ok=True)
rows=[]; man=[]
BOX={(2005,33):[(14,(25,60,265,655))],(2005,40):[(16,(25,60,270,655)),(16,(285,55,470,330))],(2006,9):[(4,(40,40,490,700))],
 (2007,9):[(5,(35,45,520,205))],(2007,44):[(16,(40,40,270,680))],(2008,3):[(3,(20,225,270,700))],(2008,38):[(14,(20,20,540,665))],(2013,39):[(16,(30,40,515,700))]}
TXT3={'A':'Serás para mim o único no mundo.','B':'Vem brincar comigo, propôs o príncipe...','C':'Minha vida será monótona...','D':'mas eu não tenho tempo...','E':'os homens não têm mais amigos'}
for y,ns in miss.items():
    pdf=U.D+f'prova_{y}.pdf'
    qs,items=U.parse(pdf,nq[y]); doc=pdfium.PdfDocument(pdf)
    for q in qs:
        if q['n'] not in ns: continue
        n=q['n']; imgs=[]
        page=None
        for k,(pg,box) in enumerate(BOX[(y,n)]):
            page=doc[pg-1]; sc=2.0; f=sc/0.9
            im=page.render(scale=sc).to_pil().convert('RGB').crop(tuple(int(v*f) for v in box))
            nm=f'ufscar-{y}__{n}__{k}.png'; im.save(OUT+nm,optimize=True); imgs.append({'arquivo':nm,'w':im.width,'h':im.height})
        stem=U.join(q['stem']); sup=U.join(q['sup'].get('full',q['sup']['lines'])) if q['sup'] else ''
        enun=(sup+'\n\n'+stem).strip() if sup else stem
        alts=[]
        for k in 'abcde':
            t=TXT3[k.upper()] if (y,n)==(2008,3) else ''
            alts.append({'key':k.upper(),'text':t or '(alternativa apenas na imagem da questão)'})
        g=U.GAB[str(y)].get(str(n)); exam=f'UFSCar Curso Pré-Vestibular · Processo Seletivo {y}'; fase='Prova única · Habilidades básicas'
        rows.append(dict(edicao_id=f'ufscar-{y}-cursinho',instituicao='UFSCar',exam=exam,ano=y,fase=fase,numero=n,disciplina='interdisciplinar',titulo=stem[:70],enunciado=enun,alternativas=alts,gabarito=g.upper() if g else None,
            url_prova=U.BASE+f'prova_cursinho_{y}.pdf',url_gabarito=U.BASE+f'gabarito_cursinho_{y}.pdf',pagina=q['pg'],versao=None,tem_figura=True,qualidade='revisar',
            notas='Recuperada: alternativas (total ou parcialmente) só em imagem na prova original; usar o recorte PNG da questão inteira como fonte e conferir o texto extraído.'))
        man.append(dict(instituicao='UFSCar',exam=exam,ano=y,fase=fase,numero=n,imagens=imgs,pagina=q['pg']))
W='/tmp/wt-ufscar-comvest/data/'
open(W+'questoes-extraidas/publicas-ufscar-recuperadas.jsonl','w').write(''.join(json.dumps(r,ensure_ascii=False)+'\n' for r in rows))
open(OUT+'manifesto.jsonl','w').write(''.join(json.dumps(r,ensure_ascii=False)+'\n' for r in man))
print(len(rows),[(r['ano'],r['numero'],r['gabarito']) for r in rows])
