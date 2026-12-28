# time per part while the first wave really attacks. argv: port root [nomiller]
import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from lib import *
nm=len(sys.argv)>3
with sync_playwright() as p:
    b,pg=boot(p,int(sys.argv[1]),'',sys.argv[2],(640,360)); pg.evaluate('__test.start()'); pg.evaluate(LAND)
    if nm: pg.evaluate("(()=>{const g=__game,m=g.mission.miller;if(m){g.scene.remove(m.root);g.allies.splice(g.allies.indexOf(m),1);g.mission.miller=null;}})()")
    print(sys.argv[2:],pg.evaluate("[__game.settings.quality,__game.ratio]"))
    for k in range(8):
        print(pg.evaluate('''()=>{const g=__game,p=g.player,gl=g.renderer.getContext(),px=new Uint8Array(4); let ts=0,tr=0,n=0,mx=0; g.renderer.info.autoReset=false; let c=0,tri=0;
          for(let i=0;i<300;i++){ p.hp=100;p.alive=true; let a=performance.now(); __test.step(1); let d=performance.now()-a; ts+=d; mx=Math.max(mx,d); if(i%30===0){ g.renderer.info.reset(); a=performance.now(); g.render(); gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px); tr+=performance.now()-a; n++; c=Math.max(c,g.renderer.info.render.calls); tri=Math.max(tri,g.renderer.info.render.triangles);} }
          let obj=0; g.scene.traverse(()=>obj++); return JSON.stringify({t:Math.round(g.elapsed),step:+(ts/300).toFixed(2),max:+mx.toFixed(1),render:+(tr/n).toFixed(1),calls:c,tri,obj,fx:Object.entries(g.fx).filter(([k,v])=>Array.isArray(v)).map(([k,v])=>k+v.length).join(' '),nk:g.enemies.filter(e=>!e.dead).length,awake:g.enemies.filter(e=>!e.dead&&!e.sleep&&!e.lite).length,prog:g.renderer.info.programs.length,tex:g.renderer.info.memory.textures,geo:g.renderer.info.memory.geometries,drops:(g.mission.drops||[]).length})}'''))
    print('ERR',ERR[:2]); b.close()
