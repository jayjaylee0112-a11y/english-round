# look3.py port out names : close views of a few heroes in several poses
import sys; from film import *
with sync_playwright() as p:
    b,pg=open_film(p,int(sys.argv[1])); ims=[]; names=sys.argv[3].split(',')
    pg.evaluate("""N=>{const g=__game;window.L=N;['cole','park','miller','kang','lee','choi'].forEach(k=>{Film.a[k].root.visible=N.includes(k)});N.forEach((k,i)=>{const a=Film.a[k];a.root.position.set(18+i*1.15,0,-98);a.plate.visible=false});g.scene.fog.near=60;document.body.classList.remove('fp');for(const m of g.mission.mortars.list)m.o.visible=false;
      window.VW=(anim,yaw,t,gun)=>{L.forEach(k=>{const a=Film.a[k];a.rifle.visible=!!gun;a.play(anim,{fade:0});a.mixer.setTime(t);a.root.rotation.y=yaw});const c=g.camera,m=18+(L.length-1)*.575;c.fov=38;c.position.set(m,1.35,-98+3.1);c.lookAt(m,.98,-98);c.updateProjectionMatrix();c.updateMatrixWorld();g.sun.position.set(m-10,30,-78);g.sun.target.position.set(m,0,-98);Film.draw()}}""",names)
    V=[('Idle',.3,0,1),('Idle',1.7,0,0),('Idle',-1.6,0,0),('Run',.8,.3,0),('Run',-2.4,.55,0),('CrouchAim',.9,.3,0)]
    for v in V: pg.evaluate("([a,y,t,g])=>VW(a,y,t,g)",list(v)); ims.append(Image.open(io.BytesIO(pg.screenshot(type='jpeg',quality=94))).resize((960,540)))
    W=Image.new('RGB',(1920,1620)); [W.paste(im,((i%2)*960,(i//2)*540)) for i,im in enumerate(ims)]; W.save(sys.argv[2],quality=90); print('ERR',ERR[:5]); b.close()
