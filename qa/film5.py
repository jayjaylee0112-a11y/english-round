import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from lib import *
port=int(sys.argv[1]); X=dict(channel='chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
J='''(()=>{const g=__game,M=g.mission,v=g.film.v;return [g.state,g.film.on,+(v.currentTime||0).toFixed(1),v.duration|0,v.muted,g.enemies.filter(e=>!e.dead).length,g.allies.filter(e=>!e.dead).length,+M.t.toFixed(1),getComputedStyle(document.getElementById('hud')).visibility,document.getElementById('banner').textContent.slice(0,40)]})()'''
with sync_playwright() as p:
    serve('dev',port); b=p.chromium.launch(**X); ctx=b.new_context(viewport={'width':960,'height':540}); ctx.add_init_script("localStorage.setItem('rokSettings', JSON.stringify({quality:'low'}))")
    def page(n,q=''):
        pg=ctx.new_page(); hook(pg,n); pg.goto(f'http://localhost:{port}/index.html?test&cine&map=5{q}'); pg.wait_for_function('window.__test && __test.ready()',timeout=300000); return pg
    S=page('S'); S.evaluate('__test.start()')
    for k in range(6): S.evaluate('__test.step(3)'); S.wait_for_timeout(700); print('solo',S.evaluate(J))
    S.screenshot(path='shots/film_in.jpg',type='jpeg'); S.evaluate('__game.film.v.currentTime=135.9'); S.wait_for_timeout(250); S.evaluate('__test.step(1)'); S.screenshot(path='shots/j0.jpg',type='jpeg'); S.wait_for_timeout(900); S.evaluate('__test.step(2);__game.render()'); S.screenshot(path='shots/j1.jpg',type='jpeg'); S.evaluate('__test.step(26);__game.render()'); S.screenshot(path='shots/j2.jpg',type='jpeg'); S.evaluate('__test.step(45);__game.render()'); S.screenshot(path='shots/j3.jpg',type='jpeg'); S.evaluate('__test.step(3)'); print('end',S.evaluate(J)); S.evaluate('__test.step(40);__game.render()'); S.screenshot(path='shots/film_after.jpg',type='jpeg'); print('play',S.evaluate(J),S.evaluate('__game.mission.squad.map(e=>e.name)'))
    S.evaluate('__game.resetLevel();__test.start();__test.step(5)'); print('again',S.evaluate(J)); 
    # the range seen in the real game, low quality
    S.evaluate("(()=>{const p=__game.player;p.pos.set(24,0,-103);p.yaw=0.05;p.pitch=-0.03;for(let i=0;i<70;i++){p.hp=100;__test.step(1)};p.pos.set(24,0,-103);p.yaw=0.05;__test.step(1);__game.render()})()"); S.screenshot(path='shots/film_range.jpg',type='jpeg'); S.close()
    # a missing file must not stop the game
    c2=b.new_context(); c2.route('**/camp_opening.mp4',lambda r:r.fulfill(status=404)); B=c2.new_page(); B.goto(f'http://localhost:{port}/index.html?test&cine&map=5'); B.wait_for_function('window.__test && __test.ready()',timeout=300000); B.evaluate('__test.start();__test.step(5)'); print('missing',B.evaluate(J)); c2.close()
    H=page('H','&net=local'); A=page('A','&net=local'); C=page('C','&net=local'); H.click('#btnMp'); H.fill('#lbName','T'); H.click('#lbCreate'); H.wait_for_selector('.code'); code=H.inner_text('.code')
    for q,n in ((A,'S1'),(C,'S2')): q.click('#btnMp'); q.fill('#lbName',n); q.fill('#lbCode',code); q.click('#lbJoin'); q.wait_for_selector('.code')
    H.wait_for_timeout(500); H.click('#lbStart'); H.wait_for_timeout(900)
    def go(n):
        for _ in range(n):
            for q in (H,A,C): q.evaluate('__test.step(10)')
            H.wait_for_timeout(60)
    go(8); print('H',H.evaluate(J)); print('A',A.evaluate(J)); A.evaluate('__game.film.stop()'); go(8); print('A skipped: H',H.evaluate(J),'A',A.evaluate(J)); C.evaluate('__game.film.stop()'); go(12); print('all: H',H.evaluate(J),'C',C.evaluate(J)); go(20); print('later H',H.evaluate(J),'C',C.evaluate(J))
    go(60); print('sq',A.evaluate("[document.getElementById('squadHp').innerText.replace(/\\n+/g,' '),__game.allies.map(e=>e.side).join(),__game.mission.hold,JSON.stringify(__game.mission.sq),__game.enemies.length]"),'H',H.evaluate("[__game.mission.hold|0,__game.enemies.filter(e=>!e.dead).length,JSON.stringify(__game.mission.metaExtra())]")); A.evaluate('__game.render()'); A.screenshot(path='shots/j4.jpg',type='jpeg'); print('ERR',ERR[:5]); b.close()
