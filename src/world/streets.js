import { indexRoads } from '../systems/spatial.js';
import { distanceToSegment } from './geometry.js';

export function createStreets({ DATA }) {
  const segments = [], pavedSegments = [], lamps = [], hedges = [], joins = [];
  [...DATA.internal_roads,...DATA.osm_roads].forEach(({pts,w},id)=>{
    let prev;
    for(let i=1;i<pts.length;i++){
      const [x,y]=pts[i-1],[u,v]=pts[i],len=Math.hypot(u-x,v-y);
      pavedSegments.push([x, y, u, v, w * .52]);
      if(len<.5)continue;
      const tx=(u-x)/len,ty=(v-y)/len;
      const seg={id,x,y,u,v,len,tx,ty,nx:-ty,ny:tx,h:w/2,prev};
      if(prev)prev.next=seg;
      segments.push(seg);prev=seg;
    }
  });
  // Vehicles use the paved width, grass also clears the shoulder.
  const roadsAt = indexRoads(pavedSegments);
  function isOnPavedRoad(x, y, padding = 0) {
    for (const [x0, y0, x1, y1, halfWidth] of roadsAt(x, y, padding)) {
      const radius = halfWidth + padding;
      if (x < Math.min(x0, x1) - radius || x > Math.max(x0, x1) + radius ||
          y < Math.min(y0, y1) - radius || y > Math.max(y0, y1) + radius) continue;
      if (distanceToSegment(x, y, x0, y0, x1, y1) <= radius) return true;
    }
    return false;
  }

  // Include the extensions used by buildRoadList at each asphalt seam.
  function nearest(x,y){
    let gap=Infinity,road,t,side;
    for(const r of segments){
      const dx=x-r.x,dy=y-r.y,s=dx*r.tx+dy*r.ty,b=dx*r.nx+dy*r.ny;
      const d=Math.max(-s,s-r.len)-r.h*.42,a=Math.abs(b)-r.h;
      const g=d>0&&a>0?Math.sqrt(d*d+a*a):Math.max(d,a);
      if(g<gap){gap=g;road=r;t=Math.min(r.len,Math.max(0,s));side=b<0?-1:1}
    }
    return {gap,road,t,side}
  }
  function edge(a,b,k){
    for(let r=92;r>73;r-=.25){
      let ok=true;
      for(let i=0;i<=14;i++){
        const p=a+(b-a)*i/14;
        if(nearest(260+k*r*Math.cos(p),-78-r*Math.sin(p)).gap<2.6){ok=false;break}
      }
      if(ok)return r;
    }
    return 73;
  }
  function access(x,y){
    return (Math.abs(x+85)<7&&y>61&&y<135)||(Math.abs(x-30)<9&&y>-26&&y<21)||
      (Math.abs(x-362)<14&&y>1&&y<44)||(Math.abs(x-260)<16&&y<-56&&y>-210);
  }
  // Test the actual radial stone paths and bed margins, not a bounding box.
  function fanWalk(x,y){
    const dx=Math.abs(x-260),dy=-78-y;
    if(dx>96||dy<0||dy>96)return false;
    const a=Math.atan2(dy,dx),r=Math.hypot(dx,dy),deg=a*180/Math.PI;
    if(deg<15||deg>81||r<27||r>95)return false;
    const ai=Math.floor((deg-18)/12);
    if(ai<0||ai>=5)return true;
    const lo=(18+12*ai)*Math.PI/180,hi=lo+Math.PI/15-.032;
    if(Math.min(a-lo,hi-a)*r<1)return true;
    return !((r>31.6&&r<46.4)||(r>52.1&&r<68.4)||(r>74.1&&r<edge(lo,hi,x<260?-1:1)-1.6));
  }
  return { segments, nearest, lamps, hedges, joins, edge, access, fanWalk, pavedSegments, isOnPavedRoad };
}
