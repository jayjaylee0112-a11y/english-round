# AR-INF: python qa/run.py qa/arinf.py PORT MAP(4, 5, 6) -> one on the map, off the buildings; walk up, Z, fire, reload, drop, take again
import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from lib import *
with sync_playwright() as p:
    b,pg=boot(p,int(sys.argv[1]),'&map='+sys.argv[2],'dev',(960,540)); pg.evaluate('__test.start()')
    r=pg.evaluate('''(()=>{const g=__game,p=g.player,M=g.mission,O={}; p.protectT=1e9; g.intro&&g.intro.skip&&g.intro.skip();
      const at=()=>M.drops.filter(d=>d.type==='arinf'); O.onMap=at().length; const d=at()[0]; if(!d) return O; const q=d.obj.position; O.spot=[q.x,q.y,q.z].map(v=>+v.toFixed(1)); O.inside=!!M.insideBuilding(q.x,q.z); O.aboveGround=+(q.y-g.heightAt(q.x,q.z)).toFixed(2); O.blocked=g.colliders.near?undefined:undefined;
      // 40 fresh places
      const spots=[]; for(let i=0;i<40;i++){ const n=M.drops.length; M.hideInf(); if(M.drops.length>n){ const e=M.drops.pop(); g.scene.remove(e.obj); spots.push([e.obj.position.x,e.obj.position.z]); } } O.tries=spots.length; O.different=new Set(spots.map(s=>s.map(v=>Math.round(v/5)).join())).size; O.badSpots=spots.filter(s=>M.insideBuilding(s[0],s[1])).length;
      p.pos.set(q.x+0.8,0,q.z); p.y=p.pos.y=g.heightAt(p.pos.x,p.pos.z); g.chunks&&g.chunks.update(p.pos.x,p.pos.z,true); __test.step(3); O.near=M.nearestDrop(p.pos)===d; __test.step(1,{interact:true}); __test.step(20);
      const k=p.inv.findIndex(w=>w&&w.type==='arinf'); O.slot=k; if(k<0) return O; p.cur=k; p.loadCur(); __test.step(30); O.weapon=p.weapon; O.mag=p.mag; O.reserve=p.reserve; p.pitch=0.4;
      let n=0; while(p.mag>0&&n<200){ __test.step(1,{fire:true}); n++; } O.emptySeconds=+(n/30).toFixed(2); __test.step(1,{reload:true}); let m=0; while(p.mag<40&&m<120){ __test.step(1); m++; } O.reloadSeconds=+(m/30).toFixed(2); O.after=[p.mag,p.reserve]; O.hud=document.body.innerText.includes('INF');
      __test.step(20,{ads:true}); return O; })()'''); print(r); shot(pg,'arinf'+sys.argv[2])
    print('drop, take again', pg.evaluate('''(()=>{const g=__game,p=g.player,M=g.mission; __test.step(1,{drop:true}); __test.step(5); const a=M.drops.filter(d=>d.type==='arinf').length, h=p.inv.some(w=>w&&w.type==='arinf'); __test.step(1,{interact:true}); __test.step(5); return [a,h,p.inv.some(w=>w&&w.type==='arinf'),g.state]; })()'''))
    print('ERR',ERR[:4]); b.close()