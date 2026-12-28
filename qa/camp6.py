import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from lib import *
from PIL import Image; import io
with sync_playwright() as p:
    b,pg=boot(p,int(sys.argv[1]),'&map=5','dev',(960,540)); ims=[]
    def snap(): pg.evaluate('__game.render()'); ims.append(Image.open(io.BytesIO(pg.screenshot(type='jpeg',quality=85))).resize((640,360)))
    S="(()=>{const g=__game,M=g.mission,p=g.player,H=M.heliObj;return [g.state,M.phase,+M.heliT.toFixed(0),H&&H.position.toArray().map(v=>v|0).join(),H&&H.visible,!!p.inJet,p.pos.toArray().map(v=>v|0).join(),p.hp|0,M.fly&&M.fly.hp|0,g.hud.el.objText.textContent.slice(0,60)]})()"
    key=lambda c,d: pg.evaluate("([c,d])=>dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:c}))",[c,d])
    run=lambda n,o='{}': pg.evaluate("([n,o])=>{for(let i=0;i<n;i++){const p=__game.player;if(p.alive&&!p.inJet)p.hp=100;__test.step(1,o)}}",[n,json.loads(o)])
    for rnd in range(2):
        pg.evaluate('__test.start()') if rnd==0 else (pg.evaluate("__game.pause()"),pg.evaluate('document.getElementById("btnRestart").click()'),pg.wait_for_timeout(400)); run(20)
        pg.evaluate("(()=>{const g=__game,M=g.mission,p=g.player;p.pos.set(230,0,-118);p.y=p.pos.y=g.heightAt(230,-118);p.protectT=1e9;for(let i=M.cpIndex+1;i<M.cpObjs.length;i++)M.unlockCp(i,true);p.yaw=Math.atan2(260,-200)+Math.PI;p.pitch=.25;})()"); run(30); print(pg.evaluate(S))
        for k in range(9):
            run(170); r=pg.evaluate(S); print(r)
            if rnd==0 and r[2] in range(3,9) and r[1]==1: pg.evaluate("(()=>{const p=__game.player,h=__game.mission.heliObj.position;p.yaw=Math.atan2(-(h.x-p.pos.x),-(h.z-p.pos.z));p.pitch=.3})()"); snap()
            if r[1]==2: break
        run(120); pg.evaluate("(()=>{const p=__game.player,h=__game.mission.heliObj.position;p.yaw=Math.atan2(-(h.x-p.pos.x),-(h.z-p.pos.z));p.pitch=.05})()"); run(2); snap()
        # walk away: it climbs; come back: it sinks
        pg.evaluate("(()=>{const g=__game,p=g.player;p.pos.set(170,0,-100);p.y=p.pos.y=g.heightAt(170,-100)})()"); run(140); print('away',pg.evaluate(S)); pg.evaluate("(()=>{const g=__game,p=g.player;p.pos.set(246,0,-122);p.y=p.pos.y=g.heightAt(246,-122)})()"); run(240); print('back',pg.evaluate(S))
        run(1,'{"interact":true}'); print('board',pg.evaluate(S)); key('Space',1); run(60); snap(); pg.evaluate("__game.player.yaw=Math.atan2(260,-200)+0")
        for k in range(12):
            run(60,'{"mz":1}'); r=pg.evaluate(S); k in(1,3) and snap(); print(r) if k%2 else 0
            if '성공' in r[9]: break
        key('Space',0); run(170); pg.wait_for_timeout(5000); print('end',pg.evaluate('[__game.state,document.getElementById("endTitle").textContent]'))
    W=Image.new('RGB',(1920,360*((len(ims)+2)//3))); [W.paste(im,((i%3)*640,(i//3)*360)) for i,im in enumerate(ims)]; W.save('shots/camp6.jpg',quality=82); print('ERR',ERR[:6]); b.close()
