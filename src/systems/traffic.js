import * as THREE from 'three';

export function createTraffic({
    camera, filmTier, worldGrp, crash12, bank6, npcList, footways5, pedestrianContacts, nearbyCars,
    getGroundHeight,
  }, runtime) {
  const updateTraffic=(()=>{
    const pi=Math.PI, tau=pi*2, S=THREE.MathUtils.smoothstep;
    const fleet=[],N=npcList.length;
    const fabric = new THREE.MeshStandardMaterial({roughness:.86});
    function layer(g,n,mat=fabric){
      const m=new THREE.InstancedMesh(g,mat,n);m.frustumCulled=false;m.count=0;
      m.castShadow=m.receiveShadow=true;m.userData.noBatch=true;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);worldGrp.add(m);fleet.push(m);return m
    }
    const balls=layer(new THREE.SphereGeometry(1,9,6),N*36+1160);
    const rims8=layer(new THREE.TorusGeometry(.31,.022,5,20),72);
    const bikes8=Array.from({length:16},(_,i)=>({i,s:-1,phase:i,pace:0,offset:0}));
    let visibleBikes8=0;
    const heads6=(()=>{
      const p=[],c=[],ix=[],tau=Math.PI*2;
      function rings(profile,n,color,warp=null){
        let start=p.length/3;
        for(let k=0;k<profile.length;k++){
          const [y,w,d,z=0,x=0]=profile[k];
          for(let j=0;j<n;j++){
            const a=tau*j/n,ss=Math.sin(a),cc=Math.cos(a);
            const delta=warp?warp(k,ss,cc):0;
            p.push(x+w*ss,y+delta,z-d*cc);c.push(...color);
            const v=start+k*n+j,u=start+k*n+(j+1)%n;
            if(k)ix.push(v-n,v,u,u,u-n,v-n);
          }
        }
      }
      const face=[1,1,1],hair=[.028,.034,.05],ink=[.016,.018,.029];
      rings([[-.122,.007,.009,-.066],[-.109,.045,.042,-.051],[-.073,.078,.078,-.024],[-.029,.095,.098,-.009],[.02,.095,.103,0],[.074,.088,.092,.004],[.107,.066,.072,.006],[.128,.01,.016,.01]],16,face);
      rings([[-.077,.101,.103,.012],[.046,.108,.119,.012],[.092,.099,.106,.014],[.128,.075,.091,.013],[.149,.036,.042,.01],[.154,0,0,.012]],16,hair,(k,s,t)=>k===0?Math.max(0,t)*(.124+.024*s-.017*Math.sin(7*s)):(k===1?Math.max(0,t)*.039:0));
      function dot(x,y,z,w,h,d,col){
        rings([[-1,0],[-.47,.86],[.27,.97],[.82,.61],[1,0]].map(([a,b])=>[y+h*a,w*b,d*b,z,x]),7,col)
      }
      for(const k of [-1,1]){
        dot(.094*k,-.022,-.002,.016,.032,.016,face);
        dot(.039*k,.001,-.097,.011,.007,.006,ink);
        dot(.041*k,.022,-.094,.022,.004,.005,hair);
      }
      dot(0,-.03,-.104,.014,.021,.016,[.97,.82,.80]);
      dot(0,-.064,-.101,.022,.004,.004,[.48,.23,.28]);
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
      g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeVertexNormals();
      return layer(g,N+24,new THREE.MeshStandardMaterial({roughness:.77,vertexColors:true}));
    })();
    const suit=layer(new THREE.CylinderGeometry(.87,1,1,8,1,false),N*25+1290);
    const can=new THREE.LatheGeometry([[.005,.235],[.19,.213],[.39,.152],[.575,.018],[.605,-.026],[.59,-.036]].map(p=>new THREE.Vector2(...p)),10);
    const parasol=layer(can,N,new THREE.MeshStandardMaterial({roughness:.54,side:THREE.DoubleSide,flatShading:true}));
    const root=new THREE.Object3D(),part=new THREE.Object3D(),out=new THREE.Matrix4(),palette=new Map();
    function tint(c){
      if(!palette.has(c))palette.set(c,new THREE.Color(c).convertSRGBToLinear());
      return palette.get(c)
    }
    function emit(mesh,c){
      part.updateMatrix();out.multiplyMatrices(root.matrix,part.matrix);
      mesh.setMatrixAt(mesh.count,out);mesh.setColorAt(mesh.count++,tint(c));
    }
    function shape(m,c,x,y,z,w,h,d,rx=0,rz=0,ry=0){
      part.position.set(x,y,z);part.scale.set(w,h,d);part.rotation.set(rx,ry,rz);emit(m,c)
    }
    const unit=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
    function tube(c,x1,y1,z1,x2,y2,z2,w){
      part.position.set((x1+x2)/2,(y1+y2)/2,(z1+z2)/2);
      unit.set(x2-x1,y2-y1,z2-z1);part.scale.set(w,unit.length()+.02,w);
      part.quaternion.setFromUnitVectors(up,unit.normalize());emit(suit,c)
    }
    const tops=[0xebdebe,0x264452,0xb4885c,0x256b65,0xb65141,0x567c95,0x454763,0xe0ad49,0x785a6c,0xdcdfde,0x546d50];
    const shades=[0x9e3529,0x276358,0x29445f,0xd99a48,0x587d9d,0xf0dabc,0x536a5b];
    const hair=[0x201b1b,0x392622,0x281f20],pants=[0x273444,0x30353b,0x586875,0x4d4944];
    const skin=[0xe4b28c,0xd9a37c,0xf2c39b,0xc8936c],cream=0xf5efe1;
    // Smooth garment silhouette, with separate collar, seams and hem.
    const jersey11=layer(new THREE.LatheGeometry(
      [[.001,-.025],[.174,-.026],[.184,-.012],[.186,.016],[.177,.048],[.174,.102],[.169,.143],[.18,.238],[.198,.345],[.199,.411],[.18,.457],[.117,.498],[.081,.506],[.001,.501]].map(v=>new THREE.Vector2(...v)),18),N+28);
    const X11=new THREE.Vector3(),Y11=X11.clone(),Z11=X11.clone(),base11=X11.clone();
    function human11(a,near,rain){
      const b=a.rig,k=pedestrianContacts.scale(a);
      if(b?.level){
        const p=b.points;
        X11.subVectors(p[4],p[3]).normalize();Y11.subVectors(p[1],p[0]).normalize();
        Z11.crossVectors(X11,Y11).normalize();X11.crossVectors(Y11,Z11).normalize();
        base11.copy(p[0]).addScaledVector(Y11,-k*.845);
        root.matrix.makeBasis(X11,Y11,Z11).scale(unit.setScalar(k)).setPosition(base11);
        dress(a,true,false,p);
        return;
      }
      root.position.set(a.x,a.base,-a.y);root.scale.setScalar(k);
      const lean=b?.stumble||0,cs=Math.cos(a.yaw),sn=Math.sin(a.yaw);
      root.rotation.set(lean*.335*(sn*b?.ux-cs*b?.uy)||0,a.yaw,-lean*.31*(cs*b?.ux+sn*b?.uy)||0,'YXZ');
      if (!b && a.fear>0) root.rotation.x=-.16*S(a.fear,0,.8);
      root.updateMatrix();
      dress(a,near,rain&&!b&&!a.fear);
    }
    function limbs11(a,p,coat,denim,face,short,bag){
      const k=a.rig.k;
      const rod=(c,i,j,w)=>tube(c,p[i].x,p[i].y,p[i].z,p[j].x,p[j].y,p[j].z,w*k);
      const ball=(c,i,w,h=w,d=w)=>shape(balls,c,p[i].x,p[i].y,p[i].z,w*k,h*k,d*k);
      if(!a.athlete&&a.id%4!==3)for(const s of [-1,1])tube(bag,.134*s,1.352,.073,.13*s,1.10,-.126,.021);
      root.matrix.identity();
      for(let j=0;j<2;j++){
        ball(coat,3+j,.079);rod(coat,3+j,7+j,.069);ball(coat,7+j,.062);
        rod(short?face:coat,7+j,9+j,short?.045:.055);ball(face,9+j,.05,.063,.049);
        ball(denim,5+j,.092,.096,.107);rod(denim,5+j,11+j,.096);ball(denim,11+j,.086);rod(denim,11+j,13+j,.075);
        const ankle=p[13+j],knee=p[11+j],hip=p[5+j];
        Y11.subVectors(knee,ankle).normalize();Z11.subVectors(hip,knee);
        Z11.addScaledVector(Y11,-Z11.dot(Y11));
        if(Z11.lengthSq()<.00001)Z11.set(Math.sin(a.yaw),0,Math.cos(a.yaw));
        Z11.normalize();X11.crossVectors(Y11,Z11).normalize();Z11.crossVectors(X11,Y11).normalize();
        root.matrix.makeBasis(X11,Y11,Z11).scale(unit.setScalar(k)).setPosition(ankle);
        shape(balls,cream,0,-.016,-.043,.079,.061,.144);
        shape(balls,0x293139,0,-.058,-.044,.081,.021,.146);
        root.matrix.identity();
      }
    }
    function dress(person,near,rain,pose=null){
      const {id:i,phase:f,walk}=person,arm=rain;
      const swing=pose?0:Math.sin(f)*walk,lift=Math.abs(swing)*.033,b=.845+lift;
      const coat=person.cycle?tops[(i*7)%tops.length]:tops[i%tops.length],denim=person.cycle?0x1f3041:pants[(i*3)%4],face=skin[person.cycle?i%4:(i*7)%4],bag=person.cycle?0x364153:shades[(i*5)%7],dark=hair[i%3],cold=runtime.currentSeason==='winter',short=runtime.currentSeason==='summer'&&!rain;
      person.coat=coat;person.canopy=arm?shades[(i*3+2)%7]:0;person.show=true;
      const width6=.92+(i*19%9)*.015+(cold?.06:0),bodySwing=.046*swing;
      const glance=Math.min(1,person.hold*2)*(person.turn6||1)*.73+.068*Math.sin(f*.52);
      if(!near){
        shape(suit,coat,0,b+.242,-.007,.186*width6,.49,.127,.043);
        shape(balls,coat,0,b+.426,-.016,.215,.105,.13);
        shape(balls,face,0,b+.665,-.029,.106,.131,.117);
        shape(balls,dark,0,b+.714,-.005,.112,.107,.126,-.22);
      }else{
        shape(jersey11,coat,0,b,-.006,width6,1,.697,-.04,-bodySwing*.24,bodySwing);
        shape(suit,denim,0,b-.012,0,.174*width6,.067,.113);
        shape(balls,coat,0,b+.028,-.009,.183*width6,.027,.13);
        if(i%3===2){
          shape(suit,cream,0,b+.295,-.017,.193*width6,.036,.136,-.04,-bodySwing*.24,bodySwing);
          shape(suit,bag,0,b+.261,-.017,.19*width6,.022,.133,-.04,-bodySwing*.24,bodySwing);
        }
        shape(suit,face,0,b+.553,-.023,.062,.121,.064,-.11);
        shape(heads6,face,0,b+.662,-.034,1,1,1,.018+.032*Math.sin(f)-.30*person.check8,.018*swing,glance-.14*person.check8);
        shape(balls,cold?0x903929:cream,0,b+.508,-.01,.119,cold?.058:.024,.109);
        if(person.cycle)shape(balls,i%3===1?0xe6b75c:0xe1e3e0,0,b+.750,-.032,.129,.103,.151,-.21);
        else if(i%5===1){
          shape(balls,bag,0,b+.759,-.018,.125,.073,.135,-.15);
          shape(balls,bag,-.094*Math.sin(glance),b+.738,-.035-.10*Math.cos(glance),.117,.013,.10,.09,0,glance);
        }
        if(!short && i%2===0){
          tube(denim,.002,b+.047,-.126,.002,b+.487,-.153,.006);
          tube(cream,-.121,b+.352,-.135,-.077,b+.356,-.145,.012);
        }
        if(cold||i%4===1)shape(balls,coat,0,b+.44,.103,.178,.093,.097,.23);
      }
      if(i%3===0)shape(balls,dark,.088*Math.sin(glance),b+.611,.068,.067,.14,.059,.27+swing*.21);
      if((person.cycle||i%4!==3)&&!person.athlete){
        shape(balls,bag,0,b+.257,.136,.17,.217,.101,-.08);
        if(near)shape(balls,denim,0,b+.18,.208,.126,.084,.05,-.12);
      }
      if(pose){limbs11(person,pose,coat,denim,face,short,bag);return}
      for(const s of [-1,1]){
        if(near){
          shape(balls,coat,.229*s,b+.195,arm&&s===1?-.065:-.014+.123*s*swing,.061,.069,.064);
          if(i%4!==3)tube(bag,.134*s,b+.507,.073,.13*s,b+.255,-.126,.021);
        }
        const grab=arm&&s===1,sway=s*swing;
        const look8=near&&s===1&&!rain?person.check8:0;
        const stagger=person.rig?.stumble||0;
        const elbowZ=grab?-.065:-.014+.123*sway-.094*stagger;
        let wx=grab?.19:.226*s-.12*look8,wy=grab?b+.31:b-.036+.041*Math.abs(sway)+.40*look8,wz=grab?-.30:elbowZ-.065+.103*sway-.25*look8;
        if(stagger){wx+=stagger*s*.257;wy+=stagger*(.42+s*.067);wz-=stagger*.101}
        if(person.athlete||person.fear>0){
          wy+=.262+.083*sway;wz-=.155;
          if(person.ball&&s===1){wy=person.ball;wz=-.369;wx=.317;}
        }
        if(look8>.28){
          shape(suit,0x151f26,wx,wy+.055,wz-.032,.052,.135,.014,-.43);
          shape(suit,0x8bbdcd,wx,wy+.055,wz-.025,.043,.111,.013,-.43);
        }
        tube(coat,.179*s,b+.43,-.01,.233*s,b+.19,elbowZ,.069);
        tube(short?face:coat,.233*s,b+.19,elbowZ,wx,wy,wz,short?.044:.055);
        shape(balls,face,wx,wy-.019,wz,.047,.064,.05);
        // Feet advance with distance, knees bend forward only on the return stroke.
        const raise=Math.max(0,-s*Math.cos(f))*walk;
        const ankle=.088+raise*raise*.145,az=-sway*.281;
        const dy=b-ankle,dz=az-.008,dist=Math.hypot(dy,dz),off=Math.sqrt(Math.max(.0001,.415*.415-dist*dist*.25));
        const ky=(b+ankle)*.5-off*dz/dist,kz=(az+.008)*.5-off*dy/dist;
        tube(denim,.092*s,b+.02,.008,.101*s,ky,kz,.098);
        tube(denim,.101*s,ky,kz,.105*s,ankle,az,.076);
        shape(balls,cream,.106*s,ankle-.023,az-.048,.079,.061,.145,-raise*.36);
        if(near){
          shape(balls,denim,.101*s,ky,kz,.085,.083,.085);
          shape(balls,0x353941,.106*s,ankle-.061,az-.048,.081,.019,.146,-raise*.36);
          shape(balls,denim,.103*s,b-.011,.007,.096,.081,.103);
          shape(balls,coat,.185*s,b+.417,-.015,.067,.068,.071);
        }
      }
      if(arm){
        tube(0x403c39,.191,b+.179,-.3,.057,b+1.21,-.056,.012);
        shape(parasol,shades[(i*3+2)%7],.075,b+.998,-.102,1,1,1,.15,-.045);
        shape(balls,0x403c39,.055,b+1.244,-.072,.024,.035,.024)
      }
    }
    // Use the measured shuttle loop for the road centre. Each rider keeps
    // right and pedals at a cadence proportional to distance travelled.
    // Opposite the shuttle, with a separate outer cycle lane. Batch body panels across cars.
    const panels9=layer(new THREE.BoxGeometry(),560,new THREE.MeshStandardMaterial({metalness:.14,roughness:.32}));
    const rubber9=layer(new THREE.CylinderGeometry(1,1,1,16),96);
    const lights9=layer(new THREE.BoxGeometry(),78,new THREE.MeshBasicMaterial({toneMapped:false}));
    lights9.castShadow=false;
    const cars9=[0xe4dfd5,0x466780,0xabaeb3,0xb45039,0x3d655b,0xeee8db,0x49566c,0xe0ac53].map((paint,i)=>({i,paint,s:-1,speed:4.2,spin:0}));
    let carsSeen9=0,athletesSeen9=0;
    function shadow9(i,x,h,z,yaw,w,d){
      runtime._csDummy.position.set(x,h,z);runtime._csDummy.rotation.set(0,yaw,0);runtime._csDummy.scale.set(w,1,d);
      runtime._csDummy.updateMatrix();runtime.contactShadowIM.setMatrixAt(N+51+i,runtime._csDummy.matrix);
    }
    function town9(t,dt,rain,hr){
      const total=runtime.loop727.dist,point=runtime.loop727.point,night=hr>18.65||hr<6.4;
      carsSeen9=athletesSeen9=0;nearbyCars.length=0;
      for(const car of cars9)if(car.s<0)car.s=(total*car.i/8+42)%total;
      for(const car of cars9){
        const state=car.item12?.status||0;
        if(state===2)continue;
        const {i,paint}=car;
        const p=point(car.s),q=point(car.s-1.5),ahead=point(car.s-9);
        const L=Math.hypot(q.x-p.x,q.z-p.z)||1,u=(q.x-p.x)/L,v=(q.z-p.z)/L;
        const x=p.x-v*2.245,z=p.z+u*2.245,yaw=Math.atan2(-u,-v);
        const bend=Math.abs((ahead.x-p.x)*v-(ahead.z-p.z)*u);
        const dist=(runtime.player.x-x)*u+(-runtime.player.y-z)*v,side=(runtime.player.x-x)*v-(-runtime.player.y-z)*u;
        let target=Math.max(2.85,(rain?5.1:6.45)-bend*1.2);
        const stop=runtime.camMode===4||runtime.doorTransit?5.24:3.52;
        const approaching10=runtime.player.vx*u-runtime.player.vy*v;
        const gap10=dist-stop-Math.max(0,-approaching10)*.28;
        if((runtime.camMode!==4||!runtime.isMounted||Math.abs(runtime.player.speed)<.4)&&dist>-.3&&dist<23&&Math.abs(side)<(runtime.camMode===4||runtime.doorTransit?2.19:1.49)&&runtime.player.z<2.4&&!runtime.loop727.onboard){
          target=Math.min(target,Math.max(0,gap10*1.02));
          if(dist<stop-.35)car.speed=0;
        }
        if(runtime.camMode===2&&runtime.activeVehicle.visible){
          const dx=runtime.activeVehicle.position.x-x,dz=runtime.activeVehicle.position.z-z,front=dx*u+dz*v;
          if(front>0&&front<14&&Math.abs(dx*v-dz*u)<1.96)target=Math.min(target,Math.max(0,(front-4.74)*.96));
        }
        for(const other of cars9)if(other!==car&&!other.item12?.status)target=Math.min(target,Math.max(0,((car.s-other.s+total)%total-6.6)*.83));
        const D=(x-camera.position.x)**2+(z-camera.position.z)**2+camera.position.y**2;
        if(D<148*148)for(const a of npcList){
          if(!a.show||Math.abs(a.x-x)+Math.abs(a.y+z)>17)continue;
          const gap=(a.x-x)*u-(a.y+z)*v;
          if(gap>0&&Math.abs((a.x-x)*v+(a.y+z)*u)<1.52)target=Math.min(target,Math.max(0,(gap-3.55)*.82));
        }
        const braking=target<car.speed-.24||target<.45;
        if(!state){
        car.speed+=THREE.MathUtils.clamp(target-car.speed,-6.5*dt,1.84*dt);
        car.s=(car.s-dt*car.speed+total)%total;car.spin+=dt*car.speed/.302;
        if(!runtime.job&&Math.abs(dist)<16&&Math.abs(side)<12){
          car.cx=x;car.cy=-z;car.sn=-u;car.cs=-v;nearbyCars.push(car);
        }
        if(!runtime.job)crash12.watch(car,'car',x,-z,yaw,u*car.speed,-v*car.speed);
        }
        if(D>(runtime.currentQuality==='low'?86:156)**2||runtime.job)continue;
        const carH=getGroundHeight(x,-z)+.058;
        const held=state?car.item12:null;
        root.position.set(held?.x??x,held?getGroundHeight(held.x,held.y)+.058:carH,held?-held.y:z);
        root.rotation.set(0,held?.yaw??yaw,0);root.scale.setScalar(1);root.updateMatrix();
        carsSeen9++;crash12.pose(car,root);
        if(!state)shadow9(i,x,carH+.054,z,yaw,2.58,4.66);
        else{const b=car.item12.body;shadow9(i,b.x,getGroundHeight(b.x,b.y)+.112,-b.y,yaw+b.turn,2.6,4.42)}
        const trim=0x20272e,glass=night?0x1a2734:0x384e60,roof=i%3===1?1.51:1.37,off=i%3===1?.39:.235;
        const panel=(...args)=>shape(panels9,...args);
        panel(trim,0,.302,0,1.56,.22,3.56);
        panel(paint,0,.561,0,1.73,.446,3.69);
        panel(paint,0,.771,-1.19,1.684,.145,1.216,.087);
        panel(glass,0,(roof+.75)/2,off,1.558,roof-.75,1.66);
        panel(glass,0,(roof+.764)/2,off-1.024,1.539,roof-.68,.114,.617);
        panel(glass,0,(roof+.75)/2,off+1.01,1.551,roof-.68,.139,-.547);
        panel(paint,0,roof,off,1.613,.084,1.77);
        panel(trim,0,.402,-1.852,1.024,.212,.044);
        if(D<62*62){
          for(let j=0;j<3;j++)panel(0x4d5860,0,.337+.055*j,-1.878,1.007,.012,.009);
          panel(0x344f77,0,.42,-1.889,.406,.107,.014);
          panel(0xa5b1b2,0,.63,-1.857,.166,.04,.024);
          for(const sign of [-1,1]){
            panel(trim,sign*.856,.292,0,.045,.088,1.735);
            panel(0xb3bec7,sign*.869,.707,off-.26,.016,.028,.185);
            panel(0xb3bec7,sign*.869,.707,off+.63,.016,.028,.185);
            panel(trim,sign*.72,.393,-1.854,.227,.14,.027);
            panel(0x899397,sign*.732,.38,-1.868,.149,.03,.011);
          }
        }
        panel(trim,0,.575,1.85,1.59,.142,.026);
        panel(0x5e88a6,0,.431,1.859,.402,.119,.036);
        for(const a of [-1,1]){
          panel(paint,a*.777,(roof+.75)/2,off-1.024,.061,roof-.68,.102,.617);
          panel(paint,a*.777,(roof+.75)/2,off+1.01,.103,roof-.68,.143,-.547);
          panel(trim,a*.788,(roof+.75)/2,off-.085,.037,roof-.75,.107);
          panel(paint,a*.868,.883,-.735,.203,.087,.143);
          shape(lights9,night||rain?0xfff4d4:0xc0d6dd,a*.588,.637,-1.849,.419,.095,.042);
          shape(lights9,braking?0xff5038:night?0xeb291c:0x931c14,a*.589,.603,1.873,.441,.083,.029);
          for(const b of [-1,1]){
            shape(rubber9,0x17181b,a*.801,.302,b*1.185,.302,.225,.302,0,pi/2);
            shape(rubber9,0x959ca1,a*.916,.302,b*1.185,.192,.016,.192,0,pi/2);
            if(D<45**2){
              panel(0x39414b,a*.926,.302,b*1.185,.014,.341,.045,car.spin);
              panel(0x39414b,a*.926,.302,b*1.185,.014,.045,.341,car.spin);
            }
          }
        }
      }
      const closed=rain||hr<6||hr>20.8;
      function athlete(i,x,y,yaw,phase,walk,ball=0){
        const a=pedestrianContacts.athletes[i],busy=a.rig||a.home11;
        if(a.hidden12)return;
        if(busy){
          a.delay+=dt;pedestrianContacts.tick(a,dt);if(a.hidden12)return;x=a.x;y=a.y;ball=a.ball=0;
        }else{
          if(closed||(night&&i>=4&&i<10)){a.initial=false;return}
          if(a.initial&&pedestrianContacts.blocked(a,x,y)){
            a.delay+=dt;x=a.x;y=a.y;a.walk=0;
          }else{
            Object.assign(a,{x,y,yaw,phase,walk,ball,initial:true,base:ball?.101:.078});
          }
        }
        const d=(x-camera.position.x)**2+(y+camera.position.z)**2+camera.position.y**2;
        if(d>(runtime.currentQuality==='low'?59:111)**2)return;
        pedestrianContacts.register(a);
        shadow9(i+8,x,a.base+.051,-y,a.yaw,.986,1.28);
        human11(a,d<29*29,false);
        athletesSeen9++;
        if(ball){
          const f=Math.abs(Math.sin(phase)),height=.121+.898*(2*f-f*f);
          shape(balls,0xbb5520,.317,height,-.369,.12,.12,.12);
          shape(balls,0x4d2619,.317,height,-.369,.122,.012,.122,phase*1.8);
        }
      }
      // Same two straights and semicircles as the six marked lanes.
      for(let i=0;i<10;i++){
        const now11=t-pedestrianContacts.athletes[i].delay;
        const R=37.175+1.35*(i%5),L=84.4,H=L+pi*R;
        const speed=2.74+(i%5)*.22,d=(now11*speed+31.1*(i%5)+Math.floor(i/5)*H)%(H*2);
        const b=d%H,sign=d<H?1:-1,angle=Math.max(0,b-L)/R;
        const x=226+sign*R*Math.cos(angle),y=163+sign*(b<L?b-L*.5:L*.5+R*Math.sin(angle));
        athlete(i,x,y,angle+(sign<0?pi:0),now11*speed*2.84+i,1.17);
      }
      for(const [j,x,y] of [[0,145.5,43],[1,521,189],[2,499.33,225]]){
        const now11=t-pedestrianContacts.athletes[10+2*j].delay,phase=now11*4.48+j*2.5,drift=Math.sin(now11*.91+j);
        athlete(10+2*j,x+drift,y-1.2,0,phase,.22,1.055+.165*Math.abs(Math.sin(phase)));
        const other11=t-pedestrianContacts.athletes[11+2*j].delay;athlete(11+2*j,x+Math.sin(other11*.91+j)*.7,y+.85,pi,other11*3.13,.27);
      }
    }
    function passBikes8(dt,rain,hr){
      visibleBikes8=0;
      const ink=0x1f3041,total=runtime.loop727.dist,point=runtime.loop727.point;
      const limit=runtime.currentQuality==='low'?4:rain||hr>20?6:16;
      for(const b of bikes8){
        const state=b.item12?.status||0;
        if(b.rider12){
          const a=b.rider12;
          pedestrianContacts.tick(a,dt);
          if(a.hidden12)b.rider12=null;
          else if((a.x-camera.position.x)**2+(a.y+camera.position.z)**2<135**2)human11(a,true,false);
        }
        if(state===2||(!state&&b.i>=limit))continue;
        const sign=b.i%2?-1:1,lane9=sign<0?3.51:1.88;
        if(b.s<0)b.s=(total*(b.i+.21)/16+14)%total;
        const p=point(b.s),q=point(b.s+sign*1.5);
        const dx=q.x-p.x,dz=q.z-p.z,n=Math.hypot(dx,dz)||1;
        const u=dx/n,v=dz/n,ox=-v,oz=u;
        const gap=(runtime.player.x-p.x)*u+(-runtime.player.y-p.z)*v;
        const side=(runtime.player.x-p.x)*ox+(-runtime.player.y-p.z)*oz;
        if(!state){
        const near=runtime.camMode===2&&gap>-.9&&gap<8&&Math.abs(side-lane9)<1.62;
        b.offset+=((near?.56:0)-b.offset)*Math.min(1,dt*3);
        const speed=near?Math.max(0,(gap-2.32)*.70):(rain?3.3:4.45)+.23*Math.sin(b.i*5);
        b.pace+=(speed-b.pace)*Math.min(1,dt*(near?7:2));
        b.s=(b.s+sign*b.pace*dt+total)%total;b.phase+=b.pace*dt*1.74;
        }
        const x=p.x+ox*(lane9+b.offset),z=p.z+oz*(lane9+b.offset);
        if(!state)crash12.watch(b,'rider',x,-z,Math.atan2(-u,-v),u*b.pace,-v*b.pace);
        const d=(x-camera.position.x)**2+(z-camera.position.z)**2+camera.position.y**2;
        if(d>135**2)continue;
        visibleBikes8++;
        runtime._csDummy.position.set(x,.092,z);runtime._csDummy.rotation.set(0,Math.atan2(-u,-v),0);runtime._csDummy.scale.set(1.22,1,2.38);
        if(state){const q=b.item12.body;runtime._csDummy.position.set(q.x,getGroundHeight(q.x,q.y)+.095,-q.y);runtime._csDummy.rotation.y+=q.turn}
        runtime._csDummy.updateMatrix();runtime.contactShadowIM.setMatrixAt(N+35+b.i,runtime._csDummy.matrix);
        const k=b.i,coat=tops[(k*7)%tops.length],frame=k%3?0xe8a82c:0x307788;
        root.position.set(x,.062,z);root.rotation.set(0,Math.atan2(-u,-v),-.014*Math.sin(b.phase));root.scale.setScalar(1);root.updateMatrix();
        if(state){const at=b.item12;root.position.set(at.x,.062,-at.y);root.rotation.set(0,at.yaw,0);root.updateMatrix()}
        crash12.pose(b,root);
        for(const axle of [-.532,.532]){
          shape(rims8,0x172026,0,.332,axle,1,1,1,0,0,pi/2);
          shape(rims8,0x9ca7aa,0,.332,axle,.913,.913,.5,0,0,pi/2);
          tube(frame,0,.33,axle,0,.844,axle>0?.16:-.407,.026);
          tube(frame,0,.33,axle,0,.318,0,.018);
          if(d<36*36)for(let i=0;i<4;i++){
            const a=i*.7854+b.phase*1.85,ty=.293*Math.cos(a),tz=.293*Math.sin(a);
            tube(0x878884,0,.332+ty,axle+tz,0,.332-ty,axle-tz,.004);
          }
        }
        tube(frame,0,.31,0,0,.863,.16,.027);tube(frame,0,.37,0,0,.733,-.415,.032);
        tube(frame,0,.71,.131,0,.72,-.419,.025);
        tube(ink,0,.831,-.41,0,1.063,-.41,.024);tube(ink,-.237,1.063,-.41,.237,1.063,-.41,.022);
        shape(balls,ink,0,.885,.17,.104,.057,.156);
        if(state)continue;
        shape(balls,coat,0,1.17,.043,.198,.328,.141,-.32);
        shape(balls,0x364153,0,1.185,.176,.153,.225,.101,-.32);
        shape(balls,skin[k%4],0,1.556,-.112,.108,.144,.117,-.15);
        shape(balls,k%3===1?0xe6b75c:0xe1e3e0,0,1.636,-.097,.129,.103,.151,-.21);
        for(const s of [-1,1]){
          const py=.365+s*Math.sin(b.phase)*.165,pz=.017+s*Math.cos(b.phase)*.165;
          const by=.926-py,bz=.14-pz,L=Math.hypot(by,bz);
          const reach=Math.sqrt(Math.max(0,.393**2-L*L*.25))/L;
          const ky=(py+.926)/2+bz*reach,kz=(pz+.14)/2-by*reach;
          tube(ink,.096*s,.926,.14,.125*s,ky,kz,.087);
          tube(ink,.125*s,ky,kz,.121*s,py,pz,.064);
          shape(balls,cream,.122*s,py,pz-.041,.061,.054,.123);
          tube(coat,.16*s,1.377,-.04,.244*s,1.17,-.184,.064);
          tube(coat,.244*s,1.17,-.184,.207*s,1.065,-.414,.051);
          shape(balls,skin[k%4],s*.207,1.074,-.417,.046,.042,.05);
        }
      }
    }
    const flock=[[260,-151,8],[276.9,-206.4,6],[362,24,5],[526,-60,4]].map(([x,y,n],i)=>({x,y,n,i,t:-1,side:1}));
    const frustum = new THREE.Frustum(), viewProjection = new THREE.Matrix4();
    const personBounds = new THREE.Sphere();
    let keepRadius, shadowRevision = -1;
    function inView(x, y, height, distanceSq) {
      if (distanceSq <= keepRadius * keepRadius) return true;
      personBounds.center.set(x, height + 1, -y);
      personBounds.radius = 2.2;
      return frustum.intersectsSphere(personBounds);
    }
    let nearCount=0,visible=0,underCover=0,active=0,disturbed=0;
    function birds(time,dt,observer){
      for(const g of flock){
        const d=Math.hypot(g.x-runtime.player.x,g.y-runtime.player.y);
        if(g.t<0&&d<(runtime.bellTimer>0?18:5.1+Math.min(6,Math.abs(runtime.player.speed)*.60))&&observer){
          g.t=0;g.side=runtime.player.x<g.x?1:-1;
          if(runtime.ambientOn&&typeof runtime.wingbeat5==='function'&&runtime.currentWeather!=='rain'&&runtime.currentHour<19.5)runtime.wingbeat5()
        }
        if(g.t>=0){
          g.t+=dt;
          if(g.t>7.4&&d<8)g.t=3.72;
          if(g.t>8.5)g.t=-1;
        }
        if(runtime.currentWeather==='rain'||runtime.currentHour>19.5||Math.hypot(g.x-camera.position.x,g.y+camera.position.z)>68)continue;
        for(let k=0;k<g.n;k++){
          const i=g.i*11+k;
          const t=Math.max(0,g.t-.073*k),flight=Math.max(0,Math.min(1,t/7.95)),a=flight*tau,f=Math.sin(flight*pi);
          const flap=Math.sin(t*25+i*2.1);
          const x=g.x+Math.cos(i*8.714)*(1.09+.18*k)+g.side*(g.i===1?2.75:4.6)*Math.sin(a)*f;
          const y=g.y+Math.sin(i*4.327+1.4)*(1.43+.19*k)+(g.i===1?5:3.3)*Math.sin(a);
          const z=(g.i===0?.103:g.i===1?.065:g.i===2?.061:.102)+f*(3.94+.43*k)+Math.sin(flight*pi*2)**2*1.7;
          const fly=S(f,0,.18),bob=Math.max(0,Math.sin(time*3.2+i*5))*(1-fly);
          root.position.set(x,z,-y);root.scale.setScalar(.94+.09*Math.cos(i));root.rotation.set(0,fly>.08?Math.atan2(-g.side*Math.sin(1.5*a),Math.cos(a)):i*1.923+.24*Math.sin(i+time),0);root.updateMatrix();
          const feather=k%3===0?0xf0eee7:0x838e98,ink=k%3===0?0xb7ae9f:0x34434b;
          shape(balls,feather,0,.148,0,.103,.096,.202,.14);
          shape(balls,ink,0,.248-.144*bob,-.155-.065*bob,.068,.082,.076);
          shape(balls,0xc2844a,0,.23-.155*bob,-.238-.059*bob,.023,.018,.043);
          shape(balls,ink,0,.161,.177,.083,.022,.122,-.20);
          for(const s of [-1,1]){
            shape(balls,ink,s*(.078+.172*fly),.16+.16*flap*fly,.024,.062+.152*fly,.038,.131,0,(.87*fly*flap-.32*(1-fly))*s);
            if(fly<.7)tube(0x9d5939,s*.029,.11,0,s*.035,.006,-.02,.011);
          }
          if(fly>.1)disturbed++;
          runtime._csDummy.position.set(x,g.i===0?.118:g.i===1?.082:.112,-y);runtime._csDummy.rotation.set(0,0,0);
          runtime._csDummy.scale.set(.56*(1-fly),1,.54*(1-fly));runtime._csDummy.updateMatrix();
          runtime.contactShadowIM.setMatrixAt(1+N+g.i*8+k,runtime._csDummy.matrix);
        }
      }
    }
    const blank=new THREE.Matrix4().makeScale(0,0,0);
    const read=(a,d)=>{
      const L=a.way.length;d=(d+L)%L;
      let s=a.way.segments.find(k=>k.end>d)||a.way.segments[0];
      const v=s.l+d-s.end;
      return {x:s.x+v*s.dx,y:s.y+v*s.dy,dx:s.dx,dy:s.dy};
    };
    window.__campusLife=()=>({cars:carsSeen9,athletes:athletesSeen9,cyclists:visibleBikes8,walkers:active,visible,umbrellas:underCover,flock:disturbed,near:nearCount,lanes:footways5.length,renderBatches:fleet.filter(m=>m.count).length});
    return (now,dt)=>{
      for(const m of fleet)m.count=0;
      nearCount=visible=active=disturbed=underCover=0;
      const rain=runtime.currentWeather==='rain',hr=runtime.currentHour;
      const dark=S(hr,18.75,22.6),classHour=.38*Math.exp(-((hr-11.85)**2)*8)+.41*Math.exp(-((hr-16.94)**2)*7)+Math.exp(-((hr-9)**2)*.57)+Math.exp(-((hr-14.3)**2)*1.24);
      const food=Math.exp(-((hr-12)**2)*1.32)+Math.exp(-((hr-17.9)**2)*1.4);
      const play=Math.exp(-((hr-17.7)**2)*.29);
      const observer=runtime.camMode===2||runtime.camMode===4||runtime.loop727.onboard;
      // Retain nearby shadow casters and all pedestrians visible in the rear camera.
      const low = runtime.currentQuality === 'low';
      const mirror = runtime.ridingPov === 'fpv' && runtime.activeVehicle.userData.type === 'sport';
      const pedestrianRange = (low ? 82 : filmTier(runtime.currentQuality) ? 157 : 122) ** 2;
      keepRadius = mirror ? 50 : low ? 5 : 25;
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      for(let i=1;i<runtime.CS_DYNAMIC_OFFSET;i++)runtime.contactShadowIM.setMatrixAt(i,blank);
      if(runtime.walkRig.visible&&runtime.camMode===2&&!runtime.doorTransit){
        for(let j=0;j<2;j++){
          const trace=runtime.gait.trace[j];
          if(!trace)continue;
          const [x,h,z]=trace.ankle,g=getGroundHeight(x,-z);
          const f=Math.max(.16,1-Math.max(0,h-g-.077)*2.75);
          runtime._csDummy.position.set(x,g+(g>.01?.016:.106),z);
          runtime._csDummy.rotation.set(0,runtime.player.yaw,0);runtime._csDummy.scale.set(.61*f,1,.92*f);
          runtime._csDummy.updateMatrix();runtime.contactShadowIM.setMatrixAt(N+33+j,runtime._csDummy.matrix);
        }
      }
      crash12.advance(dt);pedestrianContacts.start(dt);
      for(const a of npcList){a.show=false;if(a.hidden12)continue;
        const w=a.way,k=w.use;
        let density=k==='meal'?.27+.78*food:k==='sport'?.35+.64*play:k==='class'?.53+.53*classHour:k==='gate'?.88:k==='lake'?.75:.86;
        if(!a.rig&&!a.home11&&!a.fear&&a.priority>density*(1-.78*dark)*(rain?.84:1))continue;
        active++;
        if(a.rig||a.home11){
          pedestrianContacts.tick(a,dt);if(a.hidden12)continue;
        }else{
          const reading=!a.fear&&!rain&&a.id%6===1&&Math.sin(now*.42+a.id*1.77)>.925;
          a.check8=(a.check8||0)+((reading?1:0)-(a.check8||0))*Math.min(1,dt*5);
          const panic=S(a.fear||0,0,.85);
          const sign=a.fear?a.escape:1;
          const pace=a.speed*(rain?1.19:1)*(1+panic*1.95),step=pace*dt*(1-a.check8*.93);
          let p=read(a,a.d+sign*step);
          if(a.yaw!==null&&pedestrianContacts.blocked(a,p.x,p.y)){
            p=read(a,a.d);a.walk=0;
          }else{
            a.walk=dt?step/(dt*pace)*(1+panic*.22):0;
            a.d=(a.d+sign*step+w.length)%w.length;a.phase+=step*(4.49-panic*1.16);
          }
          a.x=p.x;a.y=p.y;
          const ahead=read(a,a.d+sign*.41),yaw=Math.atan2(p.x-ahead.x,ahead.y-p.y);
          if(a.yaw===null)a.yaw=yaw;
          a.yaw+=Math.atan2(Math.sin(yaw-a.yaw),Math.cos(yaw-a.yaw))*Math.min(1,dt*11);
          a.base=(a.x>=350.81&&a.x<=373.19&&a.y>31.7&&a.y<84)?getGroundHeight(a.x,a.y):Math.max(w.h,bank6.height(a.x,a.y),getGroundHeight(a.x,a.y));
        }
        const x=a.x,y=a.y,footZ6=a.base,D=(x-camera.position.x)**2+(y+camera.position.z)**2+camera.position.y**2;
        if (D > pedestrianRange) continue;
        pedestrianContacts.register(a);
        if((x-runtime.player.x)**2+(y-runtime.player.y)**2<36)nearCount++;
        // Traffic, reflections and contact queries still need off-screen walkers.
        const i = a.id, c = tops[i % tops.length];
        const umbrella = rain && !a.rig && !a.fear;
        if (umbrella) underCover++;
        if (!a.rig && !runtime.cinemaActive && !runtime.spotCamTransition && !inView(x, y, footZ6, D)) {
          a.show = true;
          a.coat = c;
          a.canopy = umbrella ? shades[(i*3+2)%7] : 0;
          continue;
        }
        visible++;
        const down=a.rig?.level,fade=a.rig?.flying?.52:1;
        runtime._csDummy.position.set(x,footZ6+.022,-y);runtime._csDummy.rotation.set(0,a.yaw,0);runtime._csDummy.scale.set(fade*(down?1.48:.85),1,fade*(down?1.88:1.02));runtime._csDummy.updateMatrix();
        runtime.contactShadowIM.setMatrixAt(1+a.id,runtime._csDummy.matrix);
        if(D>(low?26:52)**2&&!a.rig&&!a.fear){
          root.position.set(x,footZ6,-y);root.scale.setScalar(pedestrianContacts.scale(a));
          root.rotation.set(0,a.yaw,0);root.updateMatrix();
          shape(suit,c,0,1.116,0,.218,.59,.147);
          shape(balls,hair[i%3],0,1.487,-.024,.12,.144,.123);
          for(const s of [-1,1])tube(pants[i%4],.088*s,.848,0,.096*s,.026,-s*.25*Math.sin(a.phase),.092);
          if(rain)shape(parasol,shades[(i*3+2)%7],.075,1.855,-.102,1,1,1,.15,-.045);
          a.show=true;a.coat=c;a.canopy=rain?shades[(i*3+2)%7]:0;
        } else human11(a, D < (low ? 16 : 28) ** 2, rain);
      }
      passBikes8(dt,rain,hr);
      town9(now,dt,rain,hr);
      birds(now,dt,observer);
      for(const m of fleet){
        m.visible=m.count>0;
        if(m.visible){
          m.instanceMatrix.updateRange.count=m.count*16;m.instanceColor.updateRange.count=m.count*3;
          m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;
        }
      }
      // Static street shadows follow the dynamic prefix in the same buffer.
      // Crashes can invalidate a static entry even while the camera is still.
      const shadows = runtime.contactShadowIM.instanceMatrix;
      shadows.updateRange.count = shadowRevision === crash12.revision ? runtime.CS_DYNAMIC_OFFSET * 16 : -1;
      shadowRevision = crash12.revision;
      shadows.needsUpdate = true;
    }
  })();
  return updateTraffic;
}
