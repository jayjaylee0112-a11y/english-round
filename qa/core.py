import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from lib import *
with sync_playwright() as p:
    b,pg=boot(p,int(sys.argv[1]),'','dev',(960,540)); pg.evaluate('__test.start()'); pg.evaluate(LAND)
    for i in range(2):
        print(pg.evaluate('''(()=>{const g=__game,p=g.player,M=g.mission; p.protectT=1e9; const f=M.factories.find(f=>f.team==='enemy'&&!f.core.dead); const c=f.core; 
          let best=null; for(let a=0;a<6.28&&!best;a+=0.4) for(const r of [9,14]){ const x=c.pos.x+Math.sin(a)*r,z=c.pos.z+Math.cos(a)*r; p.pos.set(x,0,z); p.y=p.pos.y=g.heightAt(x,z); g.chunks.update(x,z,true); if(g.los(p.eye(),c.center())){best=1;break;} }
          const hp=c.hp; let n=0; for(;n<100&&!c.dead&&g.state==='play';n++){ const e=p.eye(),t=c.center(); p.yaw=Math.atan2(-(t.x-e.x),-(t.z-e.z)); p.pitch=Math.atan2(t.y-e.y,Math.hypot(t.x-e.x,t.z-e.z)); p.reserve=200; __test.step(15,{fire:true,ads:true,reload:p.mag===0}); } return [f.name,!!best,hp,c.hp,c.dead,'sec',n/2,g.state];})()'''))
        shot(pg,'core%d'%i)
    pg.wait_for_timeout(3500); print(pg.evaluate('[__game.state,document.getElementById("endTitle").textContent]')); pg.screenshot(path='shots/end4.jpg',type='jpeg',quality=70)
    # restart: shields and sounds cleared, everything resets
    pg.evaluate('(()=>{const p=__game.player;})()'); print(pg.evaluate('(()=>{__game.start&&__game.start(); return [__game.state,__game.shields.length,__game.enemies.length,__game.mission.cpIndex,!!__game.intro.active,__game.scene.children.length]})()'))
    pg.evaluate('__test.step(30)'); print('ERR',ERR[:4]); b.close()
