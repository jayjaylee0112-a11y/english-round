# survival map: python qa/run.py qa/br.py PORT solo | mp
import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from lib import *
bad=[]
def ok(n,v,x=''):
    print('  ok ' if v else '  BAD',n,x)
    if not v: bad.append(n)
DOWN='()=>{const g=__game;__test.step(20);__test.step(1,{skip:true});for(let i=0;i<90&&g.intro.active;i++)__test.step(30);return [g.intro.active,g.player.hp,g.player.weapon]}'
SPOT='()=>{const g=__game;return g.waste.cars.find(c=>Math.hypot(c[0],c[1])<330&&!g.vehicles.some(v=>Math.hypot(v.pos.x-c[0],v.pos.z-c[1])<30))}'   # an open piece of street: x, z, direction
PUT='([x,z])=>{const g=__game,p=g.player;p.pos.set(x,0,z);p.y=p.pos.y=g.heightAt(x,z);p.vel.set(0,0,0);g.mission.refresh(true)}'
with sync_playwright() as p:
    port=int(sys.argv[1]); mode=sys.argv[2]
    if mode=='solo':
        b,pg=boot(p,port,'&map=7','dev',(640,360)); J=pg.evaluate; J('__test.start()'); r=J(DOWN); ok('lands alive with a pistol',r==[False,100,'magnum'],r)
        J('()=>{__game.enemies.forEach(e=>e.cfg.damage=0)}')
        r=J('()=>{const g=__game,M=g.mission,p=g.player,d=M.drops.find(d=>d.type==="m4"&&d.obj.position.y<2),q=d.obj.position;p.pos.set(q.x+.5,0,q.z);p.y=p.pos.y=g.heightAt(p.pos.x,p.pos.z);M.refresh(true);__test.step(2);__test.step(1,{interact:true});__test.step(20);return [p.inv.some(w=>w&&w.type==="m4"),M.taken.has(d.lid)]}'); ok('picks up a rifle',r==[True,True],r)
        for k,n in (('hp','bag'),('speed','bag'),('glow','bag')):
            r=J('k=>{const g=__game,M=g.mission,p=g.player,q=M.items.find(q=>q.kind===k&&q.y<1),b=M.bag[k];p.pos.set(q.x,0,q.z);p.y=p.pos.y=g.heightAt(q.x,q.z);M.refresh(true);__test.step(3);return M.bag[k]-b}',k); ok('potion '+k,r>=1,r)
        r=J('()=>{const g=__game,p=g.player,M=g.mission;p.hp=30;p.regenT=0;p.protectT=1e9;const a=p.hp;__test.step(300);const slow=p.hp-a;M.drink("hp");__test.step(90);return [slow,p.hp]}'); ok('hardly heals by itself (10 s), potion does',0<r[0]<6 and r[1]>80,r)
        r=J('''()=>{const g=__game,p=g.player,M=g.mission;const c=g.waste.cars.find(c=>Math.hypot(c[0],c[1])<330&&!g.vehicles.some(v=>Math.hypot(v.pos.x-c[0],v.pos.z-c[1])<30));p.pos.set(c[0],0,c[1]);p.y=p.pos.y=g.heightAt(c[0],c[1]);p.yaw=c[2];M.refresh(true);const run=()=>{p.pos.set(c[0],0,c[1]);const a=p.pos.clone();__test.step(45,{mz:1,sprint:true});return Math.hypot(a.x-p.pos.x,a.z-p.pos.z)};run();const a=run();M.drink("speed");__test.step(10);const b=run();M.drink("glow");return [a,b,M.fx.glow]}'''); ok('faster, enemies glow',r[1]>r[0]*1.15 and r[2]>20,r)
        r=J('()=>{const g=__game,p=g.player,M=g.mission;p.protectT=0;p.hp=100;M.zt=150;__test.step(1);const Z=M.zone;p.pos.set(Z.x+(Z.x>0?-1:1)*(Z.r+20),0,Z.z);p.y=p.pos.y=g.heightAt(p.pos.x,p.pos.z);const h=p.hp;__test.step(90);return [M.out,h-p.hp,Z.dmg]}'); ok('the zone hurts',r[0] and r[1]>2,r)
        r=J('()=>{const g=__game,p=g.player,M=g.mission,v=g.vehicles.find(v=>v.gun==="mg");p.hp=100;p.protectT=1e9;p.pos.set(v.pos.x+3,0,v.pos.z);p.y=p.pos.y=g.heightAt(p.pos.x,p.pos.z);M.refresh(true);__test.step(3);__test.step(1,{interact:true});const a=v.pos.clone();__test.step(120,{mz:1});const d=a.distanceTo(v.pos);const e=g.enemies.find(e=>!e.dead);__test.step(1,{interact:true});return [d,!!p.inVehicle]}'); ok('Humvee drives',r[0]>12,r)
        # bots fight until the end; time runs, the zone closes
        J('()=>{const g=__game;g.enemies.forEach(e=>e.cfg.damage=9);g.mission.zt=0}'); L=[]
        for i in range(12): L.append(J('()=>{const g=__game,p=g.player,M=g.mission;for(let i=0;i<6;i++){p.hp=100;p.alive=true;p.protectT=1e9;const Z=M.zone;if(i===0){const N=Z.next||Z;p.pos.set(N.x,0,N.z+(N.r>20?14:0));p.y=p.pos.y=g.heightAt(N.x,N.z);M.refresh(true)}__test.step(240,{},1/4>1?1/30:1/30)}return [Math.round(M.zt),M.alive(),g.enemies.filter(e=>!e.dead&&!e.sleep).length,g.state]}')); 
        print('  time, alive, awake:',L); ok('bots die over time',L[-1][1]<L[0][1],'')
        r=J('()=>{const g=__game,M=g.mission;g.player.hp=100;g.player.alive=true;for(const e of g.enemies)if(!e.dead)e.damage(9999,e.pos,g);__test.step(5);return [M.won,M.alive()]}'); ok('last one wins',r[0],r); pg.wait_for_timeout(3200); r=J('[__game.state,document.getElementById("endTitle").textContent]'); ok('result screen',r[0]=='end' and '1위' in r[1],r); pg.screenshot(path='shots/br_end.jpg',type='jpeg')
    else:
        serve('dev',port); b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); c=b.new_context(viewport={'width':640,'height':360}); c.add_init_script("localStorage.setItem('rokSettings', JSON.stringify({quality:'low'}))"); P=[]
        for i in range(3): q=c.new_page(); hook(q,'HAB'[i]); q.goto(f'http://localhost:{port}/index.html?test&map=7&net=local'); q.wait_for_function('window.__test && __test.ready()',timeout=200000); P.append(q)
        H,A,B=P; wait=lambda ms:H.wait_for_timeout(ms)
        def enter(q,name,code=None):
            q.click('#btnMp'); q.fill('#lbName',name)
            if code: q.fill('#lbCode',code); q.click('#lbJoin')
            else: q.click('#lbCreate')
        enter(H,'host'); H.wait_for_selector('#lobby .code'); code=H.inner_text('#lobby .code'); enter(A,'aaa',code); enter(B,'bbb',code); wait(900); H.click('#lbStart'); wait(700)
        run=lambda n,**k:[ (q.evaluate('([n,o])=>__test.step(n,o)',[6,k.get(nm,{})]), wait(25)) for _ in range(n) for q,nm in ((H,'H'),(A,'A'),(B,'B')) ]
        run(12); r=[q.evaluate('[__game.state,__game.map,__game.mission.seed]') for q in P]; ok('same game everywhere',len({x[2] for x in r})==1 and all(x[0]=='play' for x in r),r)
        for q in (A,B): q.evaluate(DOWN); q.evaluate('()=>{__game.player.protectT=0}')
        run(12); r=[q.evaluate('[__game.mission.alive(),__game.enemies.length,__game.mission.bots()]') for q in P]; ok('host fills up with bots',r[0][2]==48,r); H.evaluate('()=>{const M=__game.mission;for(const e of __game.enemies){e.cfg.damage=0;e.cfg.noGrenade=true}}')
        # loot is gone for the other one too
        lid=A.evaluate('()=>{const g=__game,M=g.mission,p=g.player,d=M.drops.find(d=>d.type==="ak"&&d.obj.position.y<2),q=d.obj.position;p.pos.set(q.x+.4,0,q.z);p.y=p.pos.y=g.heightAt(p.pos.x,p.pos.z);M.refresh(true);__test.step(2);__test.step(1,{interact:true});return d.lid}'); run(10); r=[q.evaluate('i=>__game.mission.drops.some(d=>d.lid===i)',lid) for q in P]; ok('taken gun disappears everywhere',not any(r),r)
        A.evaluate('()=>{__test.step(20);__test.step(1,{drop:true})}'); run(10); r=[q.evaluate('__game.mission.extra.length') for q in P]; ok('dropped gun appears everywhere',min(r)>=1 and r[0]==r[1]==r[2],r)
        # shooting each other
        c=A.evaluate(SPOT); import math; A.evaluate(PUT,[c[0],c[1]]); B.evaluate(PUT,[c[0]+8*math.sin(c[2]),c[1]+8*math.cos(c[2])]); run(12); hp=B.evaluate('__game.player.hp')
        r=A.evaluate('''()=>{const g=__game,p=g.player,a=[...g.mp.avatars.values()][0];p.inv[1]={type:'m4',mag:30,reserve:90};p.cur=1;p.loadCur();__test.step(20);const h=a.hitVolumes().body[0],e=p.eye(),d=h.clone().sub(e);p.yaw=Math.atan2(-d.x,-d.z);p.pitch=Math.asin((d.y+.15)/d.length());__test.step(4,{fire:true,ads:true});return [a.dead,p.hits,d.length()]}'''); run(8); h2=B.evaluate('__game.player.hp'); ok('player hits player',0<h2<hp,[r,hp,h2]); A.screenshot(path='shots/br_pvp.jpg',type='jpeg')
        # B drives, A sees it
        r=B.evaluate('()=>{const g=__game,p=g.player,M=g.mission,v=g.vehicles.find(v=>v.gun==="mg");p.hp=100;p.pos.set(v.pos.x+3,0,v.pos.z);p.y=p.pos.y=g.heightAt(p.pos.x,p.pos.z);M.refresh(true);__test.step(3);__test.step(1,{interact:true});return [!!p.inVehicle,g.vehicles.indexOf(v)]}'); i=r[1]; run(12,B={'mz':1}); pos=[q.evaluate('i=>{const v=__game.vehicles[i];return [Math.round(v.pos.x),Math.round(v.pos.z)]}',i) for q in P]; ok('driving is seen by the others',r[0] and all(abs(pos[2][0]-x[0])+abs(pos[2][1]-x[1])<26 for x in pos),[r,pos,B.evaluate('[__game.player.alive,__game.player.hp,!!__game.player.inVehicle]')]); ok('car is taken',A.evaluate('i=>__game.mission.busy(__game.vehicles[i])',i))
        vh=H.evaluate('i=>__game.vehicles[i].hp',i); A.evaluate('i=>{const g=__game;g.vehicles[i].damage(60,g,true)}',i); run(8); r=[q.evaluate('i=>Math.round(__game.vehicles[i].hp)',i) for q in P]; ok('car damage counts',r[0]<vh and r[2]==r[0],[vh,r])
        # everybody else dies: B is killed by A, bots are removed: A wins
        B.evaluate('()=>{__test.step(1,{interact:true});__game.player.hp=5;__game.player.protectT=0}'); a=A.evaluate('__game.mp.id'); run(4); A.evaluate('()=>{const g=__game,a=[...g.mp.avatars.values()][0];a.damage(60,g.player.pos,g)}'); run(10); r=B.evaluate('[__game.player.alive,__game.mission.rank]'); ok('B is out',not r[0] and r[1]>=2,r); ok('A gets the kill',A.evaluate('__game.player.kills')>=1)
        H.evaluate('()=>{const g=__game;g.mission.t=60;for(const e of g.enemies)if(!e.dead)e.damage(9999,e.pos,g)}'); run(12); wait(2500); r=[q.evaluate('[__game.state,document.getElementById("endTitle").textContent]') for q in P]; ok('A wins','1위' in r[1][1] and '위' in r[2][1] and '1위' not in r[2][1],r)
    print('BAD',bad); print('ERR',ERR[:5]); b.close()