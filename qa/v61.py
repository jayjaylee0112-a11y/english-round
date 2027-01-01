# version 61: the first page with CLASH and ORIGIN, the song, the room over the living menu scene.   python qa/run.py qa/v61.py PORT
from lib import *
port=int(sys.argv[1]); BAD=[]; serve('dev',port); U=f'http://localhost:{port}/index.html?net=local'
def ok(n,c,x=''): print('  ok ' if c else ' BAD ',n,x); c or BAD.append(n)
with sync_playwright() as p:
    b=p.chromium.launch(args=[]); c=b.new_context(viewport={'width':1366,'height':768}); pg=c.new_page(); hook(pg); J=pg.evaluate
    pg.add_init_script("if(!localStorage.rokSettings)localStorage.setItem('rokSettings', JSON.stringify({quality:'low'}));window.AU=[];const A0=Audio;window.Audio=function(){const a=new A0();AU.push(a);return a}")
    ready=lambda m: pg.wait_for_function(f'window.__game&&__game.map==={m}&&__game.state==="menu"',timeout=60000)
    pg.goto(U); ready(5); ok('first page, chapter 0 behind it',J("document.body.classList.contains('home')"))
    pg.click('#home button[data-mode=origin]'); ok('ORIGIN: four cards, Pyongyang is locked',J("[document.querySelectorAll('#mapPick a').length,document.querySelector('#mapPick .lock').innerText.includes('평양 침투'),document.body.classList.contains('home')]")==[3,True,False])
    pg.wait_for_timeout(1500); ok('the song plays',J("!AU[0].paused&&AU[0].currentTime>0.3"))
    pg.click('#btnMp'); a=J('__game.menu3.t'); pg.wait_for_timeout(700); ok('room: the scene behind it is alive, the song goes on',J('__game.menu3.t')!=a and not J('AU[0].paused'))
    pg.fill('#lbName','host'); pg.click('#lbCreate'); pg.wait_for_selector('#lobby .code'); g=c.new_page(); hook(g,'g'); g.goto(U+'&map=5&test'); g.wait_for_function('window.__test&&__test.ready()',timeout=60000); g.click('#btnMp'); g.fill('#lbName','민수'); g.fill('#lbCode',pg.inner_text('#lobby .code')); g.click('#lbJoin'); pg.wait_for_timeout(1200); ok('somebody has come',J("document.getElementById('lbStory').innerText").find('민수')>=0); g.close()
    pg.goto(U+'&map=6'); ready(6); ok('with a number in the address: no first page',not J("document.body.classList.contains('home')")); pg.click('#mModes button[data-mode=clash]'); ready(7); ok('CLASH: one map, two to come',J("[document.querySelectorAll('#mapPick a').length,document.querySelectorAll('#mapPick .lock').length,document.querySelector('#mapPick a .ti').textContent]")==[1,2,'디에이치 자이 개포'])
    pg.click('#mapPick a.on'); pg.click('#mModes button[data-mode=origin]'); ready(6); ok('back to the last mission of ORIGIN',True)
    pg.click('#mNav button[data-p=rec]'); ok('records in two groups',J("document.getElementById('p-rec').innerText").count('ORIGIN')==1); pg.click('#pClose')
    pg.click('#btnStart'); pg.wait_for_function('__game.state==="play"',timeout=20000); pg.wait_for_timeout(1500); ok('no song in the mission',J('AU.every(a=>a.paused)')); b.close()
print('BAD',BAD); print('ERR',ERR)
