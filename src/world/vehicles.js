import * as THREE from 'three';
import { mergeBufferGeos } from '../rendering/merge.js';

// Original modern campus coupe. Nose -Z; footprint, hinge, handle and seating stations are calibrated to the old car.
function buildSportCar() {
  const g=new THREE.Group();g.name="赤霞 GT · 月塘";
  const mat=(color,roughness,metalness=0,envMapIntensity=.58)=>new THREE.MeshStandardMaterial({color,roughness,metalness,envMapIntensity});
  const paint=new THREE.MeshPhysicalMaterial({color:new THREE.Color(.49,.012,.011),roughness:.215,metalness:.53,clearcoat:1,clearcoatRoughness:.095,envMapIntensity:.54});
  const sill=mat(0x0a0c0f,.44,.26),rubber=mat(0x050506,.83),dark=mat(0x030609,.53,.07);
  const indicators=[-1,1].map(()=>new THREE.MeshStandardMaterial({color:0x2b0c02,emissive:0xff5705,emissiveIntensity:0}));
  const reverseLamp=new THREE.MeshStandardMaterial({color:0x293834,emissive:0xe5faff,emissiveIntensity:0});
  const caliper=mat(0xd3580b,.33,.22);
  const tread=document.createElement('canvas');tread.width=128;tread.height=128;
  const tx=tread.getContext('2d');tx.fillStyle='#bcbfc0';tx.fillRect(0,0,128,128);
  tx.strokeStyle='#33383d';tx.lineWidth=4;
  for(const y of [37,52,76,91]){tx.beginPath();tx.moveTo(0,y);tx.lineTo(128,y);tx.stroke()}
  for(let j=-1;j<5;j++)for(const s of [-1,1]){tx.beginPath();tx.moveTo(j*32,64+s*7);tx.lineTo(j*32+16,64+s*19);tx.lineTo(j*32+22,64+s*38);tx.stroke()}
  rubber.bumpMap=new THREE.CanvasTexture(tread);rubber.bumpMap.wrapS=THREE.RepeatWrapping;rubber.bumpMap.repeat.x=13;rubber.bumpScale=.0016;
  const alloy=mat(0xc3c4bc,.22,.58),brakeDisc=mat(0x181b20,.57,.41),leather=mat(0x3c3035,.83,.03);
  const piping=mat(0x9c6251,.69,.07),screen=mat(0x20474d,.30,.45);
  const smoked=new THREE.MeshStandardMaterial({color:new THREE.Color(.008,.019,.027),roughness:.185,metalness:.21,
    envMapIntensity:.35,transparent:true,opacity:.72,depthWrite:false,side:THREE.DoubleSide});
  const clear=()=>smoked;
  const head=new THREE.MeshStandardMaterial({color:0xf4f7ff,emissive:0xcae7ff,emissiveIntensity:.85,roughness:.34,side:THREE.DoubleSide});
  const rear=new THREE.MeshStandardMaterial({color:0xd51e3c,emissive:0xd20c2f,emissiveIntensity:.39,roughness:.41,side:THREE.DoubleSide});
  function mesh(parent,geo,material,x=0,y=0,z=0){
    const o=new THREE.Mesh(geo,material);o.position.set(x,y,z);o.castShadow=!material.transparent&&material!==head&&material!==rear;
    o.receiveShadow=!material.transparent;parent.add(o);return o;
  }
  const box=(m,x,y,z,w,h,d,p=g)=>mesh(p,new THREE.BoxGeometry(w,h,d),m,x,y,z);
  function skin(rows,m,parent=g,flip=false){
    if(rows.length>=3&&rows.length<=6&&rows[0].length>=3){
      const refine=grid=>grid.flatMap((row,i)=>{
        const a=grid[Math.max(0,i-1)],c=grid[i+1],d=grid[Math.min(i+2,grid.length-1)];
        if(!c)return [row];
        return [row,row.map((p,j)=>p.map((v,k)=>(v+c[j][k])*.5625-(a[j][k]+d[j][k])*.0625))];
      });
      rows=refine(refine(rows));
    }
    const pts=rows.flat(2),w=rows[0].length,ix=[];
    for(let j=0;j<rows.length-1;j++)for(let i=0;i<w-1;i++){
      const a=j*w+i,b=a+1,c=a+w,d=c+1;
      if(flip)ix.push(a,b,c,b,d,c);else ix.push(a,c,b,b,c,d);
    }
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
    geo.setIndex(ix);geo.computeVertexNormals();return mesh(parent,geo,m);
  }
  function face(m,points,parent=g){
    const geo=new THREE.BufferGeometry(),ix=[];
    for(let j=1;j+1<points.length;j++)ix.push(0,j,j+1);
    geo.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));geo.setIndex(ix);geo.computeVertexNormals();
    m.side=THREE.DoubleSide;return mesh(parent,geo,m);
  }
  function fin(m,a,b,h,parent=g){
    const [x,y,z]=a,[u,v,w]=b;
    return face(m,[[x,y-h,z],[u,v-h,w],[u,v+h,w],[x,y+h,z]],parent);
  }
  function bar(m,a,b,r,p=g,steps=7){
    const start=new THREE.Vector3(...a), end=new THREE.Vector3(...b),mid=start.clone().lerp(end,.5),dir=end.sub(start);
    const part=mesh(p,new THREE.CylinderGeometry(r,r,dir.length(),steps),m,mid.x,mid.y,mid.z);
    part.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());return part;
  }
  // Wrapped front and rear surfaces, sampled around actual circular wheel cut-outs.
  // Each station: length, half width, shoulder height, hood/quarter crown.
  // Curved transverse stations with continuous longitudinal tangents.
  const nose=[[-1.212,.473,.295,.36],[-1.18,.545,.366,.39],[-1.088,.594,.426,.422],[-.95,.638,.481,.452],
    [-.764,.659,.538,.484],[-.60,.646,.553,.538],[-.482,.613,.554,.568]];
  const tail=[[.562,.617,.555,.579],[.645,.65,.563,.564],[.787,.667,.549,.533],[.94,.652,.52,.494],
    [1.046,.627,.484,.484],[1.118,.601,.456,.472],[1.148,.567,.434,.454]];
  const sample=(sections,z)=>{
    let i=1;while(i<sections.length-1&&sections[i][0]<z)i++;
    const a=sections[i-1],b=sections[i],p=sections[Math.max(0,i-2)],q=sections[Math.min(sections.length-1,i+1)];
    const dz=b[0]-a[0],t=(z-a[0])/dz,u=1-t;
    return [1,2,3].map(j=>a[j]*u*u*(1+2*t)+b[j]*t*t*(1+2*u)+dz*t*u*(u*(b[j]-p[j])/(b[0]-p[0])-t*(q[j]-a[j])/(q[0]-a[0])));
  };
  function body(section,wheelZ,isTail){
    const lo=section[0][0],hi=section.at(-1)[0],zs=section.map(r=>r[0]);
    for(let i=1;i<32;i++)zs.push(lo+(hi-lo)*i/32);
    const radius=.243;
    for(let k=0;k<=24;k++){
      const z=wheelZ+radius*Math.cos(k*Math.PI/24);
      if(z>lo&&z<hi)zs.push(z);
    }
    const list=[...new Set(zs)].sort((a,b)=>a-b);
    const top=(z,f)=>{
      const [w,h,t]=sample(section,z),q=Math.abs(f),ridge=Math.exp(-(((q-.79)/.141)**2));
      return [w*f,THREE.MathUtils.lerp(t,h,q*q)+.019*ridge-.012*Math.pow(q,12)+.006*(1-q),z];
    };
    skin(list.map(z=>[-1,-.966,-.901,-.825,-.778,-.714,-.62,-.49,-.26,0,.26,.49,.62,.714,.778,.825,.901,.966,1].map(f=>top(z,f))),paint);
    for(const side of [-1,1]){
      const band=list.map(z=>{
        const [w,h]=sample(section,z),dz=Math.abs(z-wheelZ);
        const arch=dz<=radius+.00001?.238+Math.sqrt(Math.max(0,radius*radius-dz*dz))/.876:.153;
        const low=Math.min(h-.028,arch),span=h-low;
        return [[side*(w-.015),low,z],[side*(w-.001),low+.007,z],[side*(w+.003),low+span*.28,z],
          [side*(w+.004),low+span*.59,z],[side*w,low+span*.85,z],top(z,side)];
      });
      skin(band,paint,g,side>0);
      skin(band.map(r=>[r[0],[r[0][0]*.82,r[0][1]-.005,r[0][2]]]),dark,g,side<0);
      const seam=list.filter(z=>isTail?z>.844:z<-.574).map(z=>[top(z,side*.515),top(z,side*.523)]);
      for(const row of seam)for(const p of row)p[1]+=.0014;
      skin(seam,sill,g,side<0);
    }
    const [w,h,t]=sample(section,isTail?hi:lo);
    face(paint,[[-w*.85,.157,isTail?hi:lo],[-w,h,isTail?hi:lo],[-w*.69,t-.009,isTail?hi:lo],
      [w*.69,t-.009,isTail?hi:lo],[w,h,isTail?hi:lo],[w*.85,.157,isTail?hi:lo]]);
  }
  body(nose,-.729,false);body(tail,.732,true);
  // Low rails, a tucked undertray and tapered ends make one readable silhouette with the doors closed.
  box(sill,0,.164,.015,1.10,.080,1.106);
  for(const side of [-1,1]){
    skin([[[side*.592,.158,-.54],[side*.618,.168,-.54],[side*.572,.203,-.54]],
          [[side*.592,.151,.47],[side*.610,.172,.47],[side*.568,.206,.47]],
          [[side*.584,.169,.59],[side*.613,.187,.59],[side*.588,.23,.59]]],sill,g,side>0);
  }
  // Recessed split intakes and wraparound daytime running lights.
  const blade=mat(0x11171b,.29,.56);blade.side=THREE.DoubleSide;
  const pearl=new THREE.MeshStandardMaterial({color:0xff7648,emissive:0xff2310,emissiveIntensity:.7,side:THREE.DoubleSide});
  const band10=(m,points,h)=>skin(points.map(([x,y,z])=>[[x,y-h,z],[x,y+h,z]]),m);
  const amber=indicators;
  for(const side of [-1,1]){
    const a=side,S=(x,y,z)=>[a*x,y,z];
    face(dark,[S(.014,.173,-1.22),S(.389,.178,-1.22),S(.319,.29,-1.221),S(.014,.268,-1.221)]);
    face(blade,[S(.349,.284,-1.222),S(.445,.157,-1.221),S(.57,.235,-1.15),S(.545,.332,-1.187)]);
    for(let i=0;i<3;i++)band10(sill,[S(.411,.215+i*.028,-1.226),S(.534,.24+i*.028,-1.19)],.006);
    for(let k=1;k<6;k++)box(sill,a*.055*k,.221,-1.223,.009,.09,.006).rotation.z=-a*.22;
    skin([[S(0,.154,-1.208),S(0,.148,-1.235)],[S(.444,.152,-1.218),S(.46,.142,-1.247)],[S(.59,.184,-1.125),S(.601,.157,-1.15)]],blade);
    const strip=[S(.19,.335,-1.221),S(.36,.349,-1.22),S(.505,.373,-1.19),S(.58,.428,-1.088)];
    band10(dark,strip,.029);
    band10(head,strip.map(([x,y,z])=>[x,y+.014,z-.004]),.0055);
    for(let j=0;j<3;j++)box(head,a*(.359+.035*j),.338+.005*j,-1.222+j*.005,.024,.009,.006);
    box(amber[a<0?0:1],a*.293,.317,-1.224,.116,.009,.009);
    for(let k=0;k<4;k++)band10(dark,[S(.303,.464+k*.009,-.918+k*.035),S(.427,.478+k*.008,-.924+k*.035)],.005);
    // Sculpted rear apron with shadowed diffuser, inset exhaust and fine LED light guide.
    const deck=[S(0,.396,1.168),S(.181,.394,1.169),S(.405,.396,1.167),S(.515,.417,1.152),S(.592,.436,1.119),S(.635,.47,1.017)];
    band10(dark,deck,.049);
    band10(rear,deck.map(([x,y,z])=>[x*1.006,y+.016,z+.005]),.007);
    band10(pearl,deck.slice(1).map(([x,y,z])=>[x*1.007,y+.016,z+.007]),.0023);
    band10(rear,[S(.249,.378,1.174),S(.409,.382,1.173),S(.511,.406,1.159)],.005);
    for(let k=0;k<9;k++)box(rear,a*(.25+.021*k),.386,1.174,.011,.015,.003).rotation.z=-a*.48;
    box(amber[a<0?0:1],a*.392,.36,1.173,.188,.008,.005);
    box(reverseLamp,a*.194,.361,1.173,.052,.009,.005);
    skin([[S(0,.172,1.176),S(0,.269,1.16),S(0,.32,1.154)],
      [S(.266,.133,1.191),S(.237,.258,1.163),S(.229,.287,1.158)],
      [S(.49,.157,1.174),S(.537,.291,1.161),S(.54,.32,1.155)],
      [S(.556,.191,1.128),S(.598,.274,1.104),S(.593,.321,1.107)]],blade);
    for(let j=0;j<3;j++)box(dark,a*(.062+j*.086),.162,1.171,.013,.092,.101).rotation.x=.28;
    for(const x of [.35,.45]){
      const tip=mesh(g,new THREE.CylinderGeometry(.043,.048,.086,24,1,true),alloy,a*x,.225,1.175);tip.rotation.x=Math.PI/2;
      mesh(g,new THREE.CylinderGeometry(.038,.038,.004,24),dark,a*x,.225,1.208).rotation.x=Math.PI/2;
      mesh(g,new THREE.TorusGeometry(.041,.0035,5,24),sill,a*x,.225,1.217);
    }
    skin([[S(0,.469,1.024),S(0,.489,1.131),S(0,.498,1.162)],
      [S(.334,.473,1.013),S(.31,.493,1.126),S(.326,.501,1.157)],
      [S(.541,.49,1.008),S(.541,.506,1.095),S(.552,.522,1.127)]],paint);
    band10(blade,[S(0,.5,1.164),S(.33,.503,1.159),S(.555,.525,1.129)],.006);
    band10(blade,[S(.621,.162,-.49),S(.639,.148,.201),S(.644,.165,.451),S(.628,.2,.576)],.018);
    for(let k=0;k<3;k++)bar(sill,S(.51,.533+k*.015,.832-k*.038),S(.438,.566+k*.016,.825-k*.042),.006);
  }
  box(sill,0,.287,1.17,.282,.094,.024);
  box(alloy,0,.285,1.184,.243,.066,.004);
  box(dark,0,.285,1.188,.234,.058,.004);
  for(const x of [-1,0,1])box(alloy,x*.023,.285,1.192,.012,.032,.005).rotation.z=-.4;
  for(let k=0;k<4;k++)box(blade,0,.539-k*.01,.863+k*.036,.702-k*.026,.013,.02).rotation.x=.23;
  // A continuous, inward-tapered roof and glasshouse, not a lid on top of a box.
  const roof=[[-.243,.349,.909,.939],[-.112,.385,.930,.959],[.103,.393,.929,.958],
    [.296,.372,.899,.935],[.393,.351,.852,.894]];
  skin(roof.map(([z,w,a,b])=>[[-w,a,z],[-w*.79,b-.013,z],[0,b,z],[w*.79,b-.013,z],[w,a,z]]),paint);
  skin([[[-.512,.555,-.590],[-.248,.563,-.609],[0,.565,-.618],[.248,.563,-.609],[.512,.555,-.590]],
    [[-.442,.721,-.449],[-.233,.734,-.462],[0,.741,-.468],[.233,.734,-.462],[.442,.721,-.449]],
    [[-.349,.905,-.244],[-.180,.924,-.253],[0,.932,-.260],[.180,.924,-.253],[.349,.905,-.244]]],clear());
  skin([[[-.349,.856,.389],[-.177,.881,.395],[0,.891,.401],[.177,.881,.395],[.349,.856,.389]],
    [[-.442,.686,.553],[-.202,.702,.570],[0,.710,.583],[.202,.702,.570],[.442,.686,.553]],
    [[-.521,.526,.828],[-.239,.529,.849],[0,.532,.859],[.239,.529,.849],[.521,.526,.828]]],clear());
  for(const side of [-1,1]){
    bar(paint,[side*.51,.555,-.589],[side*.349,.905,-.239],.018);
    bar(sill,[side*.349,.904,-.239],[side*.389,.929,.096],.011);
    bar(sill,[side*.389,.929,.096],[side*.351,.853,.397],.011);
    face(paint,[[side*.355,.847,.373],[side*.510,.558,.619],[side*.546,.525,.825],[side*.352,.856,.406]]);
  }
  // Sculpted seats, a short instrument screen, tunnel and wheel; their seating coordinates are preserved.
  box(sill,0,.455,-.442,.97,.119,.236);box(dark,0,.525,-.458,.92,.036,.214);
  box(screen,-.019,.583,-.417,.184,.105,.019).rotation.x=-.48;
  box(sill,0,.26,.114,.114,.115,.675);
  box(piping,0,.318,.26,.078,.017,.17);
  box(dark,0,.349,-.137,.05,.092,.048).rotation.x=-.34;
  const wheel=mesh(g,new THREE.TorusGeometry(.136,.018,10,36),sill,-.293,.644,-.414);wheel.rotation.x=-.54;
  for(const side of [-1,1]){
    const u=side*.272;
    box(leather,u,.216,.16,.343,.093,.417);box(piping,u,.269,.146,.176,.014,.318);
    for(const a of [-1,1]){
      const wing=box(leather,u+a*.145,.278,.175,.079,.087,.39);wing.rotation.z=a*.21;
      bar(piping,[u+a*.133,.31,.03],[u+a*.133,.573,.331],.008);
    }
    const back=box(leather,u,.477,.370,.33,.431,.105);back.rotation.x=-.16;
    const rest=box(leather,u,.703,.414,.169,.137,.111);rest.rotation.x=-.11;
  }
  const doors=[];
  for(const side of [-1,1]){
    const hinge=new THREE.Group();hinge.position.set(side*.592,0,-.48);g.add(hinge);doors.push(hinge);
    // The old mechanical reference points (hinge and handle) stay exactly where the actor reaches.
    const outside=[[side*.011,.197,.014],[side*.032,.255,.091],[side*.046,.317,.42],
      [side*.043,.351,.838],[side*.014,.258,1.033],[side*.016,.533,1.033],
      [side*.027,.552,.814],[side*.033,.557,.187],[side*.016,.549,.010]];
    skin([[outside[0],outside[1],outside[2],outside[3],outside[4]],
      [[side*.018,.335,.016],[side*.047,.363,.091],[side*.049,.399,.42],[side*.048,.427,.838],[side*.022,.373,1.033]],
      [outside[8],[side*.024,.555,.091],[side*.031,.556,.42],[side*.026,.550,.838],outside[5]]],paint,hinge,side<0);
    face(sill,[[side*.024,.189,.02],[side*.045,.278,.73],[side*.029,.298,1.028],[side*.013,.244,1.02],
      [side*.010,.171,.19]],hinge);
    face(sill,[[-side*.020,.212,.031],[-side*.021,.275,.999],[-side*.020,.520,1.032],[-side*.035,.544,.172],
      [-side*.020,.516,.031]],hinge);
    box(leather,-side*.033,.410,.618,.035,.126,.49,hinge);
    box(piping,-side*.057,.464,.614,.018,.02,.317,hinge);
    box(sill,side*.032,.507,.862,.023,.035,.103,hinge);
    box(alloy,side*.042,.509,.862,.012,.013,.079,hinge);
    box(alloy,-side*.056,.480,.796,.013,.022,.082,hinge);
    bar(sill,[side*.02,.551,.143],[side*.015,.538,1.017],.012,hinge);
    const cw=clear();
    skin([[[side*.017,.554,.184],[side*.014,.551,.644],[side*.010,.539,1.018]],
      [[-side*.204,.908,.280],[-side*.205,.927,.552],[-side*.221,.865,.881]]],cw,hinge,side<0);
    bar(sill,[-side*.02,.556,.162],[side*.055,.607,.145],.013,hinge);
    const mirror=mesh(hinge,new THREE.SphereGeometry(1,16,9),paint,side*.071,.623,.143);
    mirror.scale.set(.078,.034,.051);mirror.rotation.y=side*.16;
    const lens=mesh(hinge,new THREE.SphereGeometry(1,16,8),alloy,side*.072,.623,.171);
    lens.scale.set(.065,.025,.022);lens.rotation.y=side*.16;
    face(dark,[[side*.05,.354,.531],[side*.055,.296,.88],[side*.047,.433,.896],[side*.049,.398,.686]],hinge);
    bar(sill,[side*.049,.301,.812],[side*.049,.4,.798],.006,hinge);
  }
  const steerPivot=new THREE.Group(),wFront=new THREE.Group(),wRear=new THREE.Group(),spins=[],turns=[];
  steerPivot.add(wFront);g.add(steerPivot,wRear);
  for(const front of [true,false])for(const side of [-1,1]){
    const pivot=new THREE.Group(),spin=new THREE.Group();
    pivot.position.set(side*.488,.239,front?-.729:.732);pivot.scale.z=1.30/1.48;pivot.add(spin);
    (front?wFront:wRear).add(pivot);if(front)turns.push(pivot);spins.push(spin);
    const wheelGeo=new THREE.LatheGeometry([new THREE.Vector2(.145,-.119),new THREE.Vector2(.209,-.125),new THREE.Vector2(.230,-.096),
      new THREE.Vector2(.237,-.070),new THREE.Vector2(.237,.069),new THREE.Vector2(.228,.102),
      new THREE.Vector2(.207,.125),new THREE.Vector2(.147,.121)],44);
    mesh(spin,wheelGeo,rubber).rotation.z=Math.PI/2;
    box(caliper,side*.133,.009,.114,.026,.121,.041,pivot);
    for(let k=0;k<5;k++)mesh(spin,new THREE.CylinderGeometry(.005,.005,.007,6),dark,side*.155,.029*Math.cos(1.2566*k),.029*Math.sin(1.2566*k)).rotation.z=Math.PI/2;
    mesh(spin,new THREE.CylinderGeometry(.155,.155,.014,34),brakeDisc,side*.121).rotation.z=Math.PI/2;
    mesh(spin,new THREE.TorusGeometry(.165,.009,6,40),alloy,side*.134).rotation.y=Math.PI/2;
    mesh(spin,new THREE.TorusGeometry(.191,.003,5,40),dark,side*.126).rotation.y=Math.PI/2;
    mesh(spin,new THREE.CylinderGeometry(.048,.048,.024,20),sill,side*.141).rotation.z=Math.PI/2;
    mesh(spin,new THREE.CylinderGeometry(.022,.022,.008,16),alloy,side*.156).rotation.z=Math.PI/2;
    for(let i=0;i<5;i++){
      const a=i*Math.PI*.4;
      for(const fan of [-1,1]){
        const edge=(d,b,w)=>[[-1],[1]].map(([k])=>[side*(.147+.009*Math.sin(d*17)),Math.cos(b)*d-Math.sin(b)*k*w,Math.sin(b)*d+Math.cos(b)*k*w]);
        const rows=[edge(.037,a,.014),edge(.088,a+.086*fan,.009),edge(.16,a+.277*fan,.009)];
        skin(rows,alloy,spin,side<0);skin(rows.map(r=>r.map(p=>[p[0]-side*.009,p[1],p[2]])),sill,spin,side>0);
      }
      for(let j=0;j<4;j++){
        const ang=a+j*.298,rad=j%2?.12:.133;
        mesh(spin,new THREE.CylinderGeometry(.0055,.0055,.003,5),dark,side*.13,Math.cos(ang)*rad,Math.sin(ang)*rad).rotation.z=Math.PI/2;
      }
    }
  }
  alloy.side=sill.side=dark.side=THREE.DoubleSide;
  const legacyPivot=new THREE.Group();g.add(legacyPivot);
  // Brake emission must change on the real lamps after their shared material is attached to both sides.
  g.traverse(o=>{if(o.isMesh&&o.material.color&&o.material.color.equals(rear.color))o.material=rear;});
  // Preserve pivots and optical materials, combine only siblings in local space.
  for(const part of [g,...doors,...spins]){
    const byMat=new Map();
    for(const ch of part.children){
      if(!ch.isMesh||ch===wheel||ch.material.transparent)continue;
      if(!byMat.has(ch.material))byMat.set(ch.material,[]);
      byMat.get(ch.material).push(ch);
    }
    for(const [material,parts] of byMat)if(parts.length>1){
      const geometry=mergeBufferGeos(parts.map(o=>{o.updateMatrix();part.remove(o);return o.geometry.applyMatrix4(o.matrix)}));
      mesh(part,geometry,material);
    }
  }
  g.scale.set(1.36,1.30,1.48);
  g.userData={type:'sport',paint,smoked,indicators,reverseLamp,carWheel:wheel,frontLamp:head,steerPivot:legacyPivot,wFront,wRear,carWheelSpins:spins,carFrontTurns:turns,carBrake:rear,carDoors:doors};
  return g;
}
function buildDetailedVehicle(type, M) {
  if(type==='sport')return buildSportCar();
  const g = new THREE.Group();
  const isScooter = type === "scooter";
  const bodyHex = type === "yellow" ? 0xeab308 : 0x059669;
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyHex, metalness: 0.45, roughness: 0.24, envMapIntensity: 1.35 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.82, roughness: 0.24 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x1c1e24, roughness: 0.72 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.88 });
  const rWheel = isScooter ? 0.21 : 0.30;
  const tireTube = isScooter ? 0.055 : 0.038;

  function buildWheel(zPos) {
    const wg = new THREE.Group();
    // Exact ground contact: center y = rWheel + tireTube
    wg.position.set(0, rWheel + tireTube, zPos);
    const tire = new THREE.Mesh(new THREE.TorusGeometry(rWheel, tireTube, 12, 28), tireMat);
    tire.rotation.y = Math.PI / 2;
    tire.castShadow = true;
    wg.add(tire);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(rWheel - tireTube * 0.65, 0.015, 8, 24), rimMat);
    rim.rotation.y = Math.PI / 2;
    wg.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.095, 10), rimMat);
    hub.rotation.z = Math.PI / 2;
    wg.add(hub);
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.012, 14), rimMat);
    rotor.rotation.z = Math.PI / 2;
    rotor.position.x = -0.042;
    wg.add(rotor);
    const nSpokes = isScooter ? 5 : 10;
    for (let i = 0; i < nSpokes; i++) {
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(isScooter ? 0.016 : 0.0055, isScooter ? 0.018 : 0.0055, (rWheel - 0.03) * 2, 5), rimMat);
      sp.rotation.x = (i * Math.PI) / nSpokes;
      wg.add(sp);
    }
    return wg;
  }

  const wRear = buildWheel(isScooter ? 0.56 : 0.54);
  g.add(wRear);

  const steerPivot = new THREE.Group();
  steerPivot.position.set(0, 0, isScooter ? -0.46 : -0.44);
  g.add(steerPivot);

  const wFront = buildWheel(isScooter ? -0.09 : -0.08);
  steerPivot.add(wFront);

  let dialNeedle = null, brakeL = null, brakeR = null, bellClapper = null, crankPivot = null;

  function addTube(parent, p0, p1, r0, r1, mat) {
    const v0 = new THREE.Vector3(...p0), v1 = new THREE.Vector3(...p1);
    const dv = v1.clone().sub(v0);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, dv.length(), 8), mat);
    m.position.copy(v0).addScaledVector(dv, 0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dv.clone().normalize());
    m.castShadow = true;
    parent.add(m);
    return m;
  }

  if (isScooter) {
    [-0.08, 0.08].forEach(fx => addTube(steerPivot, [fx, 0.27, -0.09], [fx, 0.74, -0.02], 0.022, 0.024, rimMat));
    const fFender = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.29, 0.14, 12, 1, true, -Math.PI * 0.35, Math.PI * 0.7), bodyMat);
    fFender.rotation.z = Math.PI / 2; fFender.rotation.x = -0.35;
    fFender.position.set(0, 0.28, -0.09);
    steerPivot.add(fFender);

    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.54, 0.22), bodyMat);
    shield.position.set(0, 0.63, -0.03);
    shield.rotation.x = -0.18;
    shield.castShadow = true;
    steerPivot.add(shield);

    const drl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.036, 0.03), M.lampBulb);
    drl.position.set(0, 0.81, -0.16);
    steerPivot.add(drl);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), M.lampBulb);
    head.position.set(0, 0.65, -0.15);
    steerPivot.add(head);

    const screen = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.21, 0.02), M.glassBlue);
    screen.position.set(0, 1.03, -0.06);
    screen.rotation.x = -0.35;
    steerPivot.add(screen);

    addTube(steerPivot, [0, 0.74, -0.01], [0, 0.97, 0.02], 0.026, 0.024, M.darkMetal);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8), rimMat);
    bar.rotation.z = Math.PI / 2; bar.position.set(0, 0.98, 0.02);
    steerPivot.add(bar);
    [-0.25, 0.25].forEach(gx => {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.13, 8), gripMat);
      grip.rotation.z = Math.PI / 2; grip.position.set(gx, 0.98, 0.02);
      steerPivot.add(grip);
      addTube(steerPivot, [gx * 0.72, 0.98, 0.02], [gx * 0.95, 1.14, -0.02], 0.008, 0.008, M.darkMetal);
      const mir = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.06, 0.02), M.darkMetal);
      mir.position.set(gx * 0.98, 1.15, -0.02);
      steerPivot.add(mir);
    });
    // Real-time Speedometer Dial & Needle on Scooter Dash
    const dialGrp = new THREE.Group();
    dialGrp.position.set(0.06, 1.028, 0.015);
    dialGrp.rotation.x = -0.56;
    const dialRim = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.049, 0.016, 18), M.darkMetal);
    dialRim.rotation.x = Math.PI / 2;
    dialGrp.add(dialRim);
    const dialFace = new THREE.Mesh(new THREE.CircleGeometry(0.044, 18), M.speedDial);
    dialFace.position.z = 0.009;
    dialGrp.add(dialFace);
    dialNeedle = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.032, 0.004), M.redRoof);
    dialNeedle.geometry.translate(0, 0.012, 0.013);
    dialGrp.add(dialNeedle);
    steerPivot.add(dialGrp);
    const dash = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.075, 0.035), M.glassBlue);
    dash.position.set(-0.04, 1.00, 0.005); dash.rotation.x = -0.52;
    steerPivot.add(dash);
    [-1, 1].forEach(s => {
      const lv = new THREE.Group();
      lv.position.set(s * 0.18, 0.975, 0.01);
      addTube(lv, [0, 0, 0], [s * 0.08, -0.015, -0.042], 0.007, 0.007, rimMat);
      steerPivot.add(lv);
      if (s < 0) brakeL = lv; else brakeR = lv;
    });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.10, 0.74), seatMat);
    deck.position.set(0, 0.26, 0.01); deck.castShadow = true;
    g.add(deck);
    const belly = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.68), bodyMat);
    belly.position.set(0, 0.19, 0.02);
    g.add(belly);
    const batteryBox = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.30, 0.52), bodyMat);
    batteryBox.position.set(0, 0.49, 0.38); batteryBox.castShadow = true;
    g.add(batteryBox);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.11, 0.48), seatMat);
    saddle.position.set(0, 0.68, 0.36); saddle.castShadow = true;
    g.add(saddle);
    const grab = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.016, 6, 12, Math.PI), rimMat);
    grab.rotation.x = Math.PI / 2; grab.position.set(0, 0.69, 0.62);
    g.add(grab);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.04), new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0xef4444, emissiveIntensity: 0.9 }));
    tail.position.set(0, 0.57, 0.66);
    g.add(tail);
    addTube(g, [-0.14, 0.21, 0.18], [-0.22, 0.02, 0.22], 0.012, 0.010, M.darkMetal);
  } else {
    [-0.055, 0.055].forEach(fx => addTube(steerPivot, [fx, 0.34, -0.08], [fx * 0.65, 0.72, 0.01], 0.016, 0.019, bodyMat));
    addTube(steerPivot, [0, 0.72, 0.01], [0, 0.98, 0.06], 0.022, 0.020, rimMat);
    const fFender = new THREE.Mesh(new THREE.CylinderGeometry(0.355, 0.355, 0.072, 14, 1, true, -Math.PI * 0.3, Math.PI * 0.65), bodyMat);
    fFender.rotation.z = Math.PI / 2; fFender.rotation.x = -0.3;
    fFender.position.set(0, 0.34, -0.08);
    steerPivot.add(fFender);

    // Swept handlebars + grips + brake levers + brass bell + phone holder + analog speedometer dial
    [-1, 1].forEach(s => {
      addTube(steerPivot, [0, 0.98, 0.06], [s * 0.21, 0.99, 0.10], 0.014, 0.014, rimMat);
      addTube(steerPivot, [s * 0.21, 0.99, 0.10], [s * 0.29, 0.98, 0.16], 0.019, 0.019, gripMat);
      const lv = new THREE.Group();
      lv.position.set(s * 0.18, 0.975, 0.09);
      const lvBar = addTube(lv, [0, 0, 0], [s * 0.08, -0.015, -0.045], 0.006, 0.006, rimMat);
      steerPivot.add(lv);
      if (s < 0) brakeL = lv; else brakeR = lv;
    });
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), M.gold);
    bell.position.set(0.14, 1.02, 0.07);
    steerPivot.add(bell);
    bellClapper = new THREE.Group();
    bellClapper.position.set(0.14, 1.008, 0.07);
    const clpArm = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.008, 0.010), M.darkMetal);
    clpArm.position.set(-0.018, 0, 0.022);
    bellClapper.add(clpArm);
    steerPivot.add(bellClapper);

    // Analog Speedometer Dial mounted beside stem (angled toward rider for crisp 1P readability)
    const dialGrp = new THREE.Group();
    dialGrp.position.set(0.055, 1.045, 0.065);
    dialGrp.rotation.x = -0.78;
    const dialRim = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.044, 0.016, 16), M.darkMetal);
    dialRim.rotation.x = Math.PI / 2;
    dialGrp.add(dialRim);
    const dialFace = new THREE.Mesh(new THREE.CircleGeometry(0.039, 18), M.speedDial);
    dialFace.position.z = 0.009;
    dialGrp.add(dialFace);
    dialNeedle = new THREE.Mesh(new THREE.BoxGeometry(0.0045, 0.028, 0.003), M.redRoof);
    dialNeedle.geometry.translate(0, 0.010, 0.011);
    dialGrp.add(dialNeedle);
    steerPivot.add(dialGrp);

    const phoneHold = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.018, 0.115), M.darkMetal);
    phoneHold.position.set(-0.08, 1.02, 0.06); phoneHold.rotation.x = -0.4;
    steerPivot.add(phoneHold);
    const phoneScr = new THREE.Mesh(new THREE.PlaneGeometry(0.066, 0.098), M.glassBlue);
    phoneScr.position.set(-0.08, 1.03, 0.061); phoneScr.rotation.x = -Math.PI / 2 - 0.4;
    steerPivot.add(phoneScr);

    // Woven front wire basket + campus notebook & bottle inside
    const bkY = 0.80, bkZ = -0.11;
    const bkBot = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.02, 0.22), M.darkMetal);
    bkBot.position.set(0, bkY - 0.08, bkZ);
    steerPivot.add(bkBot);
    const bkRim = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.022, 0.24), M.darkMetal);
    bkRim.position.set(0, bkY + 0.09, bkZ);
    steerPivot.add(bkRim);
    const bkBook = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.18), new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.7 }));
    bkBook.position.set(-0.03, bkY - 0.055, bkZ); bkBook.rotation.y = 0.18;
    steerPivot.add(bkBook);
    const bkBottle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.15, 10), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, transparent: true, opacity: 0.85 }));
    bkBottle.position.set(0.08, bkY - 0.005, bkZ + 0.02);
    steerPivot.add(bkBottle);
    [-0.13, 0, 0.13].forEach(bx => {
      [-0.10, 0.10].forEach(bz => {
        const st = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.17, 5), M.darkMetal);
        st.position.set(bx, bkY, bkZ + bz);
        steerPivot.add(st);
      });
    });

    const bb = [0, 0.33, 0.11];
    const seatTop = [0, 0.78, 0.25];
    const headTop = [0, 0.76, -0.39];
    const headBot = [0, 0.64, -0.42];
    const rearAxle = [0, 0.34, 0.54];
    addTube(g, headBot, headTop, 0.027, 0.027, bodyMat);
    addTube(g, headTop, seatTop, 0.023, 0.023, bodyMat);
    addTube(g, headBot, bb, 0.026, 0.026, bodyMat);
    addTube(g, bb, seatTop, 0.023, 0.023, bodyMat);
    [-0.045, 0.045].forEach(sx => {
      addTube(g, [sx * 0.4, bb[1], bb[2]], [sx, rearAxle[1], rearAxle[2]], 0.014, 0.012, bodyMat);
      addTube(g, [sx * 0.4, seatTop[1] - 0.06, seatTop[2] + 0.01], [sx, rearAxle[1], rearAxle[2]], 0.013, 0.011, bodyMat);
    });

    const rFender = new THREE.Mesh(new THREE.CylinderGeometry(0.355, 0.355, 0.072, 14, 1, true, -Math.PI * 0.55, Math.PI * 0.75), bodyMat);
    rFender.rotation.z = Math.PI / 2; rFender.position.set(0, 0.34, 0.54);
    g.add(rFender);
    const lockBox = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.07, 0.06), seatMat);
    lockBox.position.set(0, 0.59, 0.38);
    g.add(lockBox);
    const tailRefl = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.045, 0.025), M.redRoof);
    tailRefl.position.set(0, 0.56, 0.76);
    g.add(tailRefl);

    const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.012, 16), rimMat);
    chainring.rotation.z = Math.PI / 2; chainring.position.set(0.045, bb[1], bb[2]);
    g.add(chainring);
    crankPivot = new THREE.Group();
    crankPivot.position.set(0, bb[1], bb[2]);
    g.add(crankPivot);
    const pedalRefs = [];
    [-0.10, 0.10].forEach((px, idx) => {
      const crank = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.16, 0.022), rimMat);
      crank.position.set(px * 0.75, idx ? 0.075 : -0.075, 0);
      crankPivot.add(crank);
      const ped = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.022, 0.07), seatMat);
      ped.position.set(px, idx ? 0.15 : -0.15, 0);
      crankPivot.add(ped);
      pedalRefs.push(ped);
    });
    addTube(g, seatTop, [0, 0.90, 0.29], 0.016, 0.016, rimMat);
    // Contoured ergonomic bicycle saddle
    const saddleRear = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.045, 12), seatMat);
    saddleRear.scale.set(1.0, 1.0, 1.25);
    saddleRear.position.set(0, 0.915, 0.33); saddleRear.castShadow = true;
    g.add(saddleRear);
    const saddleNose = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.055, 0.14, 8), seatMat);
    saddleNose.rotation.x = Math.PI / 2;
    saddleNose.position.set(0, 0.915, 0.24);
    g.add(saddleNose);
    addTube(g, [-0.05, 0.31, 0.24], [-0.14, 0.02, 0.28], 0.010, 0.008, M.darkMetal);
  }

  // First-Person Rider Cockpit Rig (Forearms + Hands + Pedaling Legs, visible in 1P Handlebar mode)
  const riderFpvGrp = new THREE.Group();
  riderFpvGrp.visible = false;
  g.add(riderFpvGrp);
  const sleeveMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xf1c29b, roughness: 0.65 });
  const jeansMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.85 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });

  const armL = new THREE.Group(), armR = new THREE.Group();
  [armL, armR].forEach((arm, idx) => {
    const side = idx === 0 ? -1 : 1;
    // Built along +Z (0..0.50m nominal, dynamically scaled in updateVehicleRig to reach exact grip point!)
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.040, 0.032, 0.25, 10), sleeveMat);
    sleeve.rotation.x = Math.PI / 2; sleeve.position.z = 0.125;
    arm.add(sleeve);
    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.023, 0.21, 10), skinMat);
    forearm.rotation.x = Math.PI / 2; forearm.position.z = 0.345;
    arm.add(forearm);
    const handGrp = new THREE.Group();
    handGrp.position.set(0, 0, 0.485);
    const palm = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.085, 8), skinMat);
    palm.rotation.z = Math.PI / 2;
    handGrp.add(palm);
    const thumb = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.048), skinMat);
    thumb.position.set(-side * 0.032, 0.014, -0.005);
    handGrp.add(thumb);
    arm.add(handGrp);
    riderFpvGrp.add(arm);
  });

  const legL = new THREE.Group(), legR = new THREE.Group();
  [legL, legR].forEach((leg, idx) => {
    const side = idx === 0 ? -1 : 1;
    leg.position.set(side * 0.11, 0.86, 0.28);
    const thigh = new THREE.Group();
    const thMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.055, 0.40, 10), jeansMat);
    thMesh.position.set(0, -0.18, -0.08); thMesh.rotation.x = 0.65;
    thigh.add(thMesh);
    const shin = new THREE.Group();
    shin.position.set(0, -0.31, -0.24);
    const shMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.040, 0.38, 10), jeansMat);
    shMesh.position.set(0, -0.18, 0.03); shMesh.rotation.x = -0.18;
    shin.add(shMesh);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.055, 0.19), shoeMat);
    shoe.position.set(0, -0.37, 0.02);
    shin.add(shoe);
    thigh.add(shin);
    leg.add(thigh);
    leg.userData = { thigh, shin };
    riderFpvGrp.add(leg);
  });

  g.userData = {
    type, steerPivot, wRear, wFront,
    dialNeedle, brakeL, brakeR, bellClapper,
    crankPivot: isScooter ? null : crankPivot,
    riderFpvGrp, armL, armR, legL, legR,
    steerZ: isScooter ? -0.46 : -0.44,
  };
  return g;
}

