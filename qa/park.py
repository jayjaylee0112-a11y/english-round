import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from lib import *
P=int(sys.argv[1]); M=int(sys.argv[2])
LOG="""window.SAID=[];{const S=__game.story,o=S.el.classList.add.bind(S.el.classList);let last=null;window.LOGS=()=>{if(S.lineT>0&&S.cur!==last){last=S.cur;const p=__game.player,B=__game.mission.buddies,K=B.find(b=>b.side=='park');SAID.push([+S.t.toFixed(0),S.cur,'d_park',Math.round(Math.hypot(K.pos.x-p.pos.x,K.pos.z-p.pos.z)),'zip',p.zip?+p.zip.t.toFixed(2):null,'near',__game.enemies.filter(e=>!e.dead&&!e.sleep&&e.pos.distanceTo(p.pos)<65).length,S.duel?['duel',S.duel.e.roofY!==undefined,Math.round(S.duel.e.pos.distanceTo(p.pos))]:null])}if(S.lineT<=0)last=null}}"""
with sync_playwright() as p:
    b,pg=boot(p,P,f'&map={M}',root='dev'); pg.evaluate("__game.start()")
    if M==4: pg.evaluate(LAND)
    pg.evaluate(LOG); step="(n)=>{for(let i=0;i<n;i++){__game.player.hp=100;__test.step(1);LOGS()}}"
    if M==4:
        pg.evaluate(step,900)
        R=pg.evaluate("__game.mission.roofs.length"); print('roofs',R)
        # walk along the real route, killing what comes close, as a player would
        pg.evaluate("""(async()=>{})();window.WALK=(sec)=>{const g=__game,p=g.player,M=g.mission,R=M.ROUTE;let k=0;for(let i=0;i<sec*30;i++){p.hp=100;const cp=M.cpIndex+1,c=M.CPS[Math.min(cp,M.CPS.length-1)];if(!p.zip&&i%3==0&&g.enemies.filter(e=>!e.dead&&!e.sleep&&Math.hypot(e.pos.x-p.pos.x,e.pos.z-p.pos.z)<45).length<4){const ri=M.nearestRi(p.pos),q=R[Math.max(0,ri-1)],dx=q[0]-p.pos.x,dz=q[1]-p.pos.z,d=Math.hypot(dx,dz)||1;p.pos.x+=dx/d*.55;p.pos.z+=dz/d*.55;p.y=p.pos.y=g.heightAt(p.pos.x,p.pos.z);p.yaw=Math.atan2(-dx,-dz)}if(i%40==0){const E=g.enemies.filter(e=>!e.dead&&!e.sleep&&e.roofY===undefined&&e.pos.distanceTo(p.pos)<50);if(E.length)E[0].damage(999,p.pos,g)}__test.step(1);LOGS()}return [M.cpIndex,p.pos.x|0,p.pos.z|0]}""")
        for k in range(14): print(pg.evaluate("WALK(20)"),end=' ')
        print(); print(*pg.evaluate("SAID"),sep='\n')
        # the zipline from Namsan
        pg.evaluate("SAID.length=0;__game.story.q=[];__game.story.lineT=0;__game.story.gap=0;{const p=__game.player;p.zip=null}"); print('zip',pg.evaluate("""(()=>{const g=__game,p=g.player,M=g.mission;const s=String(M.board||'');return Object.getOwnPropertyNames(Object.getPrototypeOf(M)).filter(n=>/zip|ride/i.test(n))})()"""))
        pg.evaluate("{const p=__game.player;p.zip={k:1,t:0,v:0,lift:0,x0:p.pos.x,z0:p.pos.z,y0:p.y};}"); pg.evaluate(step,900); print(*pg.evaluate("SAID"),sep='\n')
    else:
        if M==6: pg.evaluate("__game.mission.board(__game.player,'craft')")
        else: pg.evaluate("__game.mission.hold=40")
        for k in range(8): pg.evaluate(step,600)
        print(*pg.evaluate("SAID"),sep='\n')
    print('ERR',ERR[:4]); b.close()
