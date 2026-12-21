export function createRouteSolver({ DATA, colliders, camTreeObstacles, allRoadSegments, hitsCollider }) {
  const routeSolver=(()=>{
    const step=2.5, X0=-590,Y0=-260,W=541,H=245,N=W*H;
    const xOf=i=>X0+i%W*step,yOf=i=>Y0+Math.floor(i/W)*step;
    const cost=new Float32Array(N),prev=new Int32Array(N),score=new Float32Array(N),state=new Uint8Array(N);
    const vec=[1,-1,W,-W,W+1,W-1,-W+1,-W-1];
    let initialized=false;
    // Check continuous segments against rotated footprints, including thinner wall panels.
    const boxes=colliders.filter(c=>c.maxZ>.15).map(c=>({...c,w:c.hw+.56,h:c.hd+.56,
      sx:(c.hw+.56)*Math.abs(c.cos)+(c.hd+.56)*Math.abs(c.sin),sy:(c.hw+.56)*Math.abs(c.sin)+(c.hd+.56)*Math.abs(c.cos)}));
    const avoid=(x,y,w,h,a=0)=>{
      const cos=Math.cos(a),sin=Math.sin(a);
      boxes.push({cx:x,cy:y,cos,sin,w,h,sx:Math.abs(cos)*w+Math.abs(sin)*h,sy:Math.abs(sin)*w+Math.abs(cos)*h});
    };
    for(const [cx,cy,w,d] of [[226,163,93,182],[133,43,50.5,34.5],[131,119,55.5,32.5],[521,220,65.5,98.5]]){
      for(const sign of [-1,1]){
        const hgap=cx===521&&sign===-1?1.25:0,vgap=cx===226||cx!==521&&sign===1?1.25:0;
        for(const s of [-1,1]){
          avoid(cx+s*(w*.25+hgap*.5),cy+sign*d/2,w*.25-hgap*.5,.6);
          avoid(cx+sign*w/2,cy+s*(d*.25+vgap*.5),.6,d*.25-vgap*.5);
        }
      }
    }
    for(let i=0;i<DATA.boundary.length;i++){
      const [x,y]=DATA.boundary[i],[u,v]=DATA.boundary[(i+1)%DATA.boundary.length];
      const dist=Math.hypot(u-x,v-y),n=Math.ceil(dist/4);
      if(!n)continue;
      let first=-1;
      for(let j=0;j<=n;j++){
        const a=x+(u-x)*(j+.5)/n,b=y+(v-y)*(j+.5)/n;
        const gap=(b<-165&&a>214&&a<306)||(b>248&&a>156&&a<182)||(a<-505&&b>-116&&b<-92);
        if(!gap&&j<n){if(first<0)first=j;continue}
        if(first>=0){const t=(first+j)/2/n;avoid(x+(u-x)*t,y+(v-y)*t,dist*(j-first)/(2*n)+.22,.57,Math.atan2(v-y,u-x));first=-1}
      }
    }
    function clear(x,y,u,v){
      const dx=(u-x)*.5,dy=(v-y)*.5,mx=x+dx,my=y+dy,rx=Math.abs(dx),ry=Math.abs(dy);
      for(const c of boxes){
        const qx=mx-c.cx,qy=my-c.cy;
        if(Math.abs(qx)>c.sx+rx||Math.abs(qy)>c.sy+ry)continue;
        const px=qx*c.cos+qy*c.sin,py=qy*c.cos-qx*c.sin,ax=dx*c.cos+dy*c.sin,ay=dy*c.cos-dx*c.sin;
        if(Math.abs(px)>c.w+Math.abs(ax)||Math.abs(py)>c.h+Math.abs(ay))continue;
        if(Math.abs(px*ay-py*ax)<=c.w*Math.abs(ay)+c.h*Math.abs(ax))return false;
      }
      if(mx+rx>=528&&mx-rx<=624&&my+ry>=-78&&my-ry<=-7){
        const n=Math.ceil(Math.hypot(dx,dy)*5)||1;
        for(let i=0;i<=n;i++)if(hitsCollider(x+dx*2*i/n,y+dy*2*i/n,.15))return false;
      }
      return true
    }
    function rect(x1,y1,x2,y2,fn){
      const a=Math.max(0,Math.ceil((x1-X0)/step)),b=Math.min(W-1,Math.floor((x2-X0)/step));
      const c=Math.max(0,Math.ceil((y1-Y0)/step)),d=Math.min(H-1,Math.floor((y2-Y0)/step));
      for(let j=c;j<=d;j++)for(let i=a;i<=b;i++)fn(j*W+i,X0+i*step,Y0+j*step)
    }
    function build(){
      cost.fill(2.8);
      rect(190,-171,330,-35,i=>cost[i]=1.23);
      rect(326,12,393,38,i=>cost[i]=1.1);
      rect(276,151,292,241,i=>cost[i]=1.2);
      for(const [x,y,u,v,w] of [[276.8,-225,276.8,-168,4.35],...allRoadSegments]){
        const dx=u-x,dy=v-y,len=dx*dx+dy*dy||1,r=w+1.9;
        rect(Math.min(x,u)-r,Math.min(y,v)-r,Math.max(x,u)+r,Math.max(y,v)+r,(i,a,b)=>{
          const t=Math.max(0,Math.min(1,((a-x)*dx+(b-y)*dy)/len));
          const d=Math.hypot(a-x-t*dx,b-y-t*dy);
          if(d<=r)cost[i]=Math.min(cost[i],d<=w?1+.06*d/w:1.42)
        });
      }
      for(const c of boxes)rect(c.cx-c.sx-3,c.cy-c.sy-3,c.cx+c.sx+3,c.cy+c.sy+3,(i,x,y)=>{
        const a=x-c.cx,b=y-c.cy;
        const d=Math.max(Math.abs(a*c.cos+b*c.sin)-c.w,Math.abs(b*c.cos-a*c.sin)-c.h);
        if(d<=0)cost[i]=0;else if(d<2.8&&cost[i])cost[i]+=1.6*(1-d/2.8)
      });
      rect(528,-78,624,-7,(i,x,y)=>{if(hitsCollider(x,y,.15))cost[i]=0});
      for(const {x,y} of camTreeObstacles)rect(x-1.9,y-1.9,x+1.9,y+1.9,(i,u,v)=>{if(cost[i]&&(x-u)**2+(y-v)**2<3.4)cost[i]+=5});
      initialized=true;
    }
    function nearest(x,y){
      let best=-1,d=1e9;
      rect(x-10,y-10,x+10,y+10,(i,u,v)=>{
        if(!cost[i])return;
        const r=(x-u)**2+(y-v)**2;
        if(r<d&&clear(x,y,u,v)){best=i;d=r}
      });
      return best
    }
    const len=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
    function trim(raw){
      const out=[raw[0]];
      for(let a=0,b;a<raw.length-1;a=b){
        b=a+1;
        for(let k=Math.min(a+16,raw.length-1);k>a+1;k--){
          const [x,y]=raw[a],[u,v]=raw[k],dx=u-x,dy=v-y,d=Math.hypot(dx,dy);
          let bad=false;
          for(let m=a+1;m<k;m++){
            const [qx,qy]=raw[m];
            if(Math.abs((qx-x)*dy-(qy-y)*dx)>1.94*d){bad=true;break}
          }
          if(!bad&&clear(x,y,u,v)){b=k;break}
        }
        if(len(out[out.length-1],raw[b])>.001)out.push(raw[b])
      }
      return out
    }
    // Edge legality is cached for all subsequent searches, including reverse traversal.
    const edgeKnown=new Uint8Array(N),edgeOK=new Uint8Array(N);
    function solve(sx,sy,ex,ey){
      if(Math.hypot(ex-sx,ey-sy)<14&&clear(sx,sy,ex,ey))return [[sx,sy],[ex,ey]];
      if(!initialized)build();
      const S=nearest(sx,sy),T=nearest(ex,ey);
      if(S<0||T<0)return [];
      const tx=T%W,ty=T/W|0;
      score.fill(Infinity);state.fill(0);score[S]=0;prev[S]=-1;
      const ids=[],rank=[];
      function push(i){
        const dx=Math.abs(i%W-tx),dy=Math.abs((i/W|0)-ty);
        const r=score[i]+Math.max(dx,dy)+.41421*Math.min(dx,dy);
        let k=ids.length;
        while(k>0){const p=(k-1)>>1;if(rank[p]<=r)break;ids[k]=ids[p];rank[k]=rank[p];k=p}
        ids[k]=i;rank[k]=r
      }
      function pop(){
        const z=ids[0],i=ids.pop(),r=rank.pop();let k=0;
        if(ids.length){
          while(k*2+1<ids.length){let c=k*2+1;if(c+1<ids.length&&rank[c+1]<rank[c])c++;if(rank[c]>=r)break;
            ids[k]=ids[c];rank[k]=rank[c];k=c}
          ids[k]=i;rank[k]=r
        }
        return z
      }
      push(S);
      while(ids.length){
        const i=pop();if(state[i])continue;state[i]=1;
        if(i===T){
          const raw=[[ex,ey]];
          for(let j=T;j>=0;j=prev[j])raw.push([xOf(j),yOf(j)]);
          raw.push([sx,sy]);return trim(raw.reverse())
        }
        for(let k=0;k<8;k++){
          const j=i+vec[k],x=i%W;
          if(!cost[j]||state[j]||((x===0||x===W-1)&&Math.abs(x-j%W)>1))continue;
          const g=score[i]+(cost[i]+cost[j])*(k<4?.5:.707107);
          if(g+.00001>=score[j])continue;
          const flag=1<<k;
          if(!(edgeKnown[i]&flag)){
            edgeKnown[i]|=flag;
            if(clear(xOf(i),yOf(i),xOf(j),yOf(j)))edgeOK[i]|=flag;
          }
          if(!(edgeOK[i]&flag))continue;
          score[j]=g;prev[j]=i;push(j)
        }
      }
      return []
    }
    return {solve,clear};
  })();
  return routeSolver;
}
