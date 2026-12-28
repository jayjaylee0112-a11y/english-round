import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from lib import *
from PIL import Image; import io
with sync_playwright() as p:
    b,pg=boot(p,int(sys.argv[1]),'','dev',(960,540)); ims=[]
    def snap(): pg.evaluate('__game.render()'); ims.append(Image.open(io.BytesIO(pg.screenshot(type='jpeg',quality=85))).resize((640,360)))
    pg.evaluate('__test.start()'); pg.evaluate(LAND); pg.evaluate("for(let i=0;i<200;i++){__game.player.hp=100;__test.step(1)}")
    print('roofs',pg.evaluate("(()=>{const M=__game.mission;return [M.roofs.length,M.roofs.slice(0,60).map(r=>[r.x|0,r.z|0,+(r.y-__game.heightAt(r.x,r.z)).toFixed(1)]).slice(0,8).join(' | '),__game.enemies.filter(e=>e.roofY!==undefined).length,!!__game.jet]})()"))
    B="__game.mission.buddies.map(e=>[e.buddy,Math.round(e.hp),e.dead,+(e.downT||0).toFixed(1),__game.allies.includes(e),e.root.visible,+e.pos.distanceTo(__game.player.pos).toFixed(1)].join(','))"
    print(pg.evaluate(B)); 
    pg.evaluate("(()=>{const g=__game,p=g.player,q=g.mission.buddies[1].pos; p.yaw=Math.atan2(-(q.x-p.pos.x),-(q.z-p.pos.z)); p.pitch=0;})()"); pg.evaluate('__test.step(2)'); snap()
    pg.evaluate("__game.mission.buddies[1].damage(9999,__game.player.pos,__game)"); print('killed',pg.evaluate(B)); 
    for k in range(5): pg.evaluate("for(let i=0;i<60;i++){__game.player.hp=100;__test.step(1)}"); print(pg.evaluate(B)); k==0 and snap()
    # visit a roof man
    for n in (0,4,8):
        r=pg.evaluate('''n=>{const g=__game,p=g.player,E=g.enemies.filter(e=>e.roofY!==undefined&&!e.dead),e=E[Math.min(n,E.length-1)]; const x=e.pos.x+Math.sin(e.yaw)*26,z=e.pos.z+Math.cos(e.yaw)*26; p.pos.set(x,0,z); p.y=p.pos.y=g.heightAt(x,z); g.chunks.update(x,z,true); for(let i=0;i<80;i++){p.hp=100;__test.step(1);} p.yaw=Math.atan2(-(e.pos.x-p.pos.x),-(e.pos.z-p.pos.z)); p.pitch=Math.atan2(e.pos.y+1-p.y-1.6,Math.hypot(e.pos.x-p.pos.x,e.pos.z-p.pos.z)); __test.step(2); g.camera.fov=40; g.camera.updateProjectionMatrix(); return [e.state,e.sleep,+(e.pos.y-g.heightAt(e.pos.x,e.pos.z)).toFixed(1),g.los(p.eye(),e.chest()),e.dead]}''',n); print('roof',r); snap()
    W=Image.new('RGB',(1920,360*((len(ims)+2)//3))); [W.paste(im,((i%3)*640,(i//3)*360)) for i,im in enumerate(ims)]; W.save('shots/seoul2.jpg',quality=82); print('ERR',ERR[:4]); b.close()
