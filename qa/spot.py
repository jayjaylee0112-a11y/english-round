import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from lib import *
# python3 qa/spot.py PORT out.jpg "x,y,z,tx,ty,tz,fov" ...
import subprocess
with sync_playwright() as p:
    b,pg=boot(p,int(sys.argv[1]),'&map=6',root='dev',size=(960,540)); pg.evaluate("__game.start()"); pg.evaluate("__test.step(3)"); fs=[]
    for i,s in enumerate(sys.argv[3:]):
        v=[float(x) for x in s.split(',')]
        pg.evaluate("""([x,y,z,a,b,c,f])=>{const g=__game,m=g.camera;document.getElementById('hud').style.display='none';g.film={on:true,covers:false,update(){}};m.fov=f;m.position.set(x,y,z);m.lookAt(a,b,c);m.updateProjectionMatrix();m.updateMatrixWorld();if(g.icn)for(let i=0;i<40;i++)g.icn.update(.1,m.position,g.scene.fog.far);if(g.deco)g.deco.update(m.position,g.scene.fog.far);g.sky&&g.sky.position.copy(m.position);const r=g.renderer;g.outline?g.outline.render(g.scene,m):r.render(g.scene,m)}""",v)
        f=f'shots/sp{i}.jpg'; pg.screenshot(path=f,type='jpeg'); fs.append(f)
    print('ERR',ERR[:3], pg.evaluate("[__game.scene.fog.near,__game.scene.fog.far]")); b.close()
subprocess.run(['montage',*fs,'-resize','800x','-tile','2x','-geometry','+2+2',sys.argv[2]])
