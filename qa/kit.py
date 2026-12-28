import sys; from film import *
with sync_playwright() as p:
    b,pg=open_film(p,int(sys.argv[1])); 
    print(pg.evaluate("""()=>{const g=__game;Film.step();for(const k in Film.a)Film.a[k].root.visible=false;for(const n of Film.nk)n.e.root.visible=false;const L=[];const T=[g.tplRok,g.tplAlly,g.tplUs,g.tplNk,g.tplPilot].filter(Boolean);window.KL=T.map(t=>{const p=new (g.scene.constructor.prototype.constructor)();const h=Film.a.kang.root.clone(false);h.clear();h.visible=true;h.add(t);g.scene.add(h);return h});return [T.length,!!g.tplRok,!!g.tplAlly,!!g.tplUs,!!g.tplNk,T.map(t=>t.scale.x),Film.a.kang.model.scale.x]}"""))
    ims=[]
    for y in(.4,2.0,3.5):
        pg.evaluate("""y=>{const g=__game;KL.forEach((a,i)=>{a.position.set(18.4+i*1.4,0,-98);a.children[0].scale.setScalar(Film.a.kang.model.scale.x);a.rotation.y=y;a.updateMatrixWorld(true)});g.scene.fog.near=60;const c=g.camera;c.fov=38;c.position.set(20.2,1.35,-93.6);c.lookAt(20.2,.98,-98);c.updateProjectionMatrix();c.updateMatrixWorld();g.sun.position.set(10,30,-78);g.sun.target.position.set(20,0,-98);Film.draw()}""",y); ims.append(Image.open(io.BytesIO(pg.screenshot(type='jpeg',quality=94))).crop((60,60,1220,660)))
    W=Image.new('RGB',(1160,1800)); [W.paste(im,(0,i*600)) for i,im in enumerate(ims)]; W.save(sys.argv[2],quality=88); print('ERR',ERR[:4]); b.close()
