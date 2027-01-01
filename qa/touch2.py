# touch2.py PORT WHAT -> fingers in everything that is not on foot. WHAT: seoul (parachute, tank) | incheon (jet, helicopter seat) | camp (flying the helicopter) | host (a room with net=local: host and one player)
import sys, time, os
from playwright.sync_api import sync_playwright
import http.server; http.server.SimpleHTTPRequestHandler.log_message = lambda *a: None
from srv import serve
os.makedirs('shots', exist_ok=True); port = int(sys.argv[1]); what = sys.argv[2]; serve('dev', port); ERR = []; BAD = []; wait = time.sleep
def ok(name, v): print('  ok ' if v else '  BAD', name); (None if v else BAD.append(name))
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=swiftshader']); cx = b.new_context(viewport={'width': 800, 'height': 370}, device_scale_factor=2, has_touch=True, is_mobile=True)
    def page(q):
        g = cx.new_page(); g.set_default_timeout(20000); g.on('pageerror', lambda e: (ERR.append(str(e)[:200]), print('PAGEERR', e))); g.goto(f'http://127.0.0.1:{port}/index.html?{q}', timeout=60000); g.wait_for_function('window.__game&&__game.state==="menu"', timeout=120000); return g
    pg = page({'seoul': 'map=4', 'incheon': 'map=6', 'camp': 'map=5', 'host': 'map=5'}[what] + '&net=local'); c = cx.new_cdp_session(pg); F = {}; J = pg.evaluate
    def send(t): c.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in F.items()]})
    def dn(i, x, y): F[i] = (x, y); send('touchStart')
    def up(i): F.pop(i); send('touchEnd')
    def drag(i, x, y, n=5):
        a = F[i]
        for k in range(1, n + 1): F[i] = (a[0] + (x - a[0]) * k / n, a[1] + (y - a[1]) * k / n); send('touchMove'); wait(.03)
    def key(name): return J('n=>{const e=[...document.querySelectorAll(".tcb.show")].find(e=>n==="fire"?e.classList.contains("fire"):e.textContent===n); if(!e) return null; const r=e.getBoundingClientRect(); return [r.x+r.width/2,r.y+r.height/2]}', name)
    def hold(name, s, i=5):
        m = key(name); ok('button ' + name, bool(m))
        if m: dn(i, *m); wait(s); up(i); wait(.35)
    def names(): return J('[...document.querySelectorAll(".tcb.show span")].map(e=>e.textContent).join(" ")')
    def pic(n):
        try: pg.screenshot(path=f'shots/touch2_{n}.png', timeout=8000)
        except Exception as e: print('  no picture', n)
    def begin(): pg.locator('#btnStart').tap(); pg.wait_for_function('__game.state==="play"',timeout=8000); wait(1.2); print('  film', J('(f=>f?[f.on,f.bad,+f.t.toFixed(1),f.v&&f.v.currentTime]:0)(__game.film)')); m = J('(()=>{const r=document.querySelector("#tcSkip").getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()'); dn(9, *m); up(9); pg.wait_for_function('document.body.classList.contains("tcPlay")'); wait(1); J('()=>{const g=__game,p=g.player;setInterval(()=>{if(!g.mp){p.hp=100;p.protectT=9;}},100)}')
    if what == 'seoul':
        begin(); wait(1); J('()=>{const I=__game.intro; if(I.cine&&I.cine.on) I.cine.stop(); if(I.stage==="plane") I.jump();}'); wait(1); print('  mode', J('__game.intro.stage'), '|', names()); pic('fall')
        m = J('[...document.querySelectorAll("#wpnPick .w")].map(e=>{const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})[1]'); dn(1, *m); up(1); wait(.3); ok('weapon chosen by finger', J('__game.intro.choice') == 'k13'); hold('낙하산', .1); ok('parachute', J('__game.intro.stage') == 'chute' or J('__game.intro.chuteOpen')); wait(.5); pic('chute')
        J('()=>{const g=__game;g.intro.skip();const v=g.vehicles.find(v=>v.team==="ally"&&!v.dead&&v.kind!=="core"&&v.gun!=="mg"); if(!v.active)v.activate(); window.V=v; const p=g.player; p.pos.copy(v.pos).x+=3; p.y=p.pos.y=g.heightAt(p.pos.x,p.pos.z)}'); wait(.8); pic('neartank'); print('  prompt:', J('document.getElementById("pickPrompt").innerText')); ok('action button lights up', J('[...document.querySelectorAll(".tcb.hot")].some(e=>e.textContent==="행동")')); hold('행동', .1); wait(.6); ok('in the tank', J('!!__game.player.inVehicle')); print('  ', names())
        a = J('[__game.player.inVehicle.vel,__game.player.yaw]'); dn(1, 100, 280); drag(1, 100, 230); wait(1); ok('tank drives', J('__game.player.inVehicle.vel') > 1); dn(2, 480, 150); drag(2, 560, 150); wait(.2); ok('turret turns', abs(J('__game.player.yaw') - a[1]) > .1); up(2); up(1); hold('조준', .1); wait(.4); ok('gun sight', J('__game.player.tankZoom') > .5); pic('tank'); hold('fire', .15); ok('main gun', J('__game.player.tankCd') > 0); hold('내리기', .1); ok('out of the tank', J('!__game.player.inVehicle'))
    if what == 'incheon':
        begin(); print('  objective:', J('document.getElementById("objText").innerText')); J('()=>{const g=__game,p=g.player; g.jet.reset(); p.enterJet(g.jet)}'); wait(.5); print('  ', names()); y0 = J('__game.jet.pos.y'); dn(1, 100, 280); drag(1, 100, 230); wait(1.2); ok('throttle', J('__game.jet.thr') > .3); up(1)
        J('()=>{const j=__game.jet;j.onGround=false;j.pos.y=160;j.speed=90;j.thr=.8}'); wait(.2); dn(2, 420, 180); drag(2, 484, 180); wait(.4); r = J('__game.jet.readInput(Object.assign({},__game.lastInp)).roll'); ok(f'held finger keeps rolling {r}', r > .8); pic('jet'); up(2); wait(.2); ok('let go = straight', abs(J('__game.jet.readInput(Object.assign({},__game.lastInp)).roll')) < .05); n = J('__game.jet.nBomb'); hold('폭탄', .1); ok('bomb', J('__game.jet.nBomb') == n - 1); n = J('__game.jet.ammo'); hold('fire', .4); ok('cannon', J('__game.jet.ammo') < n); hold('내리기', .1); wait(.4); ok('ejected', J('!__game.player.inJet')); print('  ', names()); pic('eject')
        J('()=>{const g=__game;g.intro.skip();g.setNvg(false);g.mission.board(g.player,"heli")}'); wait(1); print('  seat:', names()); pic('ride'); ok('view button in the helicopter', bool(key('시점')))
    if what == 'camp':
        begin(); J('()=>{const g=__game;g.daze=0;const h=g.heli||g.mission.fly; window.H=h; if(h){h.root.visible=true;g.player.enterJet(h);}}'); wait(.5); has = J('!!window.H'); print('  helicopter', has, names())
        if not has: J('()=>{const g=__game,M=g.mission; M.hold=0; M.setPhase(1); M.heliT=2; }'); pg.wait_for_function('__game.mission.phase===2'); J('()=>{const M=__game.mission; if(M.heliObj) M.extract(); }'); wait(1); print('  after extract', names(), J('!!__game.player.inJet'))
        if J('!!__game.player.inJet'):
            J('__game.player.inJet.rearm=-99'); n = J('__game.player.inJet.nBomb'); hold('로켓', .1); ok('rocket', J('__game.player.inJet.nBomb') == n - 1); n = J('__game.player.inJet.ammo'); hold('fire', .4); ok('machine gun', J('__game.player.inJet.ammo') < n)
            y = J('__game.player.inJet.pos.y'); hold('상승', 1.5); y1 = J('__game.player.inJet.pos.y'); ok(f'up {y1-y:.1f} m', y1 - y > 2); dn(1, 100, 280); drag(1, 100, 230); wait(1); v = J('[__game.player.inJet.speed,__game.state]'); ok(f'forward {v}', v[0] > 3); pic('heli'); up(1);
    if what == 'host':
        pg.locator('#btnMp').tap(); wait(.5); pg.locator('#lbName').fill('host m'); ok('M in the name does not switch', J('document.body.classList.contains("touch")')); pg.locator('#lbCreate').tap(); wait(1); code = J('document.querySelector("#lobby .code").textContent'); pic('room')
        p2 = page('map=5&net=local'); p2.locator('#btnMp').tap(); wait(.4); p2.locator('#lbName').fill('kim'); p2.locator('#lbCode').fill(code); p2.locator('#lbJoin').tap(); wait(1); pg.bring_to_front(); wait(.5); pg.locator('#lbStart').tap(); wait(1.5); p2.bring_to_front(); wait(1); p2.locator('#tcSkip').tap(); wait(1); wait(2); p2.screenshot(path='shots/touch2_client.png'); ok('player in the room has buttons', p2.evaluate('document.querySelectorAll(".tcb.show").length') > 8); pg.bring_to_front(); wait(1.5); print('  host:', names()); y = J('__game.mp.cp.y'); hold('상승', .6); ok('host goes up', J('__game.mp.cp.y') > y + 3); hold('다음 사람', .1); ok('host follows', J('!!__game.mp.followId')); wait(.5); pic('host'); print('  text:', J('document.getElementById("objText").innerText'))
    if what != 'host': print('  cost of the buttons per picture (ms):', J('import("data:text/javascript,").then(()=>{const t=performance.now(); for(let i=0;i<20000;i++) __game.touchUpdate(); return +((performance.now()-t)/20000).toFixed(4)})'))
    b.close()
print('BAD', BAD); print('ERR', ERR)
