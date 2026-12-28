import sys,time; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from lib import *
port=int(sys.argv[1])
with sync_playwright() as p:
    serve('dev',port); b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']); ctx=b.new_context(viewport={'width':640,'height':360}); ctx.add_init_script("localStorage.setItem('rokSettings', JSON.stringify({quality:'low'}))")
    def page(n):
        pg=ctx.new_page(); hook(pg,n); pg.goto(f'http://localhost:{port}/index.html?test&net=local&map=6'); pg.wait_for_function('window.__test && __test.ready()', timeout=300000); return pg
    H,A,B=page('H'),page('A'),page('B'); H.click('#btnMp'); H.fill('#lbName','선생님'); H.click('#lbCreate'); H.wait_for_selector('.code'); code=H.inner_text('.code')
    for pg,n in ((A,'민수'),(B,'지훈')): pg.click('#btnMp'); pg.fill('#lbName',n); pg.fill('#lbCode',code); pg.click('#lbJoin'); pg.wait_for_selector('.code')
    H.wait_for_timeout(500); print('lobby', H.inner_text('.lc').replace('\n',' | ')[:400]); H.click('#lbStart'); H.wait_for_timeout(1500); P=[H,A,B]
    for pg in P: pg.evaluate('(()=>{const b=document.querySelector("#briefing button, #brSkip"); if(b) b.click();})()')
    H.wait_for_timeout(800)
    def run(n,k=6):
        for _ in range(n):
            for pg in P: pg.evaluate(f'(()=>{{const p=__game.player; if(p.alive&&!__game.mp.isHost)p.hp=100; __test.step({k})}})()')
            H.wait_for_timeout(25)
    info='''(()=>{const g=__game,m=g.mp,M=g.mission,p=g.player; return [m.role,g.state,'ct',+M.craft.t.toFixed(1),'ht',+M.ht.toFixed(1),'sail',+(M.sailT||0).toFixed(0),p.pos.toArray().map(v=>v|0).join(),p.aboard&&p.aboard.kind,p.alive,'nk',g.enemies.filter(e=>!e.dead).length,'rok',g.allies.filter(e=>!e.dead).length,'cp',M.cpIndex,M.lane,[...m.avatars.values()].map(a=>a.name+':'+(a.pos.x|0)+','+(a.pos.y|0)+','+(a.pos.z|0)).join(' '),g.hud.el.objText.textContent.slice(0,50),M.phase]})()'''
    run(4); [print(pg.evaluate(info)) for pg in P]
    B.evaluate("(()=>{const p=__game.player;p.pos.set(-1284,0,-72);p.y=p.pos.y=16;})()")
    for k in range(9):
        run(25,8); print('---',k); [print(pg.evaluate(info)) for pg in P]
        if k==4: A.evaluate('__game.render()'); A.screenshot(path='shots/mp6_A.jpg',type='jpeg',quality=75); B.evaluate('__game.render()'); B.screenshot(path='shots/mp6_B.jpg',type='jpeg',quality=75); H.evaluate('__game.render()'); H.screenshot(path='shots/mp6_H.jpg',type='jpeg',quality=75)
    print('buddies',H.evaluate("__game.mission.buddies.map(e=>[e.pos.x|0,e.pos.z|0,e.hp|0,e.dead])"))
    A.evaluate('(()=>{const p=__game.player;p.protectT=0;p.damage(9999,p.pos.clone(),__game);})()'); run(36); print('A respawn',A.evaluate(info))
    # finish: both go to the terminal, host's cores fall
    for pg in (A,B): pg.evaluate("(()=>{const p=__game.player;p.aboard=null;p.pos.set(2,0,8);p.y=p.pos.y=3.2;})()")
    run(4); A.evaluate("(()=>{const g=__game,f=g.mission.factories.find(f=>f.main); for(let i=0;i<40;i++) f.core.damage(60,g,true);})()"); run(8); print('locked → phase',H.evaluate('__game.mission.phase')); H.evaluate('__game.mission.radar=true'); run(4); A.evaluate("(()=>{const g=__game,f=g.mission.factories.find(f=>f.main); for(let i=0;i<40;i++) f.core.damage(60,g,true);})()"); run(12); [print(pg.evaluate(info)) for pg in P]; run(300,8); [print(pg.evaluate(info)) for pg in P]; H.wait_for_timeout(4500); print([pg.evaluate('[__game.state,document.getElementById("endTitle").textContent]') for pg in P]); print('ERR',ERR[:6]); b.close()
