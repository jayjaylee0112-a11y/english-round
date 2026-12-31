# survival map: can a tank and a Humvee drive away from every parking place?  python qa/run.py qa/br_cars.py PORT 0|1 (0 tank, 1 Humvee)
import sys; sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__))); from lib import *
with sync_playwright() as p:
    b,pg=boot(p,int(sys.argv[1]),'&map=7','dev',(320,180)); J=pg.evaluate; J('()=>{const g=__game;__test.start();__test.step(20);__test.step(1,{skip:true});for(let i=0;i<90&&g.intro.active;i++)__test.step(30);for(const e of [...g.enemies])g.scene.remove(e.root);g.enemies.length=0;g.mission.checkWin=()=>{};g.mission.zt=-9999}'); bad=[]; n=J('__game.waste.cars.length')
    for i in range(n):
        r=J('''([i,mg])=>{const g=__game,p=g.player,M=g.mission,v=g.vehicles.find(v=>(v.gun==="mg")===!!mg),o=g.vehicles.filter(x=>x!==v);o.forEach((x,k)=>{x.pos.set(5000+k*50,0,5000);x.box.min.set(5000,0,5000);x.box.max.set(5001,1,5001)});const [x,z,a]=g.waste.cars[i];p.hp=100;p.protectT=1e9;if(p.inVehicle)p.exitVehicle(false);
          const go=mz=>{v.pos.set(x,g.heightAt(x,z),z);v.yaw=a;v.speed=0;p.pos.set(x+3,0,z);p.y=p.pos.y=g.heightAt(x+3,z);M.refresh(true);p.enterVehicle(v);__test.step(110,{mz},1/30);const d=Math.hypot(v.pos.x-x,v.pos.z-z);p.exitVehicle(false);return +d.toFixed(1)};return [go(1),go(-1),Math.round(x),Math.round(z)]}''',[i,int(sys.argv[2])])
        if max(r[0],r[1])<8: bad.append([i]+r)
    print('  ok  places',n); print('BAD',bad); print('ERR',ERR[:4]); b.close()