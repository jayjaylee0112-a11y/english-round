import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from lib import *
P=int(sys.argv[1])
with sync_playwright() as p:
    b,pg=boot(p,P,'&map=5',root='dev',size=(960,540)); pg.evaluate("__game.start();__game.player.protectT=1e9"); st=lambda n:pg.evaluate(f"__test.step({n})")
    pg.evaluate("__game.mission.hold=0.03"); st(5); last=None; 
    for k in range(230):
        st(15)
        if k==60: pg.evaluate("(()=>{const p=__game.player;p.pos.set(60,0,-80);p.y=p.pos.y=__game.heightAt(60,-80)})()")
        w=pg.evaluate("(()=>{const m=__game.mission,W=m.wv;return W?[W.n,W.on,W.left,Math.ceil(W.t),__game.enemies.filter(e=>!e.dead).length,m.phase,document.getElementById('waveLine').textContent,__game.player.hp|0]:null})()")
        if w and (w[:2]!=last or k%18==0): print(k*.5,w); 
        if w and w[:2]!=last and w[1]: st(60); pg.evaluate("__game.render()"); shot(pg,f'wv{w[0]}')
        last=w and w[:2]
        if w and w[1] and w[3]<70: pg.evaluate("(()=>{for(const e of __game.enemies)if(e.wvn&&!e.dead&&Math.random()<.06)e.damage(999,e.pos,__game)})()")
        pg.evaluate("__game.player.hp=100")
    print(pg.evaluate("document.getElementById('squadHp').innerText")); print('ERR',ERR[:4]); b.close()
    for m in(4,6):
        b,pg=boot(p,P+m,f'&map={m}',root='dev',size=(960,540)); pg.evaluate(LAND if m==4 else "__game.start()"); pg.evaluate("__game.start&&__game.state!='play'&&__game.start()"); pg.evaluate("__test.step(40)"); pg.evaluate("__game.mission.buddies[1].damage(9999,__game.player.pos,__game)"); pg.evaluate("__test.step(12)"); pg.evaluate("__game.render()"); print(m,pg.evaluate("document.getElementById('squadHp').innerText")); pg.screenshot(path=f'shots/sq{m}.jpg',type='jpeg'); print('ERR',ERR[:4]); b.close()
