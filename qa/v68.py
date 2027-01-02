# version 68: City Hall Station with five floors, the roof fall, the sewer and the ladder, and a room where it happens for everybody.  python qa/run.py qa/v68.py PORT floors|cave|dead|mp
import sys; sys.path.insert(0,'qa'); from lib import *
port,what=int(sys.argv[1]),sys.argv[2]; bad=[]
def ck(n,ok,v=''): print('ok  ' if ok else 'FAIL',n,v,flush=True); ok or bad.append(n)
SET='''()=>{const g=__game,p=g.player,M=g.mission;__test.start();g.intro&&g.intro.skip();const w=document.getElementById('wpnPick');if(w)w.style.display='none';p.inv[1]={type:'m4',mag:30,reserve:120};p.cur=1;p.loadCur();
 window.still=()=>{for(const e of g.enemies)if(!e.dead){e.seeT=1e9;e.seeCache=false;e.fireCd=1e9}};
 window.put=(x,z,y)=>{p.hp=100;p.alive=true;p.protectT=1e9;p.zip=p.climb=null;p.pos.set(x,0,z);p.y=p.pos.y=y===undefined?g.heightAt(x,z):y;p.underground=y!==undefined&&y<g.heightAt(x,z)-2;p.vy=0;p.vel.set(0,0,0);if(g.chunks){for(let i=0;i<12;i++)g.chunks.update(x,z,true);g.chunks.extraCenters([p.pos])}};
 window.walk=(stop,max,each)=>{let n=0,px=p.pos.x,pz=p.pos.z,st=0;while(n++<max*30&&!stop()){still();p.hp=100;p.protectT=9;each&&each();const P=M.guide&&M.guide.pts;let q=null;if(P)for(let k=1;k<P.length;k++){const d=Math.hypot(P[k][0]-p.pos.x,P[k][1]-p.pos.z);if(d>.7&&(k>1||d>2.5||P.length<3)){q=P[k];break}}
   if(q)p.yaw=Math.atan2(-(q[0]-p.pos.x),-(q[1]-p.pos.z));__test.step(1,{mz:q?1:0,mx:0});if(n%30===0){if(Math.hypot(p.pos.x-px,p.pos.z-pz)<.6)st++;px=p.pos.x;pz=p.pos.z}}return [!!stop(),+(n/30).toFixed(0),st,+p.pos.x.toFixed(1),+p.y.toFixed(1),+p.pos.z.toFixed(1)]};
 M.raidT=1e9;M.ambushOff=true;g.storm.t=1e9;for(const e of g.enemies)if(e.wave){e.dead=true;e.deadT=99}M.blk.roof=M.blk.apt=true;while(M.cpIndex<5)M.unlockCp(M.cpIndex+1,true);__test.step(10)}'''
