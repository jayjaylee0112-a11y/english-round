# python qa/run.py qa/monkey.py PORT MAP SECONDS [SEED] -> a wild player: random keys, jumps to random places of the route, dies, pauses, restarts. Lists every error, impossible number and "undefined" on the screen
import sys, json, time; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__))); from lib import *
port, mp, secs, seed = int(sys.argv[1]), int(sys.argv[2]), float(sys.argv[3]), int(sys.argv[4]) if len(sys.argv) > 4 else 1
JS = r'''(seed)=>{ let s=seed*7919+13; const R=()=>(s=(s*16807)%2147483647)/2147483647, g=__game, P=()=>g.player; const E=window.E={}, note=(k,x)=>{ const q=E[k]=E[k]||{n:0,x}; q.n++; };
 const st={t:0,mz:0,mx:0,dx:0,dy:0,fire:0,ads:0,crouch:0,sprint:0,next:0,tp:20,die:70,pause:45,restart:95}; const L=window.L={steps:0,tp:0,deaths:0,restart:0,pause:0,veh:0,maxObj:0,kills:0,ended:0}; const key=(c,d=true)=>dispatchEvent(new KeyboardEvent(d?'keydown':'keyup',{code:c,bubbles:true}));
 const spots=()=>{ const M=g.mission, o=[]; for(const c of M.cpObjs||[]){ const q=c.pos||c; if(q&&isFinite(q.x)&&isFinite(q.z)) o.push([q.x,q.z]); } if(M.guide&&M.guide.pts) for(const q of M.guide.pts) o.push([q[0],q[1]]); if(g.map===7){ for(const q of g.waste.ladders||[]) o.push([q.x,q.z]); for(const q of g.waste.lifts||[]) o.push([q.x,q.z]); for(let k=0;k<6;k++) o.push([(R()-.5)*900,(R()-.5)*900]); } return o; };
 const bad=(n,...v)=>{ for(const q of v) if(typeof q!=='number'||!isFinite(q)) { note('NOT A NUMBER '+n, String(v)); return; } };
 const land=()=>{ if(g.map!==4) return; g.intro.skip(); const p=P(); p.pos.set(-195,0,-318); p.y=p.pos.y=g.heightAt(-195,-318); p.vy=0; };
 window.wild=(sec)=>{ const dt=1/30, t0=performance.now(); for(let n=0;n<sec*30&&performance.now()-t0<9000;n++){ const p=P(); st.t+=dt; L.steps++;
   if(st.t>st.next){ st.next=st.t+R()*0.9; st.mz=R()<0.7?1:R()<0.5?-1:0; st.mx=R()<0.25?1:R()<0.33?-1:0; st.dx=R()<0.4?(R()-.5)*0.12:0; st.dy=R()<0.3?(R()-.5)*0.05:-p.pitch*0.05; st.fire=R()<0.45; st.ads=R()<0.25; st.crouch=R()<0.2; st.sprint=R()<0.5; }
   const i={mz:st.mz,mx:st.mx,dx:st.dx,dy:st.dy,lookScale:1,turning:false,keyboardLook:false,mouseMoved:true,sprint:st.sprint,jump:R()<0.03,crouch:st.crouch,ads:st.ads,fire:st.fire,firePressed:st.fire&&R()<0.2,reload:R()<0.01,grenade:R()<0.008,slot:R()<0.02?Math.floor(R()*8):-1,swap:R()<0.01,cycle:R()<0.01?(R()<.5?1:-1):0,drop:R()<0.003,scopeT:R()<0.004,shield:R()<0.004,interact:R()<0.05,chute:R()<0.004,skip:R()<0.02};
   try{ g.step(dt,i); }catch(e){ note('STEP '+(e.message||e)+' @'+((e.stack||'').split('\n')[1]||'').trim().slice(0,90),''); } try{ g.hud.update(dt,dt); }catch(e){ note('HUD '+(e.message||e)+' @'+((e.stack||'').split('\n')[1]||'').trim().slice(0,90),''); }
   if(R()<0.02) key(['KeyY','KeyH','KeyN','KeyU','KeyI','KeyO','KeyE','KeyB','Tab','KeyT','KeyV'][Math.floor(R()*11)]);
   if(L.steps%15===0){ bad('player pos',p.pos.x,p.pos.y,p.pos.z); bad('player view',p.yaw,p.pitch); bad('hp',p.hp); bad('camera',...g.camera.position.toArray()); if(g.state==='play'&&!(g.intro&&g.intro.active)){ const f=g.heightAt(p.pos.x,p.pos.z); if(!p.underground&&p.pos.y<f-3.2&&!p.inVehicle&&!p.aboard) note('UNDER THE GROUND',[p.pos.x|0,p.pos.y|0,p.pos.z|0,'floor',f|0].join()); if(p.pos.y>f+400) note('IN THE SKY',[p.pos.x|0,p.pos.y|0,p.pos.z|0].join()); }
     for(const e of g.enemies) if(!isFinite(e.pos.x+e.pos.y+e.pos.z)||!isFinite(e.hp)) note('ENEMY NOT A NUMBER',e.state); if(p.mag<0||p.reserve<0||p.grenades<0||p.shields<0) note('NEGATIVE AMMO',[p.weapon,p.mag,p.reserve,p.grenades,p.shields].join()); if(p.inVehicle)L.veh++; }
   if(L.steps%60===0){ const h=document.getElementById('hud').innerText+document.getElementById('end').innerText; const m=/undefined|NaN|null|\[object/.exec(h); if(m) note('TEXT '+m[0],h.slice(Math.max(0,m.index-40),m.index+40).replace(/\s+/g,' ')); let c=0; g.scene.traverse(()=>c++); L.maxObj=Math.max(L.maxObj,c); L.obj=c; }
   if(st.t>st.tp){ st.tp=st.t+6+R()*10; const S=spots(); if(S.length&&g.state==='play'&&!p.inVehicle&&!p.inJet&&!p.zip&&!p.aboard&&!(g.intro&&g.intro.active)&&!(g.film&&g.film.on)){ const q=S[Math.floor(R()*S.length)]; p.pos.set(q[0]+(R()-.5)*6,0,q[1]+(R()-.5)*6); p.y=p.pos.y=g.heightAt(p.pos.x,p.pos.z)+0.2; L.tp++; if(g.chunks) g.chunks.update(p.pos.x,p.pos.z,true); } }
   if(p.alive&&st.t<st.die) p.hp=Math.max(p.hp,60); if(st.t>st.die&&g.state==='play'&&p.alive&&!(g.intro&&g.intro.active)){ st.die=st.t+40+R()*50; try{ p.damage(500,p.pos.clone().add({x:5,y:0,z:5}),g); }catch(e){ note('DIE '+e.message,''); } L.deaths++; }
   if(g.state==='end'){ L.ended++; if(L.ended%40===0){ if(!document.getElementById('btnCheckpoint').classList.contains('hidden')) document.getElementById('btnCheckpoint').click(); else { document.getElementById('btnAgain').click(); __test.start(); land(); } } }
   if(st.t>st.pause&&g.state==='play'){ st.pause=st.t+30+R()*30; L.pause++; g.pause(); for(let k=0;k<20;k++) g.step(dt,i); document.getElementById('btnResume').click(); }
   if(st.t>st.restart&&g.state==='play'){ st.restart=st.t+90+R()*60; L.restart++; g.pause(); document.getElementById('btnRestart').click(); land(); if(g.map===6) try{ g.mission.board(p,R()<.5?'craft':'heli'); }catch(e){ note('BOARD '+e.message,''); } }
   L.kills=p.kills; } return [Math.round(st.t),g.state,g.mission.cpIndex,g.mission.phase]; } }'''
with sync_playwright() as p:
    b, pg = boot(p, port, f'&map={mp}', 'dev'); con = {}
    pg.on('console', lambda m: con.__setitem__(m.text[:200], con.get(m.text[:200], 0) + 1) if m.type in ('error', 'warning') and '404' not in m.text and 'GPU stall' not in m.text else None)
    pg.evaluate('__test.start()')
    if mp == 4: pg.evaluate(LAND)
    if mp == 6: pg.evaluate(f"__game.mission.board(__game.player,'{'craft' if seed % 2 else 'heli'}')")
    pg.evaluate(JS, seed); t0 = time.time()
    while time.time() - t0 < secs: last = pg.evaluate('wild(12)')
    pg.evaluate('__game.render()'); print('map', mp, 'seed', seed, 'game seconds', last, json.dumps(pg.evaluate('L')))
    for k, v in pg.evaluate('E').items(): print('  BUG', v['n'], 'x', k, '|', v['x'])
    for k, v in list(con.items())[:12]: print('  CONSOLE', v, 'x', k)
    print('ERR', ERR[:5]); b.close()
