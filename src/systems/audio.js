import { gearForSpeed, engineRpm } from './vehiclePhysics.js';
export function createAudio({ shouldMute, getGroundHeight }, runtime) {
  function startAudio(ctx){
    const output=ctx.createGain(),room=ctx.createBiquadFilter();room.type='lowpass';room.frequency.value=9500;
    output.gain.value=0;output.connect(room).connect(ctx.destination);
    const n=ctx.createBuffer(1,Math.floor(ctx.sampleRate*3.4),ctx.sampleRate),noise=n.getChannelData(0);
    for(let i=0;i<noise.length;i++)noise[i]=Math.random()*2-1;
    const params=(p,v,d=.19)=>p.setTargetAtTime(v,ctx.currentTime,d);
    const srcs=new Set();
    function route(src,pan,end){
      let tail=src;
      if(ctx.createStereoPanner){tail=ctx.createStereoPanner();tail.pan.value=pan;src.connect(tail)}
      tail.connect(end);return tail.pan
    }
    function noiseBus(hz,type='bandpass'){
      const src=ctx.createBufferSource(),eq=ctx.createBiquadFilter(),g=ctx.createGain();
      src.buffer=n;src.loop=true;eq.type=type;eq.frequency.value=hz;eq.Q.value=.72;g.gain.value=0;
      src.connect(eq).connect(g);const pan=route(g,0,output);src.start(0,Math.random()*2.5);srcs.add(src);
      return (v,lr=0,f=hz)=>{params(g.gain,v);if(pan)params(pan,lr);params(eq.frequency,f)}
    }
    const wind=noiseBus(340,'lowpass'),rain=noiseBus(3800),water=noiseBus(810),roll=noiseBus(175),leaves=noiseBus(2500);
    const skid9=noiseBus(1640),motor9=[1,2,3,4,6].map((k,i)=>{
      const osc=ctx.createOscillator(),gain=ctx.createGain();
      gain.gain.value=0;osc.type=i===1?'triangle':'sine';
      osc.connect(gain).connect(output);osc.start();srcs.add(osc);
      return (hz,level)=>{params(osc.frequency,k*hz,.068);params(gain.gain,level*[.064,.039,.014,.011,.006][i],.045)}
    });
    let gear9=0,shift9=0;
    let stride=0,calls=0,chirp=.48,bounce=.18,lap=.32,drip=.19,pedal=.45,prevX=NaN,prevY=NaN,muted=true;
    let snapshot={};
    function pulse(hz,to,d,gain,pan=0,delay=0,kind='sine'){
      if(gain<.0004||srcs.size>36||muted)return;
      const at=ctx.currentTime+delay,end=at+d,node=kind==='noise'?ctx.createBufferSource():ctx.createOscillator(),gainNode=ctx.createGain();
      let src=node;
      if(kind==='noise'){
        node.buffer=n;src=ctx.createBiquadFilter();src.type='bandpass';src.Q.value=.94;node.connect(src)
      }else node.type=kind;
      src.frequency.setValueAtTime(hz,at);src.frequency.exponentialRampToValueAtTime(to,end);
      gainNode.gain.setValueAtTime(.00001,at);gainNode.gain.exponentialRampToValueAtTime(gain,at+Math.min(.016,d*.19));gainNode.gain.exponentialRampToValueAtTime(.00001,end);
      src.connect(gainNode);route(gainNode,pan,output);
      srcs.add(node);node.onended=()=>{srcs.delete(node);node.disconnect();gainNode.disconnect()};
      node.start(at);node.stop(end+.01);calls++;
    }
    function mute(m){
      if(m===muted)return;
      muted=m;output.gain.cancelScheduledValues(ctx.currentTime);params(output.gain,m?0:.64,m?.026:.16);
    }
    function tick(dt){
      mute(shouldMute());if(muted)return;
      const x=runtime.player.x,y=runtime.player.y,t=ctx.currentTime,inside=!!runtime.currentIndoorVenue,wet=runtime.currentWeather==='rain';
      const span=Math.hypot(x-prevX,y-prevY),travel=span<4?span:0;prevX=x;prevY=y;
      const riding=runtime.isMounted&&runtime.camMode===4&&!runtime.loop727.onboard,motion=(riding||runtime.loop727.onboard)?Math.min(1,travel/(Math.max(.01,dt)*9.6)):0;
      const pos=(a,b,r)=>{
        const dx=a-x,dy=b-y,L=Math.hypot(dx,dy);
        return [Math.max(0,1-L/r),Math.min(.94,Math.max(-.94,(dx*Math.cos(runtime.player.yaw)+dy*Math.sin(runtime.player.yaw))/(L+.7)))]
      };
      const [lake,lr]=pos(553,-54,65);
      let court=pos(330,205,58);
      for(const pt of [[520,201,64],[132,119,45],[521,226,63]]){const k=pos(...pt);if(k[0]>court[0])court=k}
      const dusk=runtime.currentHour>18.7;
      params(room.frequency,inside?(runtime.currentIndoorVenue==='library'?1310:3750):10700);
      wind((.08+.028*Math.cos(t*.62)+.2*motion)*(inside?.17:1),.16*Math.sin(t*.21),260+420*motion);
      rain(wet?(inside?.014:.059):0,.06*Math.sin(t*.45));
      water(lake*(.073+.02*Math.sin(t*2.7)),lr);
      roll(motion*(wet?.15:.105),0,145+motion*(wet?1350:420));
      leaves(inside?.0008:.009+Math.sin(t*.7)*.003,Math.sin(t*.70)*.32,1580+260*Math.sin(t*.66));
      if(runtime.camMode===2&&!runtime.loop727.onboard&&runtime.player.z<getGroundHeight(x,y)+.32){
        stride+=travel;if(stride>.776){
          stride=0;pulse(156,59,.105,.036);pulse(inside?448:wet?2200:870,340,.13,.096,0,0,'noise')
        }
      }
      const car9=riding&&runtime.activeVehicle.userData.type==='sport'&&!runtime.doorTransit;
      const kmh=Math.abs(runtime.player.speed)*3.6,g9=car9?gearForSpeed(kmh):0;
      if(g9&&gear9&&gear9!==g9&&t>shift9+.32){shift9=t;pulse(184,53,.105,.067);pulse(743,255,.082,.038,-.13,0,'noise')}
      gear9=g9;
      const rev9=engineRpm(kmh)/30;
      for(const harmonic of motor9)harmonic(rev9+.44*Math.sin(t*12),car9?(.36+Math.min(1,kmh/66)*.57)*(t-shift9<.10?.33:1):0);
      skid9(car9&&runtime.isDrifting?Math.min(.155,.028*Math.abs(runtime.driftSlipLat)):0,0,1370+kmh*8);
      if(riding&&!car9&&motion>.05){
        pedal-=travel;if(pedal<0){pedal=1.26;pulse(1800,670,.035,.016,.09,0,'noise')}
      }
      if(!inside&&!wet&&(chirp-=dt)<0){
        const night=dusk&&runtime.currentSeason!=='winter',pan=.87*Math.sin(11.3*t),f=night?3840:1510+Math.random()*780;
        if(!dusk||night)for(let k=0;k<(night?4:3);k++)
          pulse(f*(1+.092*k),f*(night?1.016:(k%2?.87:1.45)),night?.08:.19,(night?.0065:.014)*(1-.67*motion),pan,k*(night?.096:.163));
        chirp=night?1.7+Math.random()*2:3.2+Math.random()*4.9
      }
      if(lake>0&&(lap-=dt)<0){pulse(980,293,.44,.082*lake,lr,0,'noise');lap=.42+.6*Math.random()}
      if(wet&&(drip-=dt)<0){pulse(2780,1760,.073,.047,Math.random()*1.84-.92,0,'noise');drip=.12+.4*Math.random()}
      if(court[0]>0&&(bounce-=dt)<0&&runtime.currentHour<21.3&&(!wet||runtime.currentIndoorVenue==='gym')&&runtime.currentIndoorVenue!=='library'){
        for(const offset of [0,.48,.904]){
          pulse(167,62,.29,.10*court[0],court[1],offset);
          pulse(860,229,.112,.19*court[0],court[1],offset,'noise')
        }
        bounce=2.6+Math.random()*3.4
      }
      snapshot={wet,lake,court:court[0],inside,motion}
    }
    function weapon(kind, volume) {
      if (kind === 'loaded') {
        pulse(2400, 1200, .065, .23, .28, 0, 'noise');
        pulse(1100, 460, .09, .3, .28, .082, 'noise');
        return;
      }
      if (kind === 'rifle') {
        pulse(242, 65, .128, .24);
        pulse(4150, 470, .14, .81, .12, 0, 'noise');
        pulse(716, 200, .21, .35, -.14, .03, 'noise');
        return;
      }
      if (kind === 'rumble') {
        pulse(172, 46, 1.3, .56 * volume, 0, 0, 'noise');
        pulse(940, 205, .62, .27 * volume, .16, .06, 'noise');
        return;
      }
      const heavy = kind === 'blast', duration = heavy ? 1.35 : kind === 'rpg' ? .64 : .27;
      pulse(heavy ? 102 : 168, 37, duration, .33 * volume);
      pulse(heavy ? 860 : 3100, 84, duration, .87 * volume, 0, 0, 'noise');
      pulse(360, 64, duration * 1.6, .51 * volume, -.14, .056, 'noise');
    }
    return {tick,mute,weapon,wing(){for(let j=0;j<5;j++)pulse(810,240,.17,.088,Math.cos(j)*.58,j*.082,'noise')},
      info:()=>({...snapshot,calls,muted,activeNodes:srcs.size}),
      close(){
        mute(true);for(const s of srcs){try{s.stop(ctx.currentTime+.1)}catch{}}
        srcs.clear();setTimeout(()=>{room.disconnect();output.disconnect()},240)
      }}
  }
  return startAudio;
}
