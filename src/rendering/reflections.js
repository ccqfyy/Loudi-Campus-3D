import { fullTriangleIndex } from './staticCells.js';
import * as THREE from 'three';

export function createReflections({
    DATA, camera, skyDome, filmTier, M, minimapBuildings, lakePts, glowSprites, npcList,
    ginkgoCanopies, cherryCanopies, camTreeObstacles, batchedStaticGrp,
  }, runtime) {
  // V5. One shared occlusion map, derived from the same footprints, tree instances
  // and road centrelines used by movement. A separate field tracks the actual lake edge.
  const lakeBounds = new THREE.Box3();
  for (const [x, y] of lakePts) lakeBounds.expandByPoint(new THREE.Vector3(x, .12, -y));
  lakeBounds.expandByScalar(2);
  const frustum = new THREE.Frustum();
  const projection = new THREE.Matrix4();
  function lakeVisible(cam) {
    cam.updateMatrixWorld();
    projection.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    return frustum.setFromProjectionMatrix(projection).intersectsBox(lakeBounds);
  }

  const clearWater5=(()=>{
    const res=2048, cv=document.createElement('canvas');cv.width=res;cv.height=res/2;
    const c=cv.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,res,res/2);
    c.setTransform(1.6,0,0,-1.6,928,512);
    const road=(x,y,u,v,w,a)=>{
      c.lineWidth=w;c.strokeStyle='rgba(0,0,0,'+a+')';c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
    };
    for(const r of DATA.internal_roads){
      for(let j=1;j<r.pts.length;j++){
        const [x,y]=r.pts[j-1],[u,v]=r.pts[j],n=Math.hypot(u-x,v-y);
        if(n<11)continue;
        for(const side of [-1,1]){
          let off=side*r.w/2;
          const edge=(d,w,a,trim=3)=>{
            let s=(u-x)/n,t=(v-y)/n;
            road(x+s*trim-t*d,y+t*trim+s*d,u-s*trim-t*d,v-t*trim+s*d,w,a)
          };
          edge(off,.81,.30);edge(off,1.6,.09);
          edge(.26*off,.44,.086);edge(.69*off,.51,.074);
        }
      }
    }
    const rect=(x,y,w,h,r)=>{
      c.save();c.translate(x,y);c.rotate(-r);
      for(const [pad,d] of [[5,.057],[3,.094],[1.6,.125],[.88,.18],[.42,.21]]){
        c.fillStyle='rgba(0,0,0,'+d+')';c.fillRect(-w/2-pad,-h/2-pad,w+2*pad,h+2*pad)
      }
      c.restore();
    };
    for(const p of minimapBuildings){
      if(p.sx>2&&p.sy>1&&p.cy!=205&&p.cx!==362)rect(p.cx,p.cy,p.sx,p.sy,p.rotZ||0)
    }
    for(const x of [269.2,250.8])rect(x,-200.4,2.86,25.8,0);
    for(const s of [-1,1]){
      rect(260+s*26.5,-187,6.2,4,0);rect(260+s*21,-187,2.4,2,0);
      rect(260+s*47,-213.1,36,2.7,0);rect(260+s*47,-189.2,36,2.7,0);
      for(let i=0;i<3;i++)rect(260+s*(24.7-i*.36),-197-8.9*i,2.7,2.7,0);
    }
    for(const [x,y,w,h] of [[335,21,16,3.4],[386,21,14,3.4],[362,28.5,10.8,3],[260,-125,8,2.6],[337,70,20,62],[387,70,20,62],[362,96,30,11]])rect(x,y,w,h,0);
    const tCan=document.createElement('canvas');tCan.width=tCan.height=64;
    const tc=tCan.getContext('2d'),fade=tc.createRadialGradient(32,32,0,32,32,32);
    for(const [d,a] of [[0,.81],[.11,.56],[.26,.34],[.6,.18],[1,0]])fade.addColorStop(d,'rgba(0,0,0,'+a+')');
    tc.fillStyle=fade;tc.fillRect(0,0,64,64);
    for(const {x,y} of camTreeObstacles)c.drawImage(tCan,x-4.85,y-4.85,9.7,9.7);
    c.globalCompositeOperation='multiply';
    const mark6=(meshes,col)=>{
      const tex=document.createElement('canvas');tex.width=tex.height=64;
      const p=tex.getContext('2d'),g=p.createRadialGradient(32,32,0,32,32,32);
      g.addColorStop(0,'rgba('+col+',1)');g.addColorStop(.42,'rgba('+col+',.89)');g.addColorStop(1,'rgba('+col+',0)');
      p.fillStyle=g;p.fillRect(0,0,64,64);
      for(const m of meshes)for(let i=0;i<m.count;i++){
        const a=m.instanceMatrix.array,x=a[i*16+12],y=-a[i*16+14];
        c.drawImage(tex,x-7.3,y-7.3,14.6,14.6)
      }
    };
    mark6(cherryCanopies,'255,0,255');mark6(ginkgoCanopies,'255,255,0');
    const shade=new THREE.CanvasTexture(cv);shade.flipY=false;
    const compact = runtime.renderer.capabilities.isWebGL2;
    const channels = compact ? 1 : 4;
    const data = new Uint8Array(384 * 288 * channels);
    for(let j=0;j<288;j++)for(let i=0;i<384;i++){
      const x=528+(i+.5)*.25,z=6+(j+.5)*.25;
      let d2=484;
      for(let k=0;k<lakePts.length;k++){
        const a=lakePts[k],b=lakePts[(k+1)%lakePts.length],u=b[0]-a[0],v=b[1]-a[1],xx=x-a[0],yy=-z-a[1];
        const t=Math.min(1,Math.max(0,(u*xx+v*yy)/(u*u+v*v)));
        d2=Math.min(d2,(xx-t*u)**2+(yy-t*v)**2)
      }
      const ds=Math.min(Math.sqrt(d2),Math.hypot(x-541,z-56)-5.75,Math.hypot(Math.max(0,Math.abs(x-532)-5),Math.max(0,Math.abs(z-56)-1.7)));
      data[(j*384+i)*channels]=Math.round(Math.max(0,ds)/22*255);
    }
    const field=new THREE.DataTexture(data,384,288,compact ? THREE.RedFormat : THREE.RGBAFormat);
    field.minFilter=field.magFilter=THREE.LinearFilter;field.needsUpdate=true;
    const rt=new THREE.WebGLRenderTarget(448,256,{depthBuffer:true,stencilBuffer:false});
    const uni={uCar8:{value:new THREE.Vector4()},uLamp8:{value:new THREE.Vector2()},uLeaf6:{value:0},uMir5:{value:rt.texture},uInv5:{value:new THREE.Vector2()},uMirMix5:{value:0},uDark5:{value:0},uShade5:{value:shade}};
    Object.assign(M.waterMat.uniforms,uni,{uShore5:{value:field},uFish5:{value:Array.from({length:6},()=>new THREE.Vector4())}});
    for(const m of [M.asphalt,M.plazaGranite,M.grass]){
      const prev=m.onBeforeCompile,grass=m===M.grass,asphalt=m===M.asphalt;
      const key=m.customProgramCacheKey();m.customProgramCacheKey=()=>key+'day5';
      m.onBeforeCompile=(shader,r)=>{
        prev(shader,r);
        Object.assign(shader.uniforms,uni);
        shader.fragmentShader=`uniform sampler2D uMir5,uShade5;
uniform vec4 uCar8;
uniform vec2 uLamp8;
uniform vec2 uInv5;
uniform float uMirMix5,uDark5,uLeaf6;
`+shader.fragmentShader.replace('#include <output_fragment>',`
{
 vec2 uv5=vRoadWPos.xz;
 vec3 map6=texture2D(uShade5,(uv5+vec2(580.,320.))/vec2(1280.,640.)).rgb;
 float ao5=map6.r;
 float dist5=distance(cameraPosition,vRoadWPos);
 float face5=1.-smoothstep(.27,.70,vRoadWPos.y);
 float grove6=uLeaf6>0.?map6.r-map6.g:max(map6.r-map6.b,.67*(map6.r-map6.g));
 if(dist5<26.&&grove6>.009&&abs(uLeaf6)>.1&&vRoadWPos.y<.15){
   vec2 loc6=uv5*4.25;
   vec3 hash6=fract(vec3(floor(loc6).xyx)*vec3(.1031,.11369,.13787));
   hash6+=dot(hash6,hash6.yzx+19.19);
   vec3 rand6=fract((hash6.xxy+hash6.yzz)*hash6.zyx);
   vec2 q6=fract(loc6)-.22-.56*rand6.xy;
   vec2 line6=normalize(rand6.yx-vec2(.49999));
   vec2 st6=vec2(dot(line6,q6),dot(vec2(-line6.y,line6.x),q6));
   float leaf6=length(st6*(uLeaf6>0.?vec2(8.8,14.8):vec2(5.2,9.7)));
   float edge6=1.-smoothstep(.48,1.1,leaf6);
   float fade6=(1.-smoothstep(10.,26.,dist5))*smoothstep(rand6.z,rand6.z+.05,grove6*.82);
   vec3 pigment6=uLeaf6>0.?vec3(.72,.34,.42):mix(vec3(.42,.085,.008),vec3(.87,.41,.019),rand6.y);
   outgoingLight=mix(outgoingLight,pigment6*(.63+rand6.x*.27)*(1.-.90*uDark5),edge6*fade6);
 }
 vec3 tone5=mix(vec3(.89,.95,1.),vec3(1.),ao5);
 outgoingLight*=mix(vec3(1.),tone5*mix(.13,1.,ao5),face5);
 ${asphalt?`
 float grit5=texture2D(map,uv5*.62).g;
 float pat5=_rpNoise(uv5*vec2(.44,.14))+_rpNoise(uv5*vec2(1.12,.062))*.42;
 float grain5=(grit5-.05)*1.73;
 float patch8=smoothstep(.59,.69,_rpNoise(uv5*.192)+.09*_rpNoise(uv5*2.3));
 outgoingLight*=1.-.089*patch8;

 outgoingLight*=.79+.30*pat5+grain5;
 outgoingLight+=vec3(.0018,.0015,.0012)*face5;
 ` : grass?`
 vec2 strip5=uv5*.27;
 float r5=_csNoise(strip5)+_csNoise(strip5*3.5)*.44;
 outgoingLight*=mix(vec3(.69,.73,.88),vec3(1.28,1.13,.90),r5);
 ` : 'outgoingLight*=.86+.07*_rpNoise(floor(uv5*.86))+.042*_rpNoise(uv5*.36);'}
 ${grass?'':`
 float wet5=uRainWet*face5*_out5;
 if(wet5>.002){
   vec2 screen5=gl_FragCoord.xy*uInv5;
   vec2 rip5=vec2(_rpRip.x,_rpRip.y)*vec2(.05,.10);
   float spread5=.016*(1.-_rpPuddle*.74);
   float tilt5=clamp((cameraPosition.y-vRoadWPos.y)/max(.01,dist5),0.,1.);
   vec2 shift5=vec2((_rpGrain-.5)*.45,_rpNoise(uv5*vec2(2.,15.))-.5)*spread5;
   vec4 pic5=texture2D(uMir5,clamp(screen5+shift5+rip5,.002,.998));
   vec3 sky5=mix(vec3(.21,.27,.33),vec3(.005,.013,.024),uDark5);
   vec3 ref5=mix(sky5,pic5.rgb,pic5.a*uMirMix5);
   float reflect5=.11+.50*pow(1.-tilt5,3.);
   outgoingLight=mix(outgoingLight*(1.-.19*wet5),ref5,wet5*reflect5*mix(.53,1.06,_rpPuddle));
 }
 if(uLamp8.x>.001&&face5>.02){
   vec2 delta8=uv5-uCar8.xy;
   float fw8=dot(delta8,uCar8.zw);
   float side8=dot(delta8,vec2(-uCar8.w,uCar8.z));
   if(fw8>1.15&&fw8<16.){
     float beam8=smoothstep(1.15,2.5,fw8)*(1.-smoothstep(4.2,16.,fw8));
     float width8=.32+.209*fw8;
     vec2 pair8=(side8+vec2(-1.,1.)*(.42+.064*fw8))/width8;
     vec2 power8=exp(-pair8*pair8*1.6);
     vec3 flux8=(outgoingLight+vec3(.086,.082,.07))*vec3(1.3,1.19,1.01);
     outgoingLight+=flux8*beam8*(power8.x+power8.y)*uLamp8.x*face5;
   } else if(fw8< -1.04){
     vec2 close8=vec2((abs(side8)-.42)*2.9,(fw8+1.35)*1.61);
     outgoingLight+=vec3(.221,.007,.002)*exp(-dot(close8,close8))*uLamp8.y*face5*(.52+.6*wet5);
   }
 }
 `}
}
#include <output_fragment>`)
      };
    }
    // One low-resolution draw for reflected silhouettes. Keep large faces from the
    // actual static batch, with inexpensive vegetation and window proxies.
    const mirrorScene=new THREE.Scene(), black=new THREE.Color();
    let built=false,faces=0,builder=null,buildSlices=0,maxBuildSliceMs=0;
    const mirrorUniforms={uDark:uni.uDark5,uTint:{value:new THREE.Color()},uLight:{value:new THREE.Vector3()},uLevel:{value:.08}};
    // Approximate the moving silhouettes with a single instanced reflection batch.
    const doubles=new THREE.InstancedMesh(new THREE.SphereGeometry(1,8,5),new THREE.ShaderMaterial({
      uniforms:mirrorUniforms,
      vertexShader:`varying vec3 rgb;uniform float uLevel,uDark;
        void main(){
          vec4 p=instanceMatrix*vec4(position,1.);
          p.y=2.*uLevel-p.y;
          rgb=instanceColor*(.33+.4*max(0.,normal.y))*(1.-uDark*.81);
          gl_Position=projectionMatrix*viewMatrix*p;
        }`,
      fragmentShader:`varying vec3 rgb;void main(){gl_FragColor=vec4(rgb,1.);}`
    }),npcList.length*9+16);
    doubles.frustumCulled=false;mirrorScene.add(doubles);
    const dmy=new THREE.Object3D(),ink=new THREE.Color();
    function double(x,y,z,w,h,d,angle,color){
      dmy.position.set(x,y,z);dmy.scale.set(w,h,d);dmy.rotation.set(0,angle,0);dmy.updateMatrix();
      doubles.setMatrixAt(doubles.count,dmy.matrix);
      doubles.setColorAt(doubles.count++,ink.setHex(color).convertSRGBToLinear());
    }
    function movingReflections(){
      doubles.count=0;
      if(runtime.currentWeather==='rain'){
        for(const p of npcList){
          if(!p.show||Math.hypot(p.x-camera.position.x,p.y+camera.position.z)>54)continue;
          if(p.rig?.level){
            const q=p.rig.points;
            for(const i of [0,1,2,7,8,11,12,13,14]){
              const r=i===2?.12:i<2?.19:.079;
              double(q[i].x,q[i].y,q[i].z,r,r,r,p.yaw,i===2?0x544231:i<9?p.coat:0x243442);
            }
            continue;
          }
          const w=Math.cos(p.yaw),u=Math.sin(p.yaw),x=p.x,z=-p.y,k=.935+(p.id*13%11)*.011;
          double(x,1.16*k,z,.23,.34,.186,p.yaw,p.coat);
          double(x,1.59*k,z,.13,.16,.14,p.yaw,0x544231);
          for(const s of [-1,1]){
            const q=s*.138*Math.sin(p.phase);
            double(x+s*.104*w+u*q,.49*k,z-s*.104*u+w*q,.082,.43,.102,p.yaw,0x243442);
            double(x+s*.106*w+2*u*q,.128,z-s*.106*u+2*w*q,.09,.063,.146,p.yaw,0xcebfa9);
          }
          if(p.canopy)double(x-u*.1,1.97*k,z-w*.1,.62*k,.16,.62*k,0,p.canopy);
        }
        if(runtime.isMounted&&runtime.camMode===4&&!runtime.cinemaActive&&!runtime.activePhotoSpot&&!runtime.loop727.onboard&&runtime.ridingPov!=='fpv'){
          const yaw=runtime.activeVehicle.rotation.y,x=runtime.activeVehicle.position.x,z=runtime.activeVehicle.position.z;
          if(runtime.activeVehicle.userData.type==='sport'){
            const car8=(u,h,w,a,b,c,col)=>double(x+Math.cos(yaw)*u*1.36+Math.sin(yaw)*w*1.48,h*1.3+runtime.activeVehicle.position.y,z-Math.sin(yaw)*u*1.36+Math.cos(yaw)*w*1.48,a*1.36,b*1.3,c*1.48,yaw,col);
            car8(0,.348,0,.687,.284,1.39,0xb21620);
            car8(0,.646,.071,.51,.30,.789,0x2d444a);
            car8(0,.898,.093,.415,.085,.407,0xa71b22);
            for(const sign of [-1,1]){
              for(const axle of [-.729,.732])car8(.49*sign,.239,axle,.146,.237,.246,0x1e2021);
              car8(.32*sign,.389,1.149,.21,.023,.036,0xff3024);
              car8(.36*sign,.341,-1.17,.16,.036,.038,0xf0faf9);
            }
          }else{
          for(const t of [-.57,.57])double(x+Math.sin(yaw)*t,.34,z+Math.cos(yaw)*t,.05,.332,.34,yaw,0x193034);
          double(x,.74,z,.18,.28,.69,yaw,0x077c78);
          double(x,1.28,z,.26,.51,.22,yaw,0x196554);}
        }
      }
      doubles.visible=doubles.count>0;
      if(doubles.visible){doubles.instanceMatrix.needsUpdate=doubles.instanceColor.needsUpdate=true}
    }

    function* build(){
      const pos=[],col=[],attr=[];
      const palette=new Map([[M.terracotta,[.34,.058,.029]],[M.white,[.57,.55,.49]],[M.darkGranite,[.043,.04,.036]],[M.cream,[.43,.34,.25]],[M.glassBlue,[.042,.087,.14]],[M.glassWin,[.06,.10,.15]],[M.hedgeHolly,[.028,.09,.018]],[M.hedgeLoropetalum,[.13,.023,.061]],[M.redGranite,[.23,.03,.02]]]);
      function v(x,y,z,r,g,b,kind){pos.push(x,y,z);col.push(r,g,b);attr.push(kind)}
      function* reflect(geometry,m,start,end,indices=null){
        if(m.transparent||!m.isMeshStandardMaterial||m===M.asphalt||m===M.plazaGranite||m===M.grass)return;
        const geo=geometry.attributes,p=geo.position.array,d=m.vertexColors && geo.color;
        const rgb=palette.get(m)||m.color.toArray(),kind=m===M.glassWin||m===M.glassBlue?1:0;
        for (let t = start; t < end; t += 3) {
          if (t % 768 === 0) yield;
          const i = 3 * (indices ? indices[t] : t);
          const j = 3 * (indices ? indices[t + 1] : t + 1);
          const k = 3 * (indices ? indices[t + 2] : t + 2);
          if (Math.max(p[i+1],p[j+1],p[k+1]) < .35) continue;
          const x=p[j]-p[i],y=p[j+1]-p[i+1],z=p[j+2]-p[i+2];
          const X=p[k]-p[i],Y=p[k+1]-p[i+1],Z=p[k+2]-p[i+2];
          const area=(y*Z-z*Y)**2+(z*X-x*Z)**2+(x*Y-y*X)**2;
          if(area<(p[i]>529&&p[i]<553&&p[i+2]>48&&p[i+2]<65?.003:.28))continue;
          for (const q of [i,j,k]) {
            const index = q / 3;
            v(p[q],p[q+1],p[q+2],d?d.getX(index):rgb[0],d?d.getY(index):rgb[1],d?d.getZ(index):rgb[2],kind);
          }
        }
      }
      for(const o of batchedStaticGrp.children){
        if(!o.isMesh||o.isInstancedMesh)continue;
        const indices = fullTriangleIndex(o.geometry);
        yield* reflect(o.geometry,o.material,0,indices?.length ?? o.geometry.attributes.position.count,indices);
      }
      // The original batch now has empty spans for the entire owner. Include
      // the surviving surfaces and omit the falling panels from cached mirrors.
      for (const {fracture} of runtime.structures.buildings.values()) {
        if (!fracture) continue;
        for (const p of fracture.pieces) {
          if (p.broken) continue;
          for (const {lo,hi,material} of p.spans) yield* reflect(fracture.mesh.geometry,material,lo/3,hi/3);
        }
      }
      // Trees and canopy outlines in the same pass, no per-tree draws.
      let proxies=0;
      for(const {x,y,gone} of camTreeObstacles){
        if(gone)continue;
        if((proxies++%64)===0)yield;
        let h=4.7+1.65*Math.sin(y*31+x*4),w=2.2+.4*Math.cos(y);
        for(let k=0;k<2;k++){
          const a=k?0:w,b=k?w:0;
          for(const [dx,dy] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
            v(x+a*dx,h+dy*w,-y+b*dx,dx,dy,0,2)
          }
        }
      }
      for(const p of glowSprites){
        if((proxies++%64)===0)yield;
        for(const [dx,dy] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]])v(p.x+.65*dx,p.z+.75*dy,-p.y,dx,dy,0,3);
      }
      const geom=new THREE.BufferGeometry();
      yield;
      geom.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));yield;
      geom.setAttribute('tint',new THREE.Float32BufferAttribute(col,3));yield;
      geom.setAttribute('kind',new THREE.Float32BufferAttribute(attr,1));faces=pos.length/9;yield;
      const mat=new THREE.ShaderMaterial({side:THREE.DoubleSide,uniforms:mirrorUniforms,
      vertexShader:`attribute vec3 tint;attribute float kind;uniform float uLevel;varying vec3 rgb5,pt5;varying float type5;
      void main(){rgb5=tint;pt5=position;type5=kind;
        vec3 p=position;p.y=uLevel*2.-p.y;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
      }`,
      fragmentShader:`varying vec3 rgb5,pt5;varying float type5;uniform float uDark;uniform vec3 uTint,uLight;
      void main(){
        float d=distance(cameraPosition,pt5);if(d>210.||pt5.y<.17)discard;
        vec3 n=normalize(cross(dFdx(pt5),dFdy(pt5)));
        float lit=.50+.65*abs(dot(n,uLight));
        vec3 base=rgb5*lit;
        if(type5>2.5){
           float r=length(rgb5.xy);if(r>1.||uDark<.1)discard;
           base=vec3(1.,.66,.26)*2.9*exp(-r*r*5.5)*uDark;
        }else if(type5>1.5){
           if(length(rgb5.xy)>.94+.09*sin(pt5.y*14.+pt5.x*2.))discard;
           base=uTint*(.49+.30*rgb5.y);
        }else if(pt5.y>2.2){
           vec2 uv=vec2((pt5.x+pt5.z)/3.35,pt5.y/3.62);
           if(type5>.5 || (max(abs(fract(uv.x)-.5),abs(fract(uv.y)-.5))<.28)){
             float on=step(.53,fract(sin(dot(floor(uv),vec2(42.1,31.1)))*284.51));
             base=mix(vec3(.075,.131,.17),vec3(.94,.56,.24)*on,uDark);
           }else base*=1.-.91*uDark;
        }else base*=1.-.91*uDark;
        gl_FragColor=vec4(base,1.-smoothstep(95.,209.,d));
      }`});
      mat.extensions.derivatives=true;
      layer=new THREE.Mesh(geom,mat);layer.frustumCulled=false;mirrorScene.add(layer);
    }
    let queued8=false, layer=null, revision=0;
    function syncStructures(){
      if (revision === runtime.structures.revision) return;
      revision = runtime.structures.revision;
      // A completed mirror proxy or a partially sliced build can both hold
      // old triangles. Let the normal, time-sliced warmup repopulate it.
      if (layer) {
        layer.removeFromParent();
        layer.geometry.dispose();
        layer.material.dispose();
        layer = null;
      }
      builder = null;
      built = false;
      faces = 0;
    }
    function prepare(){
      syncStructures();
      if(built)return;
      builder??=build();
      const start=performance.now();
      for(let i=0;i<48;i++){
        if(builder.next().done){built=true;builder=null;break;}
        if(performance.now()-start>=2.0)break;
      }
      maxBuildSliceMs=Math.max(maxBuildSliceMs,performance.now()-start);buildSlices++;
      if(!built&&!queued8&&window.requestIdleCallback){
        queued8=true;
        requestIdleCallback(()=>{queued8=false;if(!built&&runtime.currentQuality!=='low')prepare()},{timeout:140});
      }
    }
    return {
      prepare,
      get stats(){return {faces,pass:uni.uMirMix5.value,extraCalls:uni.uMirMix5.value*(doubles.visible?2:1),shore:lakePts.length,built,buildSlices,maxBuildSliceMs}},
      render(cam){
        syncStructures();
        const driver8=runtime.activeVehicle.userData.type==='sport'&&runtime.isMounted&&runtime.camMode===4&&!runtime.cinemaActive&&!runtime.loop727.onboard&&!runtime.activePhotoSpot;
        const h8=runtime.activeVehicle.rotation.y;
        uni.uCar8.value.set(runtime.activeVehicle.position.x,runtime.activeVehicle.position.z,-Math.sin(h8),-Math.cos(h8));
        uni.uLamp8.value.set(driver8?(runtime.activeVehicle.userData.beam10||0)*.29:0,
            driver8?Math.min(1,runtime.activeVehicle.userData.carBrake.emissiveIntensity*.52):0);
        const p=cam.position,nearLake=p.x>420&&p.x<715&&p.z>-95&&p.z<162;
        uni.uLeaf6.value=runtime.currentSeason==='spring'?1:runtime.currentSeason==='autumn'?-1:0;
        uni.uDark5.value=runtime.lastAtmoSnapshot.nightMix;uni.uMirMix5.value=0;
        uni.uInv5.value.set(1/runtime.renderer.domElement.width,1/runtime.renderer.domElement.height);
        if(runtime.currentQuality==='low')return;
        // Warm up ahead of arrival. Until ready, the water keeps its regular sky reflection.
        if(!built&&(runtime.cinemaActive||runtime.currentWeather==='rain'||(p.x>355&&p.x<770&&p.z>-160&&p.z<220)))prepare();
        if(!built||(runtime.currentWeather!=='rain'&&(!nearLake || !lakeVisible(cam)))||p.y>99)return;
        const width=filmTier(runtime.currentQuality)&&runtime.previewScale>=.8?(runtime.currentQuality==="uhd"?1280:runtime.currentQuality==="qhd"?1024:768):416,height=Math.round(width/Math.max(.7,cam.aspect));
        if(rt.width!==width||rt.height!==height)rt.setSize(width,height);
        const a=runtime.renderer.getClearAlpha(),prev=runtime.renderer.getRenderTarget();runtime.renderer.getClearColor(black);
        mirrorUniforms.uLevel.value=nearLake?.12:.07;
        mirrorUniforms.uTint.value.copy(M.camphorLeaf.color).multiplyScalar(1.-.94*uni.uDark5.value);
        mirrorUniforms.uLight.value.copy(skyDome.uniforms.uSunDir.value);
        movingReflections();runtime.renderer.setClearColor(0,0);runtime.renderer.setRenderTarget(rt);runtime.renderer.render(mirrorScene,cam);
        runtime.renderer.setRenderTarget(prev);runtime.renderer.setClearColor(black,a);uni.uMirMix5.value=1;
      }
    }
  })();
  return clearWater5;
}