function updateVehicleRig(veh, steer, brake, pedalPhase, bellTimer, speed, isFpv) {
  const ud = veh.userData;
  if(ud.type==='sport'){
    for(const p of ud.carFrontTurns){
      const radius=2.16/Math.max(.001,Math.abs(Math.tan(steer)));
      p.rotation.y=Math.sign(steer)*Math.atan(2.16/Math.max(.8,radius+Math.sign(steer)*p.position.x*1.36));
    }
    ud.carBrake.emissiveIntensity=brake?2.45:.30;
    ud.carWheel.rotation.z=steer*2.6;
    ud.reverseLamp.emissiveIntensity=speed<-.06?1.7:0;
    ud.smoked.opacity=isFpv?.135:.71;
    const blink=performance.now()%745<365;
    ud.indicators.forEach((m,j)=>m.emissiveIntensity=blink&&(ud.hazards10||(j?steer<-.14:steer>.14))?2.4:0);
    return;
  }
  if (ud.dialNeedle) {
    const kmh = Math.min(35, Math.abs(speed) * 3.6);
    // Needle sweeps clockwise from +135deg to -135deg
    ud.dialNeedle.rotation.z = (Math.PI * 0.75) - (kmh / 35) * (Math.PI * 1.5);
  }
  if (ud.brakeL) ud.brakeL.rotation.y = brake ? 0.28 : 0;
  if (ud.brakeR) ud.brakeR.rotation.y = brake ? -0.28 : 0;
  if (ud.bellClapper) ud.bellClapper.rotation.y = bellTimer > 0 ? Math.sin(bellTimer * 36) * 0.45 : 0;
  if (ud.crankPivot) ud.crankPivot.rotation.x = -pedalPhase;

  if (ud.riderFpvGrp) {
    ud.riderFpvGrp.visible = isFpv;
    if (isFpv) {
      const isSc = ud.type === "scooter";
      const gripX = isSc ? 0.24 : 0.25;
      const gripY = isSc ? 0.985 : 0.985;
      const gripZ = isSc ? 0.02 : 0.135;
      const ca = Math.cos(steer), sa = Math.sin(steer);
      [-1, 1].forEach((side, idx) => {
        const arm = idx === 0 ? ud.armL : ud.armR;
        const sh = new THREE.Vector3(side * 0.22, isSc ? 1.22 : 1.24, isSc ? 0.24 : 0.26);
        const gx = side * gripX * ca + gripZ * sa;
        const gz = ud.steerZ - side * gripX * sa + gripZ * ca;
        const tgt = new THREE.Vector3(gx, gripY + (brake ? -0.01 : 0), gz);
        const reach = sh.distanceTo(tgt);
        arm.position.copy(sh);
        arm.scale.set(1, 1, Math.max(0.75, reach / 0.49));
        arm.lookAt(veh.localToWorld(tgt.clone()));
      });
      [ud.legL, ud.legR].forEach((leg, idx) => {
        if (isSc) {
          leg.userData.thigh.rotation.x = -0.35;
          leg.userData.shin.rotation.x = 0.55;
        } else {
          const ph = pedalPhase + (idx === 1 ? Math.PI : 0);
          leg.userData.thigh.rotation.x = 0.18 + Math.sin(ph) * 0.24;
          leg.userData.shin.rotation.x = 0.22 - Math.cos(ph) * 0.22;
        }
      });
    }
  }
}

export { buildDetailedVehicle, updateVehicleRig };
