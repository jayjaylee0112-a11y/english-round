import sys; from film import *
with sync_playwright() as p:
    b,pg=open_film(p,int(sys.argv[1])); ims=[]
    pg.evaluate("""()=>{const g=__game;window.L=['cole','park','miller','kang','lee','choi'];L.forEach((k,i)=>{const a=Film.a[k];a.root.visible=true;a.root.position.set(18+i*.62,0,-98);a.plate.visible=false;a.rifle.visible=false});g.scene.fog.near=60;document.body.classList.remove('fp');for(const m of g.mission.mortars.list)m.o.visible=false;
      window.VW=(yaw,lod)=>{L.forEach(k=>{const a=Film.a[k];if(!a.PP)a.PP=new Film.Pose(a);a.PP.reset();a.root.rotation.y=yaw;const f=a.model.getObjectByName('FACE');f.morphTargetInfluences[0]=0});const c=g.camera,m=18+2.5*.62;c.fov=30;c.position.set(m,1.62,-98+3.7);c.lookAt(m,1.55,-98);c.updateProjectionMatrix();c.updateMatrixWorld();g.sun.position.set(m-10,30,-78);g.sun.target.position.set(m,0,-98);Film.draw()}}""")
    for y in (0,.8,1.57,-1.57,2.4,-2.6): pg.evaluate("y=>VW(y)",y); ims.append(Image.open(io.BytesIO(pg.screenshot(type='jpeg',quality=95))).crop((0,140,1280,560)))
    W=Image.new('RGB',(1280,2520)); [W.paste(im,(0,i*420)) for i,im in enumerate(ims)]; W.save(sys.argv[2],quality=90); print('ERR',ERR[:5]); b.close()
