import sys, base64, json, os; os.makedirs("shots", exist_ok=True)
sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from playwright.sync_api import sync_playwright
from srv import serve
ERR=[]
def boot(p, port, q='', root='.', size=(640,360)):
    serve(root, port)
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':size[0],'height':size[1]}); hook(pg)
    pg.add_init_script("localStorage.setItem('rokSettings', JSON.stringify({quality:'low'}))")
    pg.goto(f'http://localhost:{port}/index.html?test{q}'); pg.wait_for_function('window.__test && __test.ready()', timeout=400000)
    return b,pg
def hook(pg,tag=''):
    pg.on('pageerror', lambda e: (ERR.append(str(e)), print('PAGEERR',tag, e)))
    pg.on('console', lambda m: print('CON',tag, m.text[:300]) if m.type=='error' and 'GL Driver' not in m.text and 'WebGL' not in m.text else None)
def shot(pg,name):
    d=pg.evaluate('__test.shot()'); open(f'shots/{name}.jpg','wb').write(base64.b64decode(d.split(',')[1]))
LAND='''(()=>{const g=__game; g.intro&&g.intro.skip(); const w=document.getElementById("wpnPick"); if(w) w.style.display="none"; const p=g.player; p.pos.set(-195,0,-318); p.y=p.pos.y=g.heightAt(-195,-318); p.inv[1]={type:'m4',mag:30,reserve:120}; p.cur=1; p.loadCur(); p.yaw=0; g.chunks.update(-195,-318,true);})()'''
