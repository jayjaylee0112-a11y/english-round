# python qa/play.py PORT MAP SKILL MAXSEC [LANE: craft|heli] -> a bot plays the real map from the start to the end; per checkpoint: seconds, deaths, damage taken per minute, kills
# SKILL: aim error in radians (0.045 = beginner, 0.02 = good). It sees somebody, needs 0.45 s, turns at a human speed, fires in bursts, crouches in a fight, walks the yellow arrows otherwise.
import sys, json, time, threading, http.server, socketserver
from playwright.sync_api import sync_playwright
root, port, mp, skill, maxs = 'dev', int(sys.argv[1]), int(sys.argv[2]), float(sys.argv[3]), int(sys.argv[4]); lane = sys.argv[5] if len(sys.argv) > 5 else 'craft'
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=root, **k)
    def log_message(s, *a): pass
srv = socketserver.ThreadingTCPServer(('127.0.0.1', port), Q); threading.Thread(target=srv.serve_forever, daemon=True).start()
LAND = '''(()=>{const g=__game; g.intro&&g.intro.skip(); const p=g.player; p.pos.set(-195,0,-318); p.y=p.pos.y=g.heightAt(-195,-318); p.inv[1]={type:'m4',mag:30,reserve:120}; p.cur=1; p.loadCur(); p.yaw=0; g.chunks.update(-195,-318,true);})()'''
BOT = r'''(SK)=>{const g=__game,p=g.player,M=g.mission; const D=window.D={cp:{},t:0,log:[]}; const K=()=>{const k=(g.map===5?'ph'+M.phase+(M.hold>0?'hold':'')+'/':(g.map===6&&M.lane==='B'?'B'+M.bIndex+'/':''))+M.cpIndex; return D.cp[k]=D.cp[k]||{s:0,deaths:0,bullet:0,blast:0,kills:0,near:0,low:0,tp:0,zip:0}};
 const od=p.damage.bind(p); p.damage=(n,...a)=>{const h=p.hp; od(n,...a); const l=h-Math.max(0,p.hp); if(l>0){const c=K(); if(n>=16){c.blast+=l; const s=(new Error().stack||'').split('\n').slice(2,5).map(x=>(x.match(/at (?:new )?([\w.<>$]+)/)||[0,'?'])[1]).join('<'); D.src=D.src||{}; const q=D.src[s]=D.src[s]||{n:0,l:0,raw:0}; q.n++;q.l+=Math.round(l);q.raw=Math.max(q.raw,Math.round(n));} else c.bullet+=l;}};
 const pd=g.onPlayerDeath.bind(g); g.onPlayerDeath=()=>{K().deaths++; D.log.push(Math.round(D.t)+'s cp'+M.cpIndex+' @'+(p.pos.x|0)+','+(p.pos.z|0)); pd();};
 const ok=g.onKill.bind(g); g.onKill=(v,h,s)=>{K().kills++; return ok(v,h,s)};
 /* what the game does "in 2.6 seconds" must follow the played time, not the clock on the wall (the bot plays forty times faster: it used to lie dead for a minute) */ const Q=[]; g.later=(fn,ms)=>{ const n=g.round||0; Q.push([D.t+ms/1000,()=>{ if((g.round||0)===n) fn(); }]); };
 let fight=0,run=0,T=null,see=0,ex=0,ey=0,f=0,still=0,lx=0,lz=0; const W=a=>Math.atan2(Math.sin(a),Math.cos(a));
 window.play=(sec)=>{const dt=1/20; for(let n=0;n<sec*20;n++){ if(M.won||M.done) return; for(let k=Q.length-1;k>=0;k--) if(Q[k][0]<=D.t) Q.splice(k,1)[0][1](); if(g.state!=='play'){ g.continueFromCheckpoint(); continue; } f++; D.t+=dt; const c=K(); c.s+=dt; if(p.zip)c.zip+=dt; if(p.hp<35)c.low+=dt; for(const w of p.inv) if(w&&w.type!=='rpg') w.reserve=Math.max(w.reserve||0,90); p.reserve=Math.max(p.reserve||0,90);
  const eye=p.eye(); if(f%5===0||!T||T.dead){ let b=null,bd=1e9,k=0; for(const e of g.enemies){ if(e.dead||e.sleep) continue; const d=e.pos.distanceTo(p.pos); if(d<60)k++; if(d<75&&d<bd&&g.los(eye,e.chest())){bd=d;b=e;} } c.near=Math.max(c.near,k);
    if(!b&&M.factories) for(const F of M.factories) if(F.team==='enemy'&&!F.core.dead&&!F.core.shielded&&F.core.maxHp>1&&F.core.pos.distanceTo(p.pos)<60&&g.los(eye,(()=>{const q=F.core.center(),d=eye.clone().sub(q);d.y=0;return q.addScaledVector(d.normalize(),1.7)})())) b={core:F.core,get dead(){return F.core.dead},chest:()=>F.core.center()};
    if(!(b&&T&&b.core&&b.core===T.core)&&b!==T){T=b;see=0;ex=(Math.random()-.5)*SK*4;ey=(Math.random()-.5)*SK*2;} }
  const i={}; /* a person looks after his vest: one insert as soon as nobody is in sight, or behind cover when it is empty */ if(p.spare>0&&p.armor<=100&&(!T||T.dead||p.armor<=0||p.fitT>0)){i.plate=true;D.fit=(D.fit||0)+dt;} if(T&&!T.dead)fight+=dt; else fight=Math.max(0,fight-dt*2); if(fight>9&&p.hp>45&&!(T&&T.core)){run=3.5;fight=0;} run-=dt; if(T&&!T.dead&&!(run>0&&!(g.map===5&&(M.hold>0||M.phase===1))&&!(g.map===6&&M.phase===2))){ see+=dt; if(f%8===0){ex=(Math.random()-.5)*SK*2;ey=(Math.random()-.5)*SK*1.2;} i.crouch=true; if(see>0.45){ const q=T.chest(),dx=q.x-eye.x,dz=q.z-eye.z,d=W(Math.atan2(-dx,-dz)+ex-p.yaw),v=Math.atan2(q.y-eye.y,Math.hypot(dx,dz))+ey-p.pitch; p.yaw+=Math.max(-.2,Math.min(.2,d)); p.pitch+=Math.max(-.12,Math.min(.12,v)); if(!i.plate&&Math.abs(d)<0.07&&Math.abs(v)<0.07&&f%18<11){i.fire=true;i.firePressed=f%4===0;} } if(p.mag===0)i.reload=true; }
  else { const P=M.guide&&M.guide.pts; let q=null; if(P) for(let k=1;k<P.length;k++){ if(Math.hypot(P[k][0]-p.pos.x,P[k][1]-p.pos.z)>1.6){q=P[k];break;} } if(!(g.map===5&&M.hold>0)&&q&&!p.zip){ const d=W(Math.atan2(-(q[0]-p.pos.x),-(q[1]-p.pos.z))-p.yaw); p.yaw+=Math.max(-.25,Math.min(.25,d)); i.mz=Math.abs(d)<0.8?1:0; i.sprint=true;
      if(f%40===0){ if(Math.hypot(p.pos.x-lx,p.pos.z-lz)<1.2){ if(++still>=2){ const L=Math.hypot(q[0]-p.pos.x,q[1]-p.pos.z),s=Math.min(1,(4+still*2)/L); p.pos.x+=(q[0]-p.pos.x)*s; {const kk=Math.round(p.pos.x/4)*4+','+Math.round(p.pos.z/4)*4+'>'+Math.round(q[0])+','+Math.round(q[1]);D.st=D.st||{};D.st[kk]=(D.st[kk]||0)+1;} p.pos.z+=(q[1]-p.pos.z)*s; c.tp++; } else i.jump=true; } else still=0; lx=p.pos.x; lz=p.pos.z; } } p.pitch*=0.9; if(f%60===0&&p.mag<20)i.reload=true; }
  g.step(dt,{slot:-1,cycle:0,drop:false,interact:f%16===0&&(!!p.inVehicle||(g.map!==5&&!!p.inJet)||!(p.nearTank||g.vehicles.some(v=>v.kind!=='core'&&!v.dead&&v.pos.distanceTo(p.pos)<9)||(g.map===6&&(p.pos.x>-1200&&g.heli&&g.heli.pos.distanceTo(p.pos)<14)))),dx:0,dy:0,lookScale:1,turning:false,keyboardLook:false,mouseMoved:false,mz:0,mx:0,sprint:false,jump:false,crouch:false,ads:false,fire:false,firePressed:false,reload:false,grenade:false,...i}); } }}'''
