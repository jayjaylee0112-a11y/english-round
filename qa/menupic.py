# The picture of the loading screen and of the map card: the first shot of the menu scene, finely drawn. Look at it afterwards!
#   python qa/run.py qa/menupic.py PORT MAP [OUT.jpg]      (without OUT it replaces assets/menuMAP.jpg; then npm run build)
import io
from lib import *
from PIL import Image
port,mp=int(sys.argv[1]),int(sys.argv[2]); out=sys.argv[3] if len(sys.argv)>3 else f'assets/menu{mp}.jpg'; serve('dev',port)
with sync_playwright() as p:
    b=p.chromium.launch(args=[]); pg=b.new_page(viewport={'width':1280,'height':720}); hook(pg); pg.add_init_script("localStorage.setItem('rokSettings', JSON.stringify({quality:'high'}))")
    pg.goto(f'http://localhost:{port}/index.html?test&menu&map={mp}'); pg.wait_for_function('window.__test && __test.ready()',timeout=90000); pg.wait_for_timeout(1500)
    # only g.step(): a menu3.update(0) of your own lowers the guns a second time on the same pose and the men look broken
    u=pg.evaluate('''()=>{ const g=__game,m=g.menu3; g.renderer.setPixelRatio(2); for(let i=0;i<30;i++){ g.step(1/60,{}); m.t=0.02; } g.render(); g.render(); return g.renderer.domElement.toDataURL('image/png'); }''')
    im=Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGB').resize((1280,720),Image.LANCZOS); q=84
    while True:
        im.save(out,quality=q,optimize=True,progressive=True)
        if os.path.getsize(out)<190000 or q<60: break
        q-=4
    print(out,os.path.getsize(out),'ERR',ERR); b.close()
