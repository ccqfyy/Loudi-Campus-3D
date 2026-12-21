import * as THREE from 'three';

export function createReplay({
    scene, buildMergedVehicleGeo, getGroundHeight, player, makeCourier, $id, getLocal, putLocal,
    bestKey, timeLabel,
  }, runtime) {
  const replay=(()=>{
    const flag=$id('ghost-toggle'),line=$id('ghost-line');
    let enabled=getLocal('echo.visible')!=='0', previous=null,frame=0;
    const shade=new THREE.MeshBasicMaterial({color:0x77f6e2,transparent:true,opacity:.29,depthWrite:false,toneMapped:false});
    const echo=new THREE.Group();echo.rotation.order="YXZ";echo.visible=false;scene.add(echo);
    const pose=makeCourier(shade);
    const tires=new THREE.Mesh(buildMergedVehicleGeo('sport'),shade);echo.add(tires);
    const cap=document.createElement('canvas');cap.width=384;cap.height=96;
    const ink=cap.getContext('2d');
    ink.fillStyle='#123d3edb';ink.beginPath();if(ink.roundRect)ink.roundRect(1,1,382,94,46);else ink.rect(1,1,382,94);ink.fill();
    ink.font='bold 47px sans-serif';ink.textAlign='center';ink.fillStyle='#a1ffe9';ink.fillText('个人最佳',192,65);
    const tex=new THREE.CanvasTexture(cap);tex.encoding=THREE.sRGBEncoding;
    const caption=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,transparent:true,depthWrite:false,toneMapped:false}));
    echo.add(caption);caption.position.y=2.21;caption.scale.set(1.15,.288,1);
    function hide(){echo.visible=false;pose(0,null)}
    function apply(){flag.textContent='纪录影子 · '+(enabled?'开':'关');flag.setAttribute('aria-pressed',String(enabled));if(!enabled)hide()}
    flag.onclick=()=>{enabled=!enabled;apply();putLocal('echo.visible',enabled?'1':'0')};apply();
    function load(){
      try{
        const x=JSON.parse(getLocal('echo.'+bestKey()));
        if(x&&x.v===2&&x.path.length>1&&x.path.length<=6500&&x.path.every(p=>Array.isArray(p)&&p.length===7&&p.every(Number.isFinite))&&
          x.splits.length===runtime.job.r.stops.length&&x.splits.every(Number.isFinite))return x;
      }catch{}
      return null
    }
    function start(){
      hide();frame=0;previous=load();runtime.job.splits=[];runtime.job.path=[];runtime.job.interval=85;runtime.job.steerState=0;
      echo.userData.type=runtime.activeVehicle.userData.type;
      tires.geometry=buildMergedVehicleGeo(echo.userData.type);
      line.textContent=previous?'最佳 '+timeLabel(previous.time):'首轮留影';
      line.style.color='#a3f4e6';
    }
    function record(force){
      if(!runtime.job.start)return;
      const a=runtime.job.path,ms=Math.round(runtime.job.elapsed),p=a[a.length-1];
      if(!force&&p&&ms-p[0]<runtime.job.interval)return;
      if(a.length>=6400){runtime.job.path=a.filter((p,i)=>i%2===0);runtime.job.interval*=2}
      runtime.job.path.push([ms,Math.round(player.x*100),Math.round(player.y*100),Math.round(player.yaw*1000),Math.round(player.lean*1000),Math.round(runtime.pedalPhase*100),Math.round(player.steer*1000)])
    }
    function tick(now){
      record(false);
      if(!previous||!enabled||!runtime.job.start||runtime.job.elapsed>previous.time){hide();return}
      const a=previous.path,ms=runtime.job.elapsed;
      while(frame<a.length-2&&a[frame+1][0]<=ms)frame++;
      const pa=a[frame],pb=a[frame+1];
      // A return to a checkpoint is a cut, not a high-speed trip through buildings.
      const f=pb[0]-pa[0]>1400?0:THREE.MathUtils.clamp((ms-pa[0])/Math.max(1,pb[0]-pa[0]),0,1);
      const mix=i=>pa[i]+(pb[i]-pa[i])*f;
      const wrap=(i,n)=>pa[i]/n+Math.atan2(Math.sin((pb[i]-pa[i])/n),Math.cos((pb[i]-pa[i])/n))*f;
      const x=mix(1)/100,y=mix(2)/100,d=Math.hypot(player.x-x,player.y-y);
      if(d<.68||d>160){hide();return}
      echo.visible=true;echo.position.set(x,getGroundHeight(x,y),-y);
      echo.rotation.set(0,wrap(3,1000),mix(4)/1000);
      shade.opacity=.26*THREE.MathUtils.smoothstep(d,.68,2.2);
      caption.visible=d>1.35;
      const sz=THREE.MathUtils.clamp(.063*d,1.15,4);caption.scale.set(sz,sz*.25,1);caption.position.y=2.05+sz*.18;
      pose(now/1000,echo,wrap(5,100),mix(6)/1000);
    }
    function delta(t,i){
      if(!previous)return '—';
      const n=t-previous.splits[i];
      return Math.abs(n)<10?'持平':(n<0?'快 ':'慢 ')+(Math.abs(n)/1000).toFixed(2)+' 秒'
    }
    function split(){
      const t=Math.round(runtime.job.elapsed),i=runtime.job.idx;runtime.job.splits.push(t);
      if(previous){line.textContent=delta(t,i);line.style.color=t>previous.splits[i]?'#ffc59e':'#9df7da'}
      else line.textContent='已过 '+(i+1)+' 站';
    }
    function save(){
      record(true);
      if(!previous||runtime.job.elapsed<previous.time){
        putLocal('echo.'+bestKey(),JSON.stringify({v:2,time:Math.round(runtime.job.elapsed),splits:runtime.job.splits,path:runtime.job.path}))
      }
      let body='<div class="splits"><div><span>到站累计</span><span>本次</span><span>'+(previous?'对比影子':'分段用时')+'</span></div>';
      runtime.job.splits.forEach((t,i)=>{
        const name=runtime.job.r.points[runtime.job.r.stops[i]][2];
        const right=previous?delta(t,i):((t-(runtime.job.splits[i-1]||0))/1000).toFixed(2)+' 秒';
        body+='<div><span>'+(i+1)+'　'+name+'</span><span>'+timeLabel(t)+'</span><span class="'+(previous?(t>previous.splits[i]?'later':'better'):'')+'">'+right+'</span></div>'
      });
      return body+'</div>'
    }
    return {hide,start,tick,split,save,record};
  })();
  return replay;
}