with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio']); pg = b.new_page(viewport={'width': 320, 'height': 180}); errs = []
    pg.on('console', lambda m: errs.append(m.text[:260]) if m.type in ('error','warning') and '404' not in m.text else None); pg.on('pageerror', lambda e: errs.append(str(e)[:200])); pg.add_init_script("localStorage.setItem('rokSettings', JSON.stringify({quality:'low'}));")
    pg.goto(f'http://127.0.0.1:{port}/index.html?test&map={mp}'); 
    try: pg.wait_for_function('window.__test && __test.ready()', timeout=45000)
    except Exception: print('NOT READY:', pg.evaluate("document.getElementById('loadMsg').textContent+' bar '+document.getElementById('loadBar').style.width+' state '+(window.__game&&__game.state)"), errs); b.close(); sys.exit()
    pg.evaluate('__test.start()')
    if mp == 4: pg.evaluate(LAND)
    if mp == 6: pg.evaluate(f"__game.mission.board(__game.player,'{lane}')")
    pg.evaluate(BOT, skill); t0 = time.time(); k = 0
    while time.time() - t0 < maxs:
        pg.evaluate('play(10)'); k += 1
        if k % 12 == 0: print(pg.evaluate("[Math.round(D.t),__game.mission.cpIndex,__game.mission.phase,__game.player.pos.x|0,__game.player.pos.z|0,__game.enemies.filter(e=>!e.dead).length]"), flush=True)
        if pg.evaluate('!!(__game.mission.won||__game.mission.done)'): print('FINISHED'); break
    r = pg.evaluate('D'); print(f'map {mp} {lane if mp==6 else ""} skill {skill}: {r["t"]/60:.1f} min of play, real {time.time()-t0:.0f}s')
    for c, v in r['cp'].items(): m = max(v['s'], 1) / 60; print(f"  cp {c:10} {v['s']:5.0f}s deaths {v['deaths']:2}  dmg/min bullet {v['bullet']/m:5.0f} blast {v['blast']/m:5.0f}  kills {v['kills']:3}  mostNear {v['near']:2}  hp<35 {v['low']/max(v['s'],1)*100:3.0f}%  stuck {v['tp']} zip {v['zip']:.0f}")
    for c, v in sorted(r.get('src', {}).items(), key=lambda x: -x[1]['l'])[:7]: print('   blast', v, c)
    print('  stuck at', sorted(r.get('st', {}).items(), key=lambda x: -x[1])[:12])
    print('  vest', pg.evaluate('[__game.player.armor|0,__game.player.spare]'), 'seconds spent on inserts', round(r.get('fit',0)))
    print('  deaths:', r['log'][:14], 'ERR', errs[:3]); b.close()