with sync_playwright() as p:
    if what=='mp':
        serve('dev',port); b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); cx=b.new_context(viewport={'width':480,'height':270}); cx.add_init_script("localStorage.setItem('rokSettings', JSON.stringify({quality:'low'}))"); P=[]
        for n in 'HAB': pg=cx.new_page(); hook(pg,n); pg.goto(f'http://localhost:{port}/index.html?test&net=local&map=4'); pg.wait_for_function('window.__test && __test.ready()',timeout=100000); pg.click('#btnMp'); pg.fill('#lbName',n); P.append(pg)
        H,A,B=P; H.click('#lbCreate'); H.wait_for_selector('.code'); code=H.inner_text('.code')
        for q in (A,B): q.fill('#lbCode',code); q.click('#lbJoin'); q.wait_for_selector('.code')
        H.wait_for_timeout(500); H.click('#lbStart'); H.wait_for_timeout(2000)
        def run(n):
            for _ in range(n):
                for pg in P: pg.evaluate('__test.step(6)')
                H.wait_for_timeout(25)
        PUT="([x,z,y])=>{const g=__game,p=g.player;if(g.intro){g.intro.active=false;g.intro.stage='done'}p.alive=true;p.hp=100;p.protectT=1e9;p.pos.set(x,0,z);p.y=p.pos.y=y??g.heightAt(x,z);p.underground=y!=null;g.chunks.update(x,z,true)}"
        H.evaluate("()=>{const g=__game,M=g.mission;M.ambushOff=true;M.raidT=1e9;for(const e of g.enemies){e.dead=true;e.deadT=99}M.blk.roof=M.blk.apt=true;M.unlockCp(5,true)}"); A.evaluate(PUT,[-418,-2250,-28]); B.evaluate(PUT,[-430,-2150,None]); run(25)
        ck('nothing has fallen yet',[q.evaluate('__game.mission.cave.state') for q in P]==[0,0,0],A.evaluate('[__game.mission.cpIndex,__game.player.y]'))
        A.evaluate("()=>{const g=__game,p=g.player;p.pos.set(-418,0,-2270);p.y=p.pos.y=g.mission.cave.f(-2270)}"); run(20); ck('the rocket comes when one player is on the stairs',H.evaluate('__game.mission.cave.state')==3,[q.evaluate('__game.mission.cave.state') for q in P])
        run(25); r=[q.evaluate('[__game.mission.cave.down,__game.mission.cave.heap.visible]') for q in P]; ck('it is down for everybody',all(x==[True,True] for x in r),r)
        pg=cx.new_page(); hook(pg,'L'); pg.goto(f'http://localhost:{port}/index.html?test&net=local&map=4'); pg.wait_for_function('window.__test && __test.ready()',timeout=100000); pg.click('#btnMp'); pg.fill('#lbName','L'); pg.fill('#lbCode',code); pg.click('#lbJoin'); pg.wait_for_timeout(1500); P.append(pg); run(25); r=pg.evaluate('[__game.state,__game.mission.cave.down]'); ck('somebody who comes later finds it fallen',r[1] is True,r)
        print('ERR',ERR,'BAD',bad); b.close(); sys.exit()
    b,pg=boot(p,port,'&map=4','dev'); J=pg.evaluate; J(SET)
    if what=='floors':
        r=J("()=>{const g=__game,o={};for(const e of g.enemies){if(e.dead||e.pos.x<-540||e.pos.x>-400||e.pos.z<-2330||e.pos.z>-2160)continue;const d=g.heightAt(e.pos.x,e.pos.z)-e.pos.y;if(d<3)continue;const k=Math.round(e.pos.y/3)*3;o[k]=(o[k]||0)+1}return o}"); ck('men on five floors',sum(r.values())>70 and len(r)>=5,(sum(r.values()),r))
        r=J("()=>{const g=__game,bad=[];for(const e of g.enemies){if(e.dead||e.pos.y>g.heightAt(e.pos.x,e.pos.z)-3||e.cfg.sniper)continue;if(e.pos.x<-540||e.pos.x>-400||e.pos.z<-2330||e.pos.z>-2160)continue;const c=g.colliders.some(b=>!b.parts&&b.min.x<e.pos.x-.1&&b.max.x>e.pos.x+.1&&b.min.z<e.pos.z-.1&&b.max.z>e.pos.z+.1&&b.min.y<e.pos.y+1&&b.max.y>e.pos.y+.6);if(c)bad.push([e.pos.x|0,e.pos.y|0,e.pos.z|0])}return bad}"); ck('nobody stands in a wall',not r,r)
        J("put(-414,-2150)"); J("window.Y=[]"); r=J("walk(()=>__game.player.y<-39,170,()=>{const y=Math.round(__game.player.y);if(!Y.includes(y))Y.push(y)})"); ck('walk down to the fifth floor',r[0] and r[2]<4,r)
        r=J("walk(()=>__game.player.y>-24,90)"); ck('walk on to the last stairs',r[0] and r[2]<4,r); print('deepest',J('Math.min(...Y)'))
    if what=='cave':
        J("put(-418,-2250,-27)"); ck('the hatch is shut before',J("(()=>{const c=__game.mission.cave;return !c.down&&c.plate.visible&&!c.heap.visible&&!c.plug.isEmpty()})()"))
        r=J("walk(()=>__game.mission.cave.state>0,40)"); ck('a rocket man appears',r[0],r); ck('he is a man with a launcher, far up the stairs',J("(()=>{const m=__game.mission.cave.man;return !!m&&!m.dead&&m.pos.distanceTo(__game.player.pos)>25})()"))
        r=J("()=>{const g=__game,c=g.mission.cave;let n=0,S=0,D=0;while(c.state<3&&n++<200){still();__test.step(1)}for(let i=0;i<20;i++){__test.step(1);S=Math.max(S,g.shake);D=Math.max(D,c.dust.style.display==='none'?0:+c.dust.style.opacity||0)}return [c.state,n,+S.toFixed(2),+D.toFixed(2),+(g.daze||0).toFixed(1)]}"); ck('the roof falls: shaking, dust, dazed',r[0]==3 and r[2]>1 and r[3]>.5 and r[4]>.5,r)
        r=J("()=>{const p=__game.player,z0=p.pos.z;__test.step(150);p.yaw=0;for(let i=0;i<300;i++){still();__test.step(1,{mz:1})}return [+p.pos.z.toFixed(1),__game.hud.el.objText.textContent,__game.mission.cave.dust.style.display]}"); ck('the stairs are blocked',r[0]>-2285.5 and '하수도' in r[1] and r[2]=='none',r)
        r=J("()=>{window.K=0;return walk(()=>__game.mission.cave.ladder(__game.player),60,()=>{if(__game.mission.tight(__game.player)&&__game.player.proneK>.9)K++})}"); ck('crawl to the ladder',r[0] and J('K')>150 and r[2]<4,(r,J('K')))
        r=J("()=>{const g=__game,p=g.player;still();__test.step(3);const t=p.nearUse&&p.nearUse.text,c=g.mission.cpIndex;__test.step(1,{interact:true});let n=0;while(p.climb&&n++<400)__test.step(1);__test.step(20);return [t,n,+(p.y-g.heightAt(p.pos.x,p.pos.z)).toFixed(2),p.underground,g.mission.cpIndex,g.hud.el.objText.textContent]}"); ck('ladder and manhole',r[0]=='맨홀로 올라가기' and r[1]<300 and abs(r[2])<.1 and not r[3] and r[4]==6 and '코어' in r[5],r)
        r=J("()=>{const p=__game.player;const a=[p.pos.x,p.pos.z];p.yaw=Math.PI;for(let i=0;i<60;i++){still();__test.step(1,{mz:1})}return Math.hypot(p.pos.x-a[0],p.pos.z-a[1])}"); ck('free to walk away',r>3,round(r,1))
        r=J("()=>{const g=__game,p=g.player;for(let i=0;i<900;i++){still();p.hp=100;p.protectT=9;__test.step(1)}return (g.mission.buddies||[]).map(b=>{const e=b.e||b.unit||b;return [e.name,+e.pos.distanceTo(p.pos).toFixed(0),+(e.pos.y-p.y).toFixed(0)]})}"); ck('your men find you again above',len(r)>0 and all(x[1]<45 and abs(x[2])<4 for x in r),r)
    if what=='dead':   # you fall on B4: you begin again at the foot of the stairs there. And a whole new game puts the roof back
        r=J("()=>{const g=__game,p=g.player,M=g.mission;walk(()=>false,1);return M.rest}"); J("put(-440,-2276,-30)"); J("still();__test.step(20)"); r=J("()=>{const g=__game,p=g.player;return [g.mission.rest,+p.y.toFixed(1)]}"); ck('B4 is remembered',r[0]==2,r)
        r=J("()=>{const g=__game,p=g.player;put(-490,-2284,-30);still();__test.step(5);p.protectT=0;p.damage(99999,p.pos,g);__test.step(10);const d=p.alive;if(g.continueFromCheckpoint)g.continueFromCheckpoint();__test.step(10);return [d,p.alive,+p.pos.x.toFixed(0),+p.y.toFixed(1),+p.pos.z.toFixed(0),p.underground]}"); ck('begin again inside the station',r[0] is False and r[1] and abs(r[3]+30)<1.5,r)
        J("()=>{const g=__game;g.mission.cave.fall(false);__test.step(5)}"); r=J("()=>{const g=__game,c=g.mission.cave;const a=c.down;c.reset();return [a,c.down,c.plate.visible,c.heap.visible]}"); ck('a new game puts the roof back',r==[True,False,True,False],r)
    print('ERR',ERR,'BAD',bad); b.close()
