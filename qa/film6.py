import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from lib import *
port=int(sys.argv[1]); X=dict(channel='chrome',args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'])
J='''(()=>{const g=__game,M=g.mission,F=g.film;return [g.state,F.on,+F.t.toFixed(1),F.aud.playing(),F.shot&&F.shot[0],M.sailT|0,+M.craft.t.toFixed(1),g.allies.filter(e=>!e.dead&&e.root.visible).length,document.body.className,document.getElementById('squadHp')&&document.getElementById('squadHp').innerText.replace(/\\n+/g,' ')]})()'''
with sync_playwright() as p:
    serve('dev',port); b=p.chromium.launch(**X); ctx=b.new_context(viewport={'width':960,'height':540}); ctx.add_init_script("localStorage.setItem('rokSettings', JSON.stringify({quality:'low'}))")
    def page(n,q=''):
        pg=ctx.new_page(); hook(pg,n); pg.goto(f'http://localhost:{port}/index.html?test&cine&map=6{q}'); pg.wait_for_function('window.__test && __test.ready()',timeout=300000); return pg
    S=page('S'); S.evaluate('__test.start()')
    for k in range(5): S.evaluate('__test.step(3)'); S.wait_for_timeout(700); print('solo',S.evaluate(J))
    S.evaluate('__game.film.aud.stop();__game.film.t=47.6')
    for k in range(4): S.evaluate('__test.step(3)'); S.wait_for_timeout(600); print('join',S.evaluate(J))
    S.evaluate('__game.film.t=72'); S.evaluate('__test.step(20)'); print('land',S.evaluate(J)); S.evaluate('__game.pause()'); S.evaluate('__game.state="play"'); S.evaluate('__game.film.t=117.4;__test.step(10)'); print('end',S.evaluate(J)); S.evaluate('__test.step(30)')
    S.evaluate('__game.resetLevel();__test.start();__test.step(5)'); print('again',S.evaluate(J)); S.evaluate("__game.mission.board(__game.player,'craft')"); S.evaluate('__test.step(60)'); print('sail',S.evaluate(J)); S.close()
    # skip while the people are not made yet, and in the middle of a 3D picture
    for t in (3,85):
        S=page('K'); S.evaluate('__test.start()'); S.evaluate(f'__game.film.t={t};__test.step(8);__game.film.stop();__test.step(20)'); print('skip',t,S.evaluate(J)); S.close()
    H=page('H','&net=local'); A=page('A','&net=local'); C=page('C','&net=local'); H.click('#btnMp'); H.fill('#lbName','T'); H.click('#lbCreate'); H.wait_for_selector('.code'); code=H.inner_text('.code')
    for q,n in ((A,'S1'),(C,'S2')): q.click('#btnMp'); q.fill('#lbName',n); q.fill('#lbCode',code); q.click('#lbJoin'); q.wait_for_selector('.code')
    H.wait_for_timeout(500); H.click('#lbStart'); H.wait_for_timeout(900)
    def go(n):
        for _ in range(n):
            for q in (H,A,C): q.evaluate('__test.step(10)')
            H.wait_for_timeout(60)
    go(6); print('H',H.evaluate(J)); print('A',A.evaluate(J)); A.evaluate('__game.film.stop()'); go(8); print('A skipped: H',H.evaluate(J)); print('A',A.evaluate(J)); C.evaluate('__game.film.stop()'); go(14); print('all: H',H.evaluate(J)); print('C',C.evaluate(J)); go(30); print('later H',H.evaluate(J)); print('A',A.evaluate(J)); print('ERR',ERR[:5]); b.close()
