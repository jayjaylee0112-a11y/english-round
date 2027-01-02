# version 65: cable cars, two houses to clear floor by floor, blizzard, power cut in the station, notebooks.  python qa/run.py qa/v65.py PORT seoul|incheon|menu|mp
import sys; sys.path.insert(0,'qa'); from lib import *
port,what=int(sys.argv[1]),sys.argv[2]; bad=[]
def ck(n,ok,v=''): print('ok  ' if ok else 'FAIL',n,v); ok or bad.append(n)
SET='''()=>{const g=__game,p=g.player;__test.start();g.intro&&g.intro.skip();const w=document.getElementById('wpnPick');if(w)w.style.display='none';p.inv[1]={type:'m4',mag:30,reserve:120};p.cur=1;p.loadCur();
 window.still=()=>{for(const e of g.enemies)if(!e.dead){e.seeT=1e9;e.seeCache=false;e.fireCd=1e9}};
 window.put=(x,z,y)=>{p.hp=100;p.alive=true;p.protectT=1e9;p.zip=p.climb=null;p.pos.set(x,0,z);p.y=p.pos.y=y===undefined?g.heightAt(x,z):y;p.vy=0;p.vel.set(0,0,0);if(g.chunks){for(let i=0;i<12;i++)g.chunks.update(x,z,true);g.chunks.extraCenters([p.pos])}};
 window.walk=(stop,max)=>{let n=0,c=0,px=p.pos.x,pz=p.pos.z,st=0;while(n++<max*30&&!stop()){still();p.hp=100;p.protectT=9;const P=g.mission.guide&&g.mission.guide.pts;let q=null;if(P)for(let k=1;k<P.length;k++){const d=Math.hypot(P[k][0]-p.pos.x,P[k][1]-p.pos.z);if(d>.7&&(k>1||d>2.5||P.length<3)){q=P[k];break}}
   if(q)p.yaw=Math.atan2(-(q[0]-p.pos.x),-(q[1]-p.pos.z));__test.step(1,{mz:q?1:0,mx:0});if(n%30===0){if(Math.hypot(p.pos.x-px,p.pos.z-pz)<.6)st++;px=p.pos.x;pz=p.pos.z}}return [stop(),+(n/30).toFixed(0),st,+p.pos.x.toFixed(1),+p.y.toFixed(1),+p.pos.z.toFixed(1)]};
 g.mission.raidT=1e9;g.mission.ambushOff=true;g.storm.t=1e9}'''
NOTE='''()=>{const g=__game,p=g.player,o=[];for(const q of g.notes.list){let ok=null;for(let a=0;a<16&&!ok;a++){const x=q.x+Math.cos(a*.3927)*1.25,z=q.z+Math.sin(a*.3927)*1.25;put(x,z,Math.abs(q.y-g.heightAt(x,z))>2?q.y+.1:undefined);still();__test.step(3);if(Math.hypot(p.pos.x-x,p.pos.z-z)<.25&&Math.abs(p.y-q.y)<1)ok=[x,z]}
 if(!ok){o.push([q.n,'no room']);continue}still();__test.step(2);const t=p.nearUse&&p.nearUse.text;__test.step(1,{interact:true});const E=document.querySelector('#paper.on .en');o.push([q.n,t,E?E.textContent.slice(0,24):'-',document.querySelector('#paper .wh span:last-child').textContent])}return o}'''
