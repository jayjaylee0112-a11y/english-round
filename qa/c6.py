import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from lib import *
import subprocess
# python3 qa/c6.py PORT out.jpg t1,t2,...
P=int(sys.argv[1]); TS=[float(x) for x in sys.argv[3].split(',')]; Q=sys.argv[4] if len(sys.argv)>4 else 'low'
with sync_playwright() as p:
    serve('dev',P); b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); pg=b.new_page(viewport={'width':960,'height':540}); hook(pg)
    pg.add_init_script("localStorage.setItem('rokSettings', JSON.stringify({quality:'%s'}))"%Q); pg.goto(f'http://localhost:{P}/index.html?test&map=6&cine'); pg.wait_for_function('window.__test && __test.ready()',timeout=400000)
    pg.evaluate("__game.start()"); fs=[]; pg.evaluate("window.C6=__game.film; C6.aud={playing:()=>0,loading:()=>0,play:()=>0,stop(){},time:()=>0,preload(){}}")
    for i,t in enumerate(TS):
        pg.evaluate("""t=>{const F=C6,S=__game.step.bind(__game),I={};const from=F.t;let base=t;/* run up from the start of the shot */
          const Q=F.shotsList||[];for(const q of Q)if(t>=q[1]&&t<q[2])base=q[1]-.05;if(F.t<base||F.t>t){F.t=base;F.shot=null;F.sub=-2}let n=0;while(F.t<t&&n++<700&&F.on)S(1/30,I);F.sub=-2;S(1/300,I);F.drawT=0;__game.render();if(!F.shot){F.draw(F.t);F.cv.style.opacity=1}}""",t)
        f=f'shots/c6_{i}.jpg'; pg.screenshot(path=f,type='jpeg'); fs.append(f)
    print('ERR',ERR[:5],pg.evaluate("[C6.t,C6.on]")); b.close()
subprocess.run(['montage',*fs,'-resize','960x','-tile','3x','-geometry','+2+2',sys.argv[2]])
