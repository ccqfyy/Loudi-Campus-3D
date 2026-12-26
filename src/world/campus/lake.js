import * as THREE from 'three';
import { addSlopedRampPrism } from './ramp.js';

export function buildLake({
  structures, MOD, worldGrp, bldGrp, M, addBox,
  addCyl, surveyBlock, pointInPoly2D, distToPolyEdge,
}) {
  // SE Xuehai Lake + Animated Water + Sloped Grass Embankment + Riprap Shore + Balustrades + Octagonal Pavilion
  const lakePts=[[532,-53.8],[533,-48],[536,-43],[542,-38],[548,-35],[560,-32],[565,-29],[568,-23],[571,-13],[574,-10],[594,-10],[600,-13],[612,-17],[619,-23],[620,-30],[619,-39],[621,-53],[620,-68],[616,-71],[605,-69],[598,-65],[592,-60],[586,-56],[581,-54],[576,-56],[572,-61],[569,-68],[563,-71],[551,-71],[543,-70],[537,-67],[533,-62],[532,-58.2]];
  const lShape = new THREE.Shape();
  lakePts.forEach((p, i) => i === 0 ? lShape.moveTo(p[0], p[1]) : lShape.lineTo(p[0], p[1]));
  lShape.closePath();
  const lakeMesh = new THREE.Mesh(new THREE.ShapeGeometry(lShape), M.waterMat); lakeMesh.userData.noBatch = true;
  lakeMesh.rotation.x = -Math.PI / 2;
  lakeMesh.position.y = 0.12;
  worldGrp.add(lakeMesh);

  // Sloped green lawn embankment along north/east shores (photo_11) + stepped granite SW shoreline apron
  const bank6=(()=>{
    const ox=524,oy=-88,nx=63,ny=47,step=2,H=new Float32Array(nx*ny);
    const smooth=(v,a,b)=>THREE.MathUtils.smoothstep(v,a,b);
    const ridge=[[543,-30,1.4],[557,-25,1.5],[568,-5,1.2],[596,-3,1.4],[625,-14,1.5],[629,-41,1.35],[629,-68,.95]];
    const hills=[[636,-44,9,20,1.05],[599,-79,14,6,.82],[537,-18,10,9,1.12]];
    function level(x,y){
      if(y>=3||pointInPoly2D(x,y,lakePts))return -.046;
      const shore=distToPolyEdge(x,y,lakePts);
      let z=0;
      for(const [u,v,a,b,h] of hills)z=Math.max(z,h*Math.max(0,1-((x-u)/a)**2-((y-v)/b)**2)**1.65);
      for(let k=1;k<ridge.length;k++){
        const [u,v,h]=ridge[k-1],[a,b,l]=ridge[k],dx=a-u,dy=b-v;
        const t=Math.min(1,Math.max(0,((x-u)*dx+(y-v)*dy)/(dx*dx+dy*dy)));
        const d=Math.hypot(x-u-t*dx,y-v-t*dy);
        z=Math.max(z,(h+(l-h)*t)*(1-smooth(d,.45,5.87)));
      }
      const limit=smooth(shore,2.6,5.75)*smooth(-y,-3,3)*smooth(646-x,0,4);
      return z*limit*(1+.055*Math.cos(.72*x-.17*y)+.035*Math.sin(y*.83))-.046;
    }
    const pos=[],uv=[],idx=[];
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const x=ox+i*step,y=oy+j*step,k=j*nx+i;
      H[k]=level(x,y);pos.push(x,H[k],-y);uv.push(x*.1,y*.1)
    }
    for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){
      const a=j*nx+i,b=a+1,c=b+nx,d=a+nx;
      if(Math.max(H[a],H[b],H[c],H[d])>0)idx.push(a,b,c,a,c,d);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(idx);g.computeVertexNormals();
    const mesh=new THREE.Mesh(g,M.grass);mesh.receiveShadow=true;worldGrp.add(mesh);
    function height(x,y){
      const u=(x-ox)/step,v=(y-oy)/step;
      if(u<0||v<0||u>=nx-1||v>=ny-1)return 0;
      const i=Math.floor(u),j=Math.floor(v),a=j*nx+i,b=a+1,c=b+nx,d=a+nx,r=u-i,t=v-j;
      return Math.max(0,r>t?H[a]*(1-r)+H[b]*(r-t)+H[c]*t:H[a]*(1-t)+H[c]*r+H[d]*(t-r))
    }
    return {height,faces:idx.length/3};
  })();
  // SW & West lakeside granite promenade apron
  addBox(worldGrp, 525, -56, 0.02, 12, 34, 0.08, M.plazaGranite, 0, false);
  addBox(worldGrp, 547, -76, 0.02, 40, 5, 0.07, M.plazaGranite, 0, false);

  // Natural riprap shoreline rocks & open-baluster white Chinese stone balustrades (open pier entry at i===12!)
  for (let i = 0; i < lakePts.length; i++) {
    if (i === lakePts.length - 1) continue; // Open 4.4m gateway directly onto the pier (y=-58.2..-53.8)!
    const p0 = lakePts[i], p1 = lakePts[(i + 1) % lakePts.length];
    const dx = p1[0] - p0[0], dy = p1[1] - p0[1], segL = Math.hypot(dx, dy);
    const midX=(p0[0]+p1[0])*0.5,midY=(p0[1]+p1[1])*0.5,inX = dy / segL,inY = -dx / segL;

    const steps = Math.max(2, Math.floor(segL / 2.2));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const rx = p0[0] + dx * t + inX * 0.72, ry = p0[1] + dy * t + inY * 0.72;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.56 + (s % 3) * 0.20, 0), M.boulder);
      rock.scale.set(1.30, 0.52, 1.05); rock.position.set(rx, 0.14, -ry); rock.rotation.y = s * 1.1;
      bldGrp.add(rock);
    }
    const ang = Math.atan2(dy, dx);
    addBox(bldGrp, midX, midY, 0.96, segL, 0.14, 0.11, M.white, ang, false);
    addBox(bldGrp, midX, midY, 0.34, segL, 0.14, 0.10, M.white, ang, false);
    const nBal = Math.max(2, Math.floor(segL / 0.75));
    for (let b = 0; b < nBal; b++) {
      const bt = (b + 0.5) / nBal;
      addBox(bldGrp, p0[0] + dx * bt, p0[1] + dy * bt, 0.42, 0.08, 0.08, 0.54, M.white, ang, false);
    }
    for (let s = 0; s <= Math.floor(segL / 3.2); s++) {
      const t = s / Math.max(1, Math.floor(segL / 3.2));
      const px = p0[0] + dx * t, py = p0[1] + dy * t;
      addBox(bldGrp, px, py, 0.20, 0.24, 0.24, 0.96, M.white, 0, true);
    }
  }
  const lotusGrp=new THREE.Group();lotusGrp.userData.noBatch=true;worldGrp.add(lotusGrp);
  const padMaterial=new THREE.MeshStandardMaterial({color:0x477638,roughness:.56,side:THREE.DoubleSide});
  const budMaterial=new THREE.MeshStandardMaterial({color:0xf7a4a4,roughness:.75});
  const petalGeometry=new THREE.SphereGeometry(1,6,4);
  const padGeometry=new THREE.CircleGeometry(1,18,.12,5.96);
  for(let i=0;i<42;i++){
    const a=i*2.39996,r=10+i%7*3.4,lx=582+Math.cos(a)*r*1.2,ly=-46+Math.sin(a)*r*.8;
    if(!pointInPoly2D(lx,ly,lakePts)||distToPolyEdge(lx,ly,lakePts)<1.5)continue;
    const p=new THREE.Mesh(padGeometry,padMaterial);p.rotation.set(-Math.PI/2,0,a);p.scale.set(.24+.035*(i%6),.32,.32);
    p.position.set(lx,.154,-ly);lotusGrp.add(p);
    if(i%4===0)for(let j=0;j<7;j++){
      const u=j*6.283/7,m=new THREE.Mesh(petalGeometry,budMaterial);
      m.scale.set(.047,.098,.036);m.position.set(lx+.062*Math.sin(u),.225,-ly+.062*Math.cos(u));
      m.rotation.set(.71,u,0,'YXZ');lotusGrp.add(m)
    }
  }
  // Match the gentle approach already defined by getGroundHeight.
  addSlopedRampPrism(worldGrp, [524,-54.10,.09],[524,-57.90,.09],[527,-54.10,.50],[527,-57.90,.50],M.plazaGranite,M.darkGranite);
  const applySurvey = surveyBlock(558,-56,541,-56,1,1,0,'hero_pavilion');
  // Pier, Octagonal Island + Open-Baluster Stone Railings + 8 Vermilion Columns + Flared Pagoda Roof + Ridge Ribs!
  addBox(bldGrp, 551, -56, 0.05, 14, 3.8, 0.45, M.plazaGranite, 0, true);
  [-1.7, 1.7].forEach(dy => {
    addBox(bldGrp, 549, -56 + dy, 0.98, 9, 0.12, 0.10, M.white, 0, false);
    addBox(bldGrp, 549, -56 + dy, 0.48, 9, 0.12, 0.10, M.white, 0, false);
    for (let bx = 544.5; bx <= 552.5; bx += 0.8) addBox(bldGrp, bx, -56 + dy, 0.52, 0.08, 0.08, 0.48, M.white, 0, false);
    for (let px = 544.5; px <= 553; px += 2.6) addBox(bldGrp, px, -56 + dy, 0.48, 0.20, 0.20, 0.92, M.white, 0, true);
  });
  addCyl(bldGrp, 558, -56, 0.0, 0.55, 6.2, 6.2, 8, M.plazaGranite, true);
  const endPavilion = structures.begin('hero_pavilion');
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    addCyl(bldGrp, 558 + 3.6 * Math.cos(a), -56 + 3.6 * Math.sin(a), 0.55, 4.1, 0.18, 0.18, 10, M.terracotta);
    if (k !== 4) { // Keep West pier threshold (k=4, a=PI) open for seamless riding onto the pavilion!
      addBox(bldGrp, 558 + 5.7 * Math.cos(a), -56 + 5.7 * Math.sin(a), 0.55, 0.20, 0.20, 0.92, M.white, 0, true);
    }
    const kn = (k + 1) % 8;
    if (k !== 3 && k !== 4) {
      const an = kn * Math.PI / 4;
      const px0 = 558 + 5.7 * Math.cos(a), py0 = -56 + 5.7 * Math.sin(a);
      const px1 = 558 + 5.7 * Math.cos(an), py1 = -56 + 5.7 * Math.sin(an);
      const rl = Math.hypot(px1 - px0, py1 - py0), ra = Math.atan2(py1 - py0, px1 - px0);
      addBox(bldGrp, (px0 + px1) * 0.5, (py0 + py1) * 0.5, 1.32, rl, 0.12, 0.10, M.white, ra, false);
      addBox(bldGrp, (px0 + px1) * 0.5, (py0 + py1) * 0.5, 0.72, rl, 0.12, 0.08, M.white, ra, false);
    }
  }
  addCyl(bldGrp, 558, -56, 3.85, 4.15, 3.7, 3.7, 8, M.terracotta);
  const pavLant = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), M.redRoof);
  pavLant.position.set(558, 3.45, 56); bldGrp.add(pavLant);

  function addFlaredPagodaRoof(zBase, rOut, rMid, rTop, hTot) {
    const specs = [
      [rOut, zBase + 0.52, 0.28],
      [rMid, zBase + 0.05, 0.08],
      [rMid * 0.72, zBase + hTot * 0.36, 0.05],
      [rMid * 0.44, zBase + hTot * 0.68, 0.02],
      [rTop, zBase + hTot, 0.0],
    ];
    const rings = specs.map(([rad, zz, lift]) => {
      const r = [];
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4 + Math.PI / 8;
        r.push([558 + rad * Math.cos(a), -56 + rad * Math.sin(a), zz + lift]);
      }
      return r;
    });
    const roofMesh = new THREE.Mesh(MOD.buildLoftedQuadStrip(rings, true), M.redRoof);
    roofMesh.castShadow = true; roofMesh.receiveShadow = true;
    bldGrp.add(roofMesh);
    // 8 Upturned hip-ridge ribs (垂脊翘角)
    for (let k = 0; k < 8; k++) {
      for (let ri = 0; ri < rings.length - 1; ri++) {
        const pa = rings[ri][k], pb = rings[ri + 1][k];
        const v0 = new THREE.Vector3(pa[0], pa[2] + 0.05, -pa[1]);
        const v1 = new THREE.Vector3(pb[0], pb[2] + 0.05, -pb[1]);
        const dv = v1.clone().sub(v0);
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.11, dv.length() + 0.06, 0.13), M.terracotta);
        rib.position.copy(v0).addScaledVector(dv, 0.5);
        rib.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv.clone().normalize());
        bldGrp.add(rib);
      }
    }
  }
  addFlaredPagodaRoof(4.0, 5.4, 4.2, 2.2, 1.55);
  addFlaredPagodaRoof(5.45, 3.8, 2.8, 0.25, 2.05);
  addCyl(bldGrp, 558, -56, 7.4, 8.5, 0.12, 0.12, 10, M.gold);

  endPavilion();
  applySurvey();
  return { lakePts, bank6, lotusGrp };
}
