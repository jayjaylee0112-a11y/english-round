import sys,time; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from lib import *
port=int(sys.argv[1]); mp=sys.argv[2]
with sync_playwright() as p:
    serve('dev',port); b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); ctx=b.new_context(viewport={'width':640,'height':360}); ctx.add_init_script("localStorage.setItem('rokSettings', JSON.stringify({quality:'low'}))")
    def page(q,n):
        pg=ctx.new_page(); hook(pg,n); pg.goto(f'http://localhost:{port}/index.html?test&net=local{q}'); pg.wait_for_function('window.__test && __test.ready()', timeout=300000); return pg
    m=f'&map={mp}'; H=page(m,'H'); A=page(m,'A'); other='4' if mp=='5' else '5'; B=page(f'&map={other}','B')   # B opened the WRONG map
    H.click('#btnMp'); H.fill('#lbName','선생님'); H.click('#lbCreate'); H.wait_for_selector('.code'); code=H.inner_text('.code')
    A.click('#btnMp'); A.fill('#lbName','민수<b>'); A.fill('#lbCode',code); A.click('#lbJoin'); A.wait_for_selector('.code')
    B.click('#btnMp'); B.fill('#lbName','지훈'); B.fill('#lbCode',code); B.click('#lbJoin'); B.wait_for_timeout(1500); B.wait_for_function('window.__test && __test.ready()', timeout=300000); B.wait_for_selector('.code',timeout=20000); print('wrong map → moved to', B.evaluate('location.search'), B.evaluate('__game.map'))
    H.wait_for_timeout(500); print('lobby', H.inner_text('.sq').replace('\n',' | ')[:200])
    H.click('#lbStart'); H.wait_for_timeout(1500); P=[H,A,B]
    for pg in P: pg.evaluate('(()=>{const b=document.querySelector("#briefing button, #brSkip"); if(b) b.click();})()')
    H.wait_for_timeout(800); print([pg.evaluate('[__game.state, __game.mp&&__game.mp.role, !!(__game.intro&&__game.intro.active)]') for pg in P])
    def run(n,k=6,ps=None,o='{}'):
        for _ in range(n):
            for pg in (ps or P): pg.evaluate(f'__test.step({k},{o})')
            P[0].wait_for_timeout(25)
    def place(pg,js): pg.evaluate('(()=>{const g=__game,p=g.player,c=g.mission.CPS[0]; if(g.intro){g.intro.active=false;g.intro.stage="done";} const w=document.getElementById("wpnPick"); if(w) w.style.display="none"; '+js+' p.y=p.pos.y=g.heightAt(p.pos.x,p.pos.z); p.alive=true;p.hp=100; if(g.chunks) g.chunks.update(p.pos.x,p.pos.z,true);})()')
    place(A,'p.pos.set(c[0],0,c[1]);'); place(B,'p.pos.set(c[0]+4,0,c[1]);'); run(25)
    info='''(()=>{const g=__game,m=g.mp; return {nk:g.enemies.filter(e=>!e.dead).length,awakeNk:g.enemies.filter(e=>!e.dead&&!e.sleep).length,rok:g.allies.filter(e=>!e.dead).length,veh:g.vehicles.filter(v=>v.kind!=='core').length,vehInScene:g.vehicles.filter(v=>v.kind!=='core'&&v.root&&v.root.parent&&v.root.visible).length,loot:(g.mission.drops||[]).length+(g.mission.pickups||[]).length,shields:g.shields.length,av:[...m.avatars.values()].map(a=>[a.name,a.has,a.pos.x|0,a.pos.z|0,a.alive]),hp:Math.round(g.player.hp),cp:g.mission.cpIndex,cells:m.cells.size,obj:g.hud.el.objText.textContent.slice(0,40)}})()'''
    for n,pg in zip('HAB',P): print(n,pg.evaluate(info))
    # shield from A → shows and blocks for host + B
    A.evaluate('__test.step(2,{shield:true})'); run(3); print('shields H/A/B',[pg.evaluate('__game.shields.length') for pg in P])
    # A kills the nearest puppet
    r=A.evaluate('''(()=>{const g=__game; const e=g.enemies.filter(e=>!e.dead).sort((a,b)=>a.pos.distanceTo(g.player.pos)-b.pos.distanceTo(g.player.pos))[0]; if(!e) return null; window.T=e.netId; g.mp.hitUnit(e,500,false); return [e.netId,e.pos.distanceTo(g.player.pos)|0];})()'''); run(6)
    print('kill',r,'host dead:',H.evaluate(f'(()=>{{const e=__game.enemies.find(e=>e.netId==={r[0] if r else -1}); return e?e.dead:"gone"}})()'),'A kills',A.evaluate('__game.player.kills'))
    # grenade / explosion seen by the others
    for pg in (H,B): pg.evaluate('(()=>{window.EX=0; const f=__game.fx,o=f.explosion.bind(f); f.explosion=p=>{EX++;o(p)};})()')
    A.evaluate('(()=>{const g=__game,p=g.player.pos.clone(); p.x+=20; g.mp.noteBoom(p);})()'); run(5); print('boom seen H/B', H.evaluate('EX'),B.evaluate('EX'))
    # death + respawn
    A.evaluate('(()=>{const p=__game.player;p.protectT=0;p.damage(9999,p.pos.clone(),__game);})()'); run(3); print('A dead; host sees', H.evaluate('[...__game.mp.avatars.values()].map(a=>[a.name,a.alive])')); run(32); print('A after 6 s', A.evaluate('[__game.player.alive,Math.round(__game.player.hp),__game.state]'))
    # pause must not freeze a player forever
    B.evaluate('(()=>{__game.pause&&__game.pause();})()'); run(3); print('B paused', B.evaluate('[__game.state,!!__game.menuOpen]')); B.evaluate('(()=>{__game.resume&&__game.resume();})()')
    # late joiner
    L=page(m,'L'); L.click('#btnMp'); L.fill('#lbName','늦은친구'); L.fill('#lbCode',code); L.click('#lbJoin'); L.wait_for_timeout(1500); print('late', L.evaluate('[__game.state, __game.mp&&__game.mp.role]')); P=[H,A,B,L]; L.evaluate('(()=>{const b=document.querySelector("#briefing button, #brSkip"); if(b) b.click();})()'); place(L,'p.pos.set(c[0]-4,0,c[1]);'); run(8); print('L', L.evaluate(info)); print('H avatars', H.evaluate('__game.mp.avatars.size'))
    # progress: two checkpoints, host follows
    place(A,'const q=g.mission.CPS[1]; p.pos.set(q[0],0,q[1]);'); run(14); print('cp H/A/B', [pg.evaluate('__game.mission.cpIndex') for pg in P])
    for n,pg in zip('HABL',P): shot(pg,f'mp{mp}_{n}')
    A.evaluate('0'); H.screenshot(path=f'shots/mp{mp}_Hui.jpg',type='jpeg',quality=70); A.evaluate('__game.render()'); A.screenshot(path=f'shots/mp{mp}_Aui.jpg',type='jpeg',quality=70)
    bid=B.evaluate('__game.mp.id'); B.close(); H.evaluate(f'__game.mp.net.remove(__game.mp.base+"/players/{bid}")'); P=[H,A,L]; run(6); print('B left → H avatars', H.evaluate('__game.mp.avatars.size'))
    H.evaluate('__game.mp.net.remove(__game.mp.base+"/state")'); H.wait_for_timeout(200); H.close(); P=[A,L]; run(3); print('grace', A.evaluate('__game.mp.lostT')); run(90); print('host closed: A', A.evaluate('[__game.mp.lostT|0,__game.mp.ended||false]'))
    print('ERR',ERR[:6]); b.close()
