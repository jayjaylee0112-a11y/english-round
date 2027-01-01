# touch.py PORT [W H MAP] -> plays with fingers (real touch events) in a phone-sized Chrome: menu, film skip, stick, look, every button, bag, pause, ON/OFF. Pictures in shots/
import sys, time, os
from playwright.sync_api import sync_playwright
from srv import serve
os.makedirs('shots', exist_ok=True)
port = int(sys.argv[1]); W = int(sys.argv[2]) if len(sys.argv) > 2 else 844; H = int(sys.argv[3]) if len(sys.argv) > 3 else 390; mp = int(sys.argv[4]) if len(sys.argv) > 4 else 5
import http.server; http.server.SimpleHTTPRequestHandler.log_message = lambda *a: None
serve('dev', port); ERR = []; BAD = []
def ok(name, v): print('  ok ' if v else '  BAD', name); (None if v else BAD.append(name))
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=swiftshader'])
    cx = b.new_context(viewport={'width': W, 'height': H}, device_scale_factor=2, has_touch=True, is_mobile=True, user_agent='Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36')
    pg = cx.new_page(); pg.on('pageerror', lambda e: (ERR.append(str(e)[:200]), print('PAGEERR', e))); pg.set_default_timeout(20000); pg.set_default_navigation_timeout(60000); c = cx.new_cdp_session(pg)
    F = {}
    def send(t): c.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in F.items()]})
    def dn(i, x, y): F[i] = (x, y); send('touchStart')
    def mv(i, x, y): F[i] = (x, y); send('touchMove')
    def up(i): F.pop(i); send('touchEnd')
    J = pg.evaluate; wait = lambda s: time.sleep(s)
    def mid(sel, n=0): return J('([s,n])=>{const e=[...document.querySelectorAll(s)].filter(e=>e.offsetWidth)[n]; if(!e) return null; const r=e.getBoundingClientRect(); return [r.x+r.width/2,r.y+r.height/2]}', [sel, n])
    def tap(sel, n=0, i=7):
        m = mid(sel, n); ok('there: ' + sel, bool(m))
        if m: dn(i, *m); up(i); wait(.45)
    def key(name): return J('n=>{const e=[...document.querySelectorAll(".tcb.show")].find(e=>e.textContent===n); if(!e) return null; const r=e.getBoundingClientRect(); return [r.x+r.width/2,r.y+r.height/2]}', name)
    def press(name, i=7):
        m = key(name); ok('button ' + name, bool(m))
        if m: dn(i, *m); up(i); wait(.45)
    pic = lambda n: pg.screenshot(path=f'shots/touch_{W}_{mp}_{n}.png')
    pg.goto(f'http://127.0.0.1:{port}/index.html?map={mp}'); pg.wait_for_function('window.__game&&__game.state==="menu"', timeout=120000)
    ok('on by itself on a phone', J('document.body.classList.contains("touch")')); pic('menu')
    pg.locator('#btnStart').tap(); pg.wait_for_function('__game.state==="play"',timeout=8000); wait(1.5); pic('film')
    if mp == 7:   # no film: out of the sky, parachute button, then on foot
        press('낙하!'); ok('jumps out of the helicopter', J('__game.intro.stage') == 'fall'); wait(.5); press('낙하산'); ok('parachute opens', J('__game.intro.stage') == 'chute'); pic('chute'); J('()=>{const g=__game;for(let i=0;i<300&&g.intro.active;i++)__test.step(30);const p=g.player;const c=g.waste.cars.find(c=>Math.hypot(c[0],c[1])<330&&!g.vehicles.some(v=>Math.hypot(v.pos.x-c[0],v.pos.z-c[1])<30));p.pos.set(c[0],0,c[1]);p.y=p.pos.y=g.heightAt(c[0],c[1]);p.yaw=c[2];for(const e of g.enemies)e.cfg.damage=0;p.pitch=0;p.inv[1]={type:"m4",mag:30,reserve:120};p.cur=1;p.loadCur();g.mission.refresh(true)}')
    else: tap('#tcSkip'); wait(3.5)
    if mp == 4: J('''(()=>{const g=__game; g.intro.skip(); const p=g.player; p.pos.set(-195,0,-318); p.y=p.pos.y=g.heightAt(-195,-318); p.inv[1]={type:'m4',mag:30,reserve:120}; p.cur=1; p.loadCur(); p.yaw=0; g.chunks.update(-195,-318,true);})()''')
    J('()=>{const g=__game,p=g.player; g.daze=0; g.settings.aimAssist=false; /* it pulls the view towards the enemies, the turning checks need the finger alone */ setInterval(()=>{p.hp=100;p.protectT=9},100)}'); wait(1); pic('play')
    G = '(()=>{const p=__game.player;return [p.pos.x,p.pos.z,p.yaw,p.pitch,p.mag,p.sprint,p.speed2d]})()'
    a = J(G); dn(1, 100, H - 90); mv(1, 100, H - 135); wait(1.2); m = J(G); ok('stick walks', abs(m[0]-a[0])+abs(m[1]-a[1]) > .5 and not m[5])
    mv(1, 100, H - 190); wait(.8); m = J(G); ok('far forward runs', m[5]); y0 = m[2]
    dn(2, W * .6, H * .5)
    for k in range(8): mv(2, W * .6 + k * 14, H * .5); wait(.05)
    wait(.3); m = J(G); ok(f'second finger looks while running {m[2]-y0:.2f} {m[5]}', abs(m[2] - y0) > .2 and m[5]); pic('run'); up(2); up(1); wait(.6); ok('stops when let go', J(G)[6] < 1)
    f = mid('.tcb.fire', 0); m = J(G); dn(3, *f); wait(.9); n = J(G); ok('fire button shoots', n[4] < m[4]); y0 = n[2]
    for k in range(6): mv(3, f[0] - k * 12, f[1]); wait(.05)
    wait(.3); ok('and turns while shooting', abs(J(G)[2] - y0) > .1); pic('fire'); up(3); wait(.5); m = J(G); wait(.6); ok('fire stops', J(G)[4] == m[4])
    press('장전'); ok('reload', J('__game.player.reloading>0||__game.player.mag===__game.player.wdef.mag')); wait(2.8)
    press('조준'); ok('aim on', J('__game.player.ads')); pic('ads'); press('조준'); ok('aim off', not J('__game.player.ads'))
    press('앉기'); ok('crouch', J('__game.player.crouch')); press('앉기'); ok('stand', not J('__game.player.crouch'))
    J('()=>{const p=__game.player;p.yaw+=Math.PI}'); wait(.2); s = J('__game.player.shields'); press('방패'); ok('shield', J('__game.player.shields') == s - 1); J('__game.player.grenades=2'); wait(.2); s = J('__game.player.grenades'); press('수류탄'); g1 = J('[__game.player.grenades,__game.player.reloading,__game.player.grenadeCd]'); ok(f'grenade {s} {g1}', g1[0] == s - 1)
    m = key('점프'); dn(7, *m); up(7); hi = 0
    for k in range(8): hi = max(hi, J('__game.player.airborne?1:0')); wait(.05)
    ok('short tap jumps', hi); wait(.6)
    if mp == 7:
        ok('no useless buttons', not key('야투경') and not key('공중')); J('__game.mission.bag.speed=__game.mission.bag.glow=1'); wait(.4); tap('.brP', 1); tap('.brP', 2); ok('potion buttons', J('__game.mission.fx.speed') > 20 and J('__game.mission.fx.glow') > 20); tap('#brMap'); ok('map opens', J('document.getElementById("br").className') == 'big'); pic('map'); tap('#brMap'); ok('map closes', J('document.getElementById("br").className') == '')
    else: press('야투경'); ok('night vision', J('__game.nvg')); pic('nvg'); press('야투경'); ok('night vision off', not J('__game.nvg'))
    J('()=>{const p=__game.player;p.saveCur();p.inv[3]={type:"ak",mag:30,reserve:60}}'); wait(.3); tap('#hotbar .hs:not(.empty)', J('__game.player.inv.slice(0,3).filter(Boolean).length')); ok('weapon slot', J('__game.player.cur') == 3); ok('AK sight button', bool(key('배율')))
    tap('#tcTop button', 0); ok('bag', J('__game.hud.invOpen')); pic('bag'); m = mid('#invGrid .ic', 0); dn(7, *m); up(7); wait(.4); ok('choose in the bag', J('__game.player.cur') == 0); tap('#tcBag .x'); ok('bag closed', not J('__game.hud.invOpen'))
    if mp != 7: J('__game.strike.n=14'); wait(.3); press('공중'); print('  air strike left', J('__game.strike.n'))
    tap('#tcTop button', 1); ok('pause', J('__game.state') == 'pause'); pic('pause'); pg.locator('#pause .tcToggle').tap(); wait(.2); ok('switched off', not J('document.body.classList.contains("touch")')); pg.locator('#btnResume').tap(); wait(.6); pic('off'); ok('switch back on', bool(mid('#tcMini'))); print('  under the finger', J('([x,y])=>{const e=document.elementFromPoint(x,y);return [e&&(e.id||e.tagName),x,y,innerWidth,innerHeight,!!document.fullscreenElement,visualViewport.scale,visualViewport.offsetLeft]}', mid('#tcMini'))); tap('#tcMini'); wait(.3); ok('on again', J('document.body.classList.contains("tcPlay")'))
    pg.keyboard.press('m'); wait(.3); ok('M key off', not J('document.body.classList.contains("touch")')); pg.keyboard.press('m'); wait(.3)
    pg.set_viewport_size({'width': H, 'height': W}); wait(.6); ok('upright: asks to turn', J('getComputedStyle(document.getElementById("tcTurn")).display') == 'flex'); pic('turn'); pg.set_viewport_size({'width': W, 'height': H}); wait(.5)
    print('fps', J('document.getElementById("fps").textContent'), 'ratio', round(J('__game.ratio'), 2), 'canvas', J('[document.querySelector("#game canvas").width,document.querySelector("#game canvas").height]'))
    b.close()
print('BAD', BAD); print('ERR', ERR)