LAST='''async()=>{const g=__game;g.mission.won=true;g.mission.done=true;g.end(true);await new Promise(r=>setTimeout(r,400));const E=document.querySelector('#paper.on .en');return [E&&E.textContent,document.getElementById('endStats').textContent.includes('전우의 수첩')]}'''
STORM='''()=>{const g=__game,p=g.player,r=[];g.setNvg(false);__test.step(60);r.push(g.scene.fog.far);g.storm.start(30);__test.step(210);r.push(g.scene.fog.far,g.sightOf({pos:{x:0,y:1e3,z:0},team:'enemy'}));g.setNvg(true);__test.step(90);r.push(g.scene.fog.far);g.setNvg(false);g.storm.stop();__test.step(260);r.push(g.scene.fog.far,g.storm.k);return r}'''
with sync_playwright() as p:
    if what=='mp':
        serve('dev',port); b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); cx=b.new_context(viewport={'width':480,'height':270}); cx.add_init_script("localStorage.setItem('rokSettings', JSON.stringify({quality:'low'}))"); P=[]
        for n in 'HA': pg=cx.new_page(); hook(pg,n); pg.goto(f'http://localhost:{port}/index.html?test&net=local&map=4'); pg.wait_for_function('window.__test && __test.ready()',timeout=100000); pg.click('#btnMp'); pg.fill('#lbName',n); P.append(pg)
        H,A=P; H.click('#lbCreate'); H.wait_for_selector('.code'); A.fill('#lbCode',H.inner_text('.code')); A.click('#lbJoin'); A.wait_for_selector('.code'); H.wait_for_timeout(500); H.click('#lbStart'); H.wait_for_timeout(2000)
        def run(n):
            for _ in range(n):
                for pg in P: pg.evaluate('__test.step(6)')
                H.wait_for_timeout(25)
        A.evaluate("()=>{const g=__game,p=g.player;if(g.intro){g.intro.active=false;g.intro.stage='done'}p.alive=true;p.hp=100;p.protectT=1e9;p.pos.set(-518,0,-1990);p.y=p.pos.y=g.heightAt(-518,-1990);g.chunks.update(-518,-1990,true)}")
        H.evaluate("()=>{const g=__game,M=g.mission;M.ambushOff=true;M.raidT=1e9;for(const e of g.enemies)if(e.wave){e.dead=true;e.deadT=99}M.unlockCp(4,true);g.storm.start(60)}"); run(30)
        r=A.evaluate("()=>{const g=__game,M=g.mission;return [M.cpIndex,M.locked(5),g.storm.on,+g.storm.k.toFixed(1),+g.scene.fog.far.toFixed(0),g.enemies.filter(e=>M.blockAt(e.pos)).map(e=>+(e.pos.y-25.15).toFixed(1))]}"); ck('player sees the house, its men and the weather',r[0]==4 and r[1] and r[2] and r[4]<60 and len(r[5])>3,r)
        A.evaluate("()=>{const q=__game.notes.list[1],p=__game.player;__game.notes.read(q.n)}"); ck('a note does not stop the room',A.evaluate("[__game.state,document.getElementById('paper').className]")==['play','on side'])
        H.evaluate("()=>{const g=__game;for(const e of g.enemies)if(e.blk==='apt'&&e.cfg.sniper)e.damage(999,e.pos,g);g.storm.stop()}"); run(14); r=A.evaluate("[__game.mission.blk.apt,__game.mission.blk.roof,__game.mission.locked(5),__game.storm.on]"); ck('player hears that the roof is clear',r==[True,False,False,False],r)
        print('ERR',ERR,'BAD',bad); b.close(); sys.exit()
    b,pg=boot(p,port,{'seoul':'&map=4','incheon':'&map=6','menu':'&map=4&menu'}[what],'dev'); J=pg.evaluate
    if what=='menu':
        J("()=>{document.querySelector('[data-p=rec]').click()}"); ck('notes in the records',J("document.querySelectorAll('.nList span').length")==10)
        t=J("document.body.innerHTML"); ck('credit','Diamond Eyes – Father' in t and 'Firefly' not in t); ck('no zip line in the texts','집라인을' not in t)
    else:
        J(SET)
        if what=='seoul':
            r=J("()=>{const o={};for(const e of __game.enemies)if(e.blk==='apt'){const k=Math.round((e.pos.y-25.15)/3.2);o[k]=(o[k]||0)+1;if(Math.abs(e.pos.y-25.15-k*3.2)>.1)o.bad=1}return o}"); ck('men on every floor',all(r.get(str(k),0)>1 for k in range(6)) and not r.get('bad'),r)
            J("()=>{for(const e of __game.enemies)if(e.wave){e.dead=true;e.deadT=99}__game.mission.unlockCp(2,true);put(-138,-800)}")
            RIDE="()=>{const g=__game,p=g.player;still();__test.step(3);const z=p.nearZip;__test.step(1,{interact:true});let n=0,low=99,c=null;while(p.zip&&n++<3600){still();__test.step(1);if(p.zip&&p.zip.t>.1&&p.zip.t<.9)low=Math.min(low,p.y-g.heightAt(p.pos.x,p.pos.z));if(n===300){const m=g.details.rope.rides[p.zip.k].position;c=[m.x-p.pos.x,m.z-p.pos.z].map(v=>+v.toFixed(2))}}__test.step(20);return [z&&z.name,n/30|0,c,g.mission.cpIndex,g.hud.el.objText.textContent,g.mission.locked(4),+low.toFixed(1)]}"
            r=J("walk(()=>!!__game.player.nearZip,60)"); ck('walk into the first station',r[0],r)
            r=J(RIDE); ck('cable car up Namsan',r[0]=='남산 케이블카' and r[3]==3 and r[5] and '옥상' in r[4] and max(map(abs,r[2]))<.6 and r[6]>2,r)
            r=J("walk(()=>{const g=__game,B=g.mission.blockAt(g.player.pos);return !!B&&B.id==='roof'&&g.player.y>B.F(B.n)-.3},90)"); ck('walk to the station roof',r[0],r)
            KILL="id=>{const g=__game;for(const e of g.enemies)if(e.blk===id&&e.cfg.sniper)e.damage(999,e.pos,g);__test.step(30);return g.mission.blk[id]}"
            r=J("()=>{const g=__game,p=g.player,B=g.details.rope.up;put(B.panel.x,B.panel.z,B.panel.y);still();__test.step(3);__test.step(1,{interact:true});return [g.mission.motor,g.hud.el.objText.textContent]}"); ck('the machine waits for the roof',r[0] is False,r)
            ck('station roof clear',J(KILL,'roof')); DOWN="()=>{const g=__game,p=g.player,B=g.mission.blockAt(p.pos);put(B.rope.x,B.rope.z-.4,B.F(B.n));still();__test.step(2);const t=p.nearUse&&p.nearUse.text;__test.step(1,{interact:true});let n=0;while(p.climb&&n++<400)__test.step(1);__test.step(10);return [t,n,+(p.y-g.heightAt(p.pos.x,p.pos.z)).toFixed(2),!!g.mission.blockAt(p.pos)]}"
            r=J(DOWN); ck('rope down',r[0]=='밧줄로 내려가기' and abs(r[2])<.1 and not r[3],r)
            J("()=>{for(const f of __game.mission.factories)if(f.team==='enemy'&&f.ri>20)f.core.dead=true;__test.step(5)}"); r=J("walk(()=>__game.player.nearUse&&__game.player.nearUse.text==='케이블카 켜기',90)"); ck('walk to the control panel',bool(r[0]),r)
            r=J("()=>{const g=__game;__test.step(1,{interact:true});__test.step(20);return g.mission.motor}"); ck('the machine runs',r)
            r=J("walk(()=>!!__game.player.nearZip,60)"); ck('walk to the second car',r[0],r)
            r=J(RIDE); ck('cable car to Sejong-daero',r[0]=='도심 케이블카' and r[3]==4 and '아파트' in r[4] and max(map(abs,r[2]))<.6 and r[6]>2,r)
            r=J("walk(()=>{const g=__game,B=g.mission.blockAt(g.player.pos);return !!B&&g.player.y>B.F(B.n)-.2},120)"); ck('walk up the apartment house',r[0],r)
            ck('station waits for the sniper',J("()=>{const g=__game;put(-414,-2156);still();__test.step(10);return g.mission.cpIndex===4}")); ck('apartment clear',J(KILL,'apt')); J("put(-525,-2013,41.15)"); r=J(DOWN); ck('rope down 2',abs(r[2])<.1,r)
            ck('station opens',J("()=>{put(-414,-2156);still();__test.step(10);return __game.mission.cpIndex===5}"))
            r=J("()=>{const g=__game,p=g.player;g.setNvg(true);put(-414,-2196,-.2);still();__test.step(60);const a=[g.dark,g.nvg,g.scene.fog.color.r>3];__test.step(1,{chute:true});a.push(g.nvg);put(-418,-2330);still();__test.step(40);return [...a,g.dark,g.scene.fog.color.r<1]}"); ck('power cut',r==[1,False,True,False,0,True],r)
        else: J("()=>{put(-640,-60);__game.mission.phase=Math.max(1,__game.mission.phase||0)}")
        r=J(STORM); ck('blizzard',r[1]<30 and r[2]<.5 and r[3]>60 and r[4]>100 and r[5]==0,r)
        r=J(NOTE); print(*r,sep='\n'); ck('notebooks',len(r)==5 and all(len(x)==4 and '수첩' in x[1] for x in r)); ck('all ten',J("import('data:text/javascript,1').then(()=>1)")==1 and (r[-1][3].startswith('수첩 5/10')))
        J("()=>{const l=__game.notes.list,k=l.map(q=>q.n);for(let n=0;n<10;n++)__game.notes.read(n)}"); r=J(LAST); ck('last page',bool(r[0]) and 'last order' in r[0] and r[1],r)
    print('ERR',ERR,'BAD',bad); b.close()
