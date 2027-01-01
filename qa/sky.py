# is there a sky? the colour straight up and near the horizon, in the menu and in the game.  python qa/run.py qa/sky.py PORT MAP
import sys; sys.path.insert(0,'qa'); from lib import *
with sync_playwright() as p:
    b,pg=boot(p,int(sys.argv[1]),'&menu&map='+sys.argv[2],'dev'); bad=[]
    LOOK="""()=>{const g=__game,r=g.renderer,c=g.camera.clone(),o=[];for(const pitch of [.25,1.2]){c.position.set(g.camera.position.x,g.camera.position.y+400,g.camera.position.z);c.rotation.set(pitch,0,0,'YXZ');c.far=3600;c.updateProjectionMatrix();c.updateMatrixWorld();g.sky.position.copy(c.position);r.render(g.scene,c);const G=r.getContext(),q=new Uint8Array(4);G.readPixels(G.drawingBufferWidth>>1,G.drawingBufferHeight>>1,1,1,G.RGBA,G.UNSIGNED_BYTE,q);o.push([q[0],q[1],q[2]])}return o}"""
    for w in ('menu','game'):
        if w=='game': pg.evaluate("()=>{__test.start();const g=__game;if(g.film&&g.film.stop)g.film.stop();if(g.intro&&g.intro.skip)g.intro.skip();__test.step(30)}")
        r=pg.evaluate(LOOK); ok=all(max(x)>25 for x in r); print('ok  ' if ok else 'FAIL',w,r); ok or bad.append(w)
    print('ERR',ERR,'BAD',bad); b.close()
