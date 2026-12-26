import * as THREE from 'three';

export function createContacts({ npcList, getGroundHeight, parkNeighbourhood, parkObstacleDepth }, runtime) {
  // Coordinates on the map are (x,y). Articulated bodies use Three's (x,height,-y).
  const pedestrianContacts=(()=>{
    const V=THREE.Vector3, M=THREE.MathUtils, sat=M.clamp, ease=M.smoothstep;
    const athletes=Array.from({length:16},(_,i)=>({id:i+11,athlete:true,check8:0,hold:0,show:false,delay:0}));
    const all=npcList.concat(athletes), close=[], bodies=new Set();
    const scale=a=>a.athlete||a.cycle?1:.935+(a.id*13%11)*.011;
    const floor=(x,y)=>Math.max(.078,getGroundHeight(x,y));
    let hits=0,mostRecent=null;
    function depths(x,y,z){
      let d=0;
      for(const a of close){
        if(Math.abs(x-a.x)>1||Math.abs(y-a.y)>1||z>a.base+1.64||a.rig?.flying)continue;
        d=Math.max(d,.49-Math.hypot(x-a.x,y-a.y));
      }
      return d;
    }
    function box(x,y,r=.255,trace=null){
      if(!runtime.activeVehicle.visible||runtime.loop727.onboard||runtime.cinemaActive)return null;
      const mounted=runtime.camMode===4&&runtime.isMounted,car=runtime.activeVehicle.userData.type==='sport';
      const pos=runtime.activeVehicle.position,ang=mounted?runtime.player.yaw:runtime.activeVehicle.rotation.y;
      const dx=x-(mounted?(trace?.cx??runtime.player.x):pos.x),dy=y-(mounted?(trace?.cy??runtime.player.y):-pos.z);
      if(Math.abs(dx)>3.5||Math.abs(dy)>3.5)return null;
      const c=Math.cos(ang),s=Math.sin(ang),lat=dx*c+dy*s,long=dy*c-dx*s;
      const w=car?.889:.29,l=car?(long>0?1.79:1.71):.765;
      const u=Math.abs(lat)-w,v=Math.abs(long)-l;
      const depth=r-Math.hypot(Math.max(0,u),Math.max(0,v))-Math.min(0,Math.max(u,v));
      if(depth<=0)return null;
      let nx=u>v?Math.sign(lat)||1:0,ny=u>v?0:Math.sign(long)||1;
      if(u>0&&v>0){const h=Math.hypot(u,v);nx=u/h*Math.sign(lat);ny=v/h*Math.sign(long)}
      return {depth,lat,long,nx:nx*c-ny*s,ny:nx*s+ny*c,c,s,car,z:mounted?runtime.player.z:pos.y};
    }
    // Contact only. A pedestrian waits at a stationary obstacle without seeing it in advance.
    function blocked(a,x,y){
      if(Math.abs(x-runtime.player.x)<.51&&Math.abs(y-runtime.player.y)<.51&&runtime.camMode===2&&runtime.player.z<a.base+1.6&&Math.hypot(x-runtime.player.x,y-runtime.player.y)<.493)return true;
      const b=box(x,y);
      if(b&&Math.abs(b.z-a.base)<1.3&&b.depth>(box(a.x,a.y)?.depth||0)+.00001)return true;
      return false;
    }
    const radii=[.163,.166,.133,.087,.087,.104,.104,.069,.069,.059,.059,.087,.087,.085,.085];
    function build(a,hit,speed,vx,vy,weapon=false){
      const k=scale(a),g=a.base,yaw=a.yaw,cos=Math.cos(yaw),sin=Math.sin(yaw),f=a.phase;
      const strength=Math.min(1,speed/27.78),side=Math.sign(hit.lat)||1;
      const tangent=sat(hit.lat*.72,-.64,.64)+side*.16;
      const drift=Math.abs(hit.long)>1.45?tangent:0;
      let ux=vx*.64+hit.nx*.36+drift*hit.c,uy=vy*.64+hit.ny*.36+drift*hit.s;
      const length=Math.hypot(ux,uy)||1;ux/=length;uy/=length;
      const b={time:0,cx:runtime.player.x,cy:runtime.player.y,slideX:hit.c*side,slideY:hit.s*side,slide:Math.abs(hit.long)>1.46?Math.max(.05,1.26-Math.abs(hit.lat)):0,level:speed<2.85?0:speed<7.6?1:2,ux,uy,k,yaw,startX:a.x,startY:a.y,
        points:[],prior:[],links:[],speed,strength,acc:0,ageOnFloor:0,flying:false,ready:false,
        weapon,backX:a.rig?.backX??a.home11?.x??a.x,backY:a.rig?.backY??a.home11?.y??a.y};
      a.rig=b;a.home11=null;a.check8=0;a.hold=0;bodies.add(a);
      const p=b.points,base=.845+Math.abs(Math.sin(f)*a.walk)*.033;
      function mark(i,x,h,z){p[i]=new V(a.x+k*(x*cos+z*sin),g+k*(base+h),-a.y+k*(z*cos-x*sin))}
      mark(0,0,0,0);mark(1,0,.435,-.017);mark(2,0,.666,-.034);
      for(let j=0;j<2;j++){
        const s=j*2-1,t=s*Math.sin(f)*a.walk;
        mark(3+j,.182*s,.424,-.012);mark(5+j,.092*s,.007,.008);
        mark(7+j,.236*s,.19,-.014+.123*t);mark(9+j,.23*s,-.033+.045*Math.abs(t),-.08+.226*t);
        const az=-t*.281,h=.09+Math.max(0,-s*Math.cos(f))**2*.14*a.walk;
        const z=az-.008,dy=base-h,d=Math.hypot(z,dy),off=Math.sqrt(Math.max(.0001,.415**2-d*d/4));
        mark(11+j,.10*s,-dy*.5-off*z/d,(az+.008)*.5-off*dy/d);mark(13+j,.106*s,h-base,az);
      }
      function link(i,j,lo=p[i].distanceTo(p[j])/k,hi=lo){b.links.push([i,j,k*lo,k*hi])}
      // Triangulated shoulder girdle and pelvis, neck, two-link arms and legs, separation limits.
      for(const [i,j] of [[0,1],[0,3],[0,4],[0,5],[0,6],[1,3],[1,4],[1,5],[1,6],[3,4],[5,6],[3,6],[4,5],[3,5],[4,6],[1,2]])link(i,j);
      link(0,2,.625,.67);link(3,2,.258,.337);link(4,2,.258,.337);
      for(let j=0;j<2;j++){
        link(3+j,7+j,.258);link(7+j,9+j,.248);link(3+j,9+j,.17,.5);
        link(5+j,11+j,.41);link(11+j,13+j,.414);link(5+j,13+j,.27,.822);
        link(1,11+j,.49,.88);link(0,7+j,.253,.72);link(0,9+j,.207,.98);
      }
      link(11,12,.16,.695);link(13,14,.15,1.07);
      const kick=b.level===2?Math.min(7.25,2.6+.192*speed):.3+speed*.26;
      const push=Math.min(15.9,speed*.58+.48);
      for(let i=0;i<p.length;i++){
        const h=(p[i].y-g)/k-.84,limb=i>6,twist=limb?((i%2)*2-1):0;
        const d=push-h*(1.65+strength*4.55),cross=twist*(.45+strength*1.33)+side*h*1.6;
        const v=new V(ux*d+uy*cross,kick+.39*twist+(i===9||i===10?1.26:0),-uy*d+ux*cross);
        b.prior.push(p[i].clone().addScaledVector(v,-1/90));
      }
      if (weapon) return;
      mostRecent={id:a.id,speed:+speed.toFixed(2),level:b.level,side:hit.lat,front:hit.long};hits++;
    }
    function strike(a,dx,dy,dt){
      if(a.rig||a.grace>0||!a.show||Math.abs(a.x-runtime.player.x)>2.42||Math.abs(a.y-runtime.player.y)>2.42||Math.abs(a.base-runtime.player.z)>1.32)return;
      const h=box(a.x,a.y);if(!h)return;
      const sp=Math.hypot(dx,dy)/dt;if(sp<.085)return;
      const vx=dx/dt,vy=dy/dt,closing=vx*h.nx+vy*h.ny;
      if(closing<.035&&h.depth<=(box(a.x+dx,a.y+dy)?.depth||0)+.000001)return;
      const power=(h.car?1:.43)*Math.min(sp,Math.max(.24*sp,closing*.82+sp*.18));
      build(a,h,power,vx/sp,vy/sp);
      const drag=h.car?1-Math.min(.062,.022+power*.002):.74;
      runtime.player.vx*=drag;runtime.player.vy*=drag;runtime.player.speed*=drag;
    }
    function sweep(dx,dy,dt){
      if(runtime.camMode!==4||!runtime.isMounted||runtime.doorTransit||runtime.loop727.onboard||runtime.cinemaActive||runtime.activePhotoSpot||dx*dx+dy*dy<.000002)return;
      for(const a of close)strike(a,dx,dy,dt);
    }
    function solve(b){
      const p=b.points;
      for(const [i,j,min,max] of b.links){
        const q=p[i],r=p[j],x=q.x-r.x,y=q.y-r.y,z=q.z-r.z,dist=Math.sqrt(x*x+y*y+z*z)||.0001;
        if(dist>=min&&dist<=max)continue;
        const d=1-(dist<min?min:max)/dist,m=i<2?.235:.5;
        q.x-=x*d*m;q.y-=y*d*m;q.z-=z*d*m;r.x+=x*d*(1-m);r.y+=y*d*(1-m);r.z+=z*d*(1-m);
      }
    }
    function substep(b){
      const p=b.points,prev=b.prior,cp=p[0],lx=cp.x,lz=cp.z;
      for(let i=0;i<p.length;i++){
        const q=p[i],v=prev[i],x=q.x,y=q.y,z=q.z;
        q.x+=(x-v.x)*.995;q.y+=(y-v.y)*.997-9.81/8100;q.z+=(z-v.z)*.995;
        v.set(x,y,z);
      }
      const around=Math.abs(cp.x-b.cx)+Math.abs(cp.z+b.cy)<5.9;
      for(let j=0;j<6;j++){
        solve(b);
        for(let i=0;i<p.length;i++){
          const q=p[i],v=prev[i],r=radii[i]*b.k;
          let ground=floor(q.x,-q.z)+r;
          if(around&&q.y<runtime.player.z+1.7){
            const body=box(q.x,-q.z,r*.6,b);
            if(body&&body.car){
              const top=body.z+.716+.574*(1-ease(Math.abs(body.long+.13),.52,1.41));
              if(q.y>top-.29||body.depth>.31)ground=Math.max(ground,top+r);
              else if(q.y>body.z-.15){q.x+=body.nx*body.depth;q.z-=body.ny*body.depth}
            }
          }
          if(q.y<ground){
            const vy=q.y-v.y;
            q.y=ground;
            if(j===0){v.x+=(q.x-v.x)*.14;v.z+=(q.z-v.z)*.14;v.y=q.y+Math.min(0,vy)*.154}
          }
        }
      }
      if((cp.x-lx)**2+(cp.z-lz)**2>.0000001){
        const near=parkNeighbourhood(cp.x,-cp.z,cp.y);
        const depth=parkObstacleDepth(cp.x,-cp.z,cp.y,.255,near);
        if(depth>.002&&depth>=parkObstacleDepth(lx,-lz,cp.y,.255,near)-.00001){
          const dx=cp.x-lx,dz=cp.z-lz;
          for(let i=0;i<p.length;i++){
            const q=p[i],v=prev[i];q.x-=dx;q.z-=dz;v.x=q.x+.15*dx;v.z=q.z+.15*dz;
          }
        }
      }
      // Limit constraint correction energy when the bonnet contacts multiple limbs at once.
      for(let i=0;i<p.length;i++){
        const q=p[i],v=prev[i],cap=(b.level===1?3.8:6.85)+((i>=7)?3.5:0);
        if(q.y-v.y>cap/90)v.y=q.y-cap/90;
        const d2=(q.x-v.x)**2+(q.z-v.z)**2,max=(3.8+.70*b.speed)/90;
        if(d2>max*max){const ratio=max/Math.sqrt(d2);v.x=q.x+(v.x-q.x)*ratio;v.z=q.z+(v.z-q.z)*ratio}
      }
      b.flying=cp.y>floor(cp.x,-cp.z)+.52;
      b.ageOnFloor=b.flying?0:b.ageOnFloor+1/90;
    }
    function separate(a,b){
      const hit=box(a.x,a.y,.32);
      if(hit&&Math.abs(hit.z-a.base)<1.4){
        a.x+=hit.depth*hit.nx;a.y+=hit.depth*hit.ny;
      }
    }
    function advance(a,dt){
      const b=a.rig;b.time+=dt;
      if(!b.level){
        const t=b.time,step=1-Math.exp(-t*6.8),dist=.19+b.speed*.28;
        const slide=b.slide*ease(t,.12,.78);
        a.x=b.startX+b.ux*step*dist+b.slideX*slide;a.y=b.startY+b.uy*step*dist+b.slideY*slide;separate(a,b);
        a.phase+=dt*(t<.56?13:4);a.walk=1-ease(t,.28,.76);
        b.stumble=ease(t,0,.09)*(1-ease(t,.16,.72));
        if(t>.81)b.ready=true;
      }else if(b.rest12!=null){
        b.rest12+=dt;
        if(b.rest12>=3){a.hidden12=true;a.show=false;a.rig=null;bodies.delete(a)}
      }else{
        // Advance the car collider with the joints even if several physics ticks share a video frame.
        b.acc+=dt;
        const steps=Math.floor(b.acc*90+.00000001);
        const dx=runtime.player.x-b.cx,dy=runtime.player.y-b.cy;
        if(dx*dx+dy*dy>12.25){b.cx=runtime.player.x;b.cy=runtime.player.y}
        for(let n=steps;n>0;n--){
          b.cx+=(runtime.player.x-b.cx)/n;b.cy+=(runtime.player.y-b.cy)/n;
          substep(b);b.acc-=1/90;
        }
        const p=b.points;a.x=p[0].x;a.y=-p[0].z;
        if((b.ageOnFloor>.56&&b.time>.76)||b.time>3.85){
          b.rest12=0;b.flying=false;
        }
      }
      a.base=floor(a.x,a.y);
      if(b.ready){a.grace=.42;a.rig=null;a.home11={x:b.backX,y:b.backY};bodies.delete(a)}
    }
    function returnHome(a,dt){
      const h=a.home11,dx=h.x-a.x,dy=h.y-a.y,d=Math.hypot(dx,dy);
      if(d<.048){a.home11=null;return}
      const angle=Math.atan2(-dx,dy),delta=angle-a.yaw;
      a.yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*8);
      const step=Math.min(d,1.48*dt),x=a.x+dx/d*step,y=a.y+dy/d*step;
      if(blocked(a,x,y)){a.walk=0;return}
      a.x=x;a.y=y;a.base=floor(x,y);a.phase+=step*4.49;a.walk=1;
    }
    function frighten(a,x,y) {
      const dx=a.x-x,dy=a.y-y;
      a.fear=3.8+(a.id%6)*.36;
      a.check8=0;
      if (a.way) {
        // Pick the safer direction on the existing, surveyed walking path.
        const s=a.way.segments.find(k=>k.end>a.d) || a.way.segments[0];
        a.escape=dx*s.dx+dy*s.dy<0?-1:1;
      } else {
        // Players on the courts have no walking loop. Pause their activity,
        // keep their place, and let them run out and return along the same line.
        a.home11 ??= {x:a.x,y:a.y};
        const d=Math.hypot(dx,dy);
        a.awayX=d>.01?dx/d:Math.cos(a.id);
        a.awayY=d>.01?dy/d:Math.sin(a.id);
      }
    }
    function fleeCourt(a,dt) {
      const step=dt*3.45*ease(a.fear,0,1);
      const x=a.x+step*a.awayX,y=a.y+step*a.awayY,z=floor(x,y);
      const angle=Math.atan2(-a.awayX,a.awayY)-a.yaw;
      a.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*Math.min(1,dt*12);
      if (blocked(a,x,y) || parkObstacleDepth(x,y,z+.1,.24,parkNeighbourhood(x,y,z))>.01) {
        a.walk=0;
        return;
      }
      a.x=x;a.y=y;a.base=z;a.phase+=step*3.44;a.walk=1.18;
    }
    function react(a,vx,vy,blast) {
      // Light impacts use the existing stumble. Lethal impacts keep the
      // fifteen-joint body active until it has settled against the ground.
      const force=a.dead?(blast?9.2:3.3):blast?1.65:.56;
      if (a.dead) a.fear=0;
      build(a,{lat:0,long:0,nx:vx,ny:vy,c:vy,s:-vx},force,vx,vy,true);
    }
    function resetReaction(a) {
      a.fear=0;
      if (a.dead || a.rig?.weapon || a.athlete && a.home11 && !a.rig) {
        bodies.delete(a);
        a.rig=a.home11=null;
        a.grace=0;
        a.hidden12=false;
        a.show=false;
        if (a.athlete) a.initial=false;
        else a.yaw=null;
      }
      a.dead=false;
      a.health=100;
    }
    function tick(a,dt){
      if(a.rig)advance(a,dt);
      else if(a.athlete && a.fear>0)fleeCourt(a,dt);
      else if(a.home11)returnHome(a,dt);
    }
    function start(dt){
      close.length=0;
      for(const a of all){
        if(a.grace>0)a.grace-=dt;
        if(a.fear>0)a.fear=Math.max(0,a.fear-dt);
      }
      for(const a of athletes)a.show=false;
    }
    function register(a){
      if(!a.dead&&Math.abs(a.x-runtime.player.x)<13&&Math.abs(a.y-runtime.player.y)<13)close.push(a);
    }
    window.__contactStats=()=>({hits,active:bodies.size,last:mostRecent});
    function unseat(a,speed,vx,vy,side){
      build(a,{lat:side,long:1.73,nx:vx,ny:vy,c:vy,s:-vx},speed,vx,vy);
    }
    return {start,register,sweep,tick,depths,blocked,scale,athletes,unseat,people:all,frighten,react,resetReaction};
  })();
  return pedestrianContacts;
}
