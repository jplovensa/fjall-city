const clamp=value=>Math.max(0,Math.min(1,value));
export const easeTraffic=value=>{const t=clamp(value);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
const wrap=yaw=>Math.atan2(Math.sin(yaw),Math.cos(yaw));
export const incidentDuration=6.65;
export const reactionTime=2.35;

function at(stop,localX,localZ) {
  const sin=Math.sin(stop.yaw),cos=Math.cos(stop.yaw);
  return {x:stop.x+cos*localX+sin*localZ,z:stop.z-sin*localX+cos*localZ};
}

// Test the whole pull-over and the driver side against real driving and walkway surfaces.
export function planTrafficStop(navigation,car,player,sample) {
  for (const distance of [5.5,3.4,1.8,.5]) {
    for (const offset of [1.24,1.78,.48]) {
      const lane=sample(car.along+distance*car.direction,-offset*car.direction);
      const stop={...lane,y:navigation.vehicleGround(lane.x,lane.z,car.y+.74)};
      if (stop.y===null || Math.hypot(stop.x-player.x,stop.z-player.z)<3.4) continue;
      let prev=car;
      let clear=true;
      for (let i=1;i<=10;i++) {
        const t=i/10,x=mix(car.x,stop.x,t),z=mix(car.z,stop.z,t);
        const yaw=car.yaw+wrap(stop.yaw-car.yaw)*t;
        const y=navigation.vehicleGround(x,z,prev.y+.55);
        if (y===null || Math.abs(y-prev.y)>.45 ||
            navigation.vehicleBlocked(x,y,z,yaw,prev.x,prev.z,prev.yaw)) {
          clear=false;break;
        }
        prev={x,y,z,yaw};
      }
      if (!clear) continue;
      for (const side of [-1,1]) {
        const exit=at(stop,side*1.51,-.47), stand=at(stop,side*1.93,-1.58);
        const doorCorner=at(stop,side*1.66,-.05);
        let safe=true;
        for (const {x,z} of [doorCorner,exit,{x:mix(exit.x,stand.x,.5),z:mix(exit.z,stand.z,.5)},stand]) {
          const floor=navigation.walkHeight(x,z,stop.y+.66);
          if (floor===null || Math.abs(floor-stop.y)>.59 || navigation.blocksWalking(x,floor,z,.36) ||
              navigation.vehicleBlocked(x,floor,z,stop.yaw) ||
              (Math.abs(player.y-floor)<1.2 && Math.hypot(player.x-x,player.z-z)<3.5)) {
            safe=false;break;
          }
        }
        if (safe) return {...stop,side,exit,stand};
      }
    }
  }
}

export function incidentPose(stop,time,viewer,navigation) {
  const leaving=time<reactionTime;
  const returning=time>4.35;
  // Entry retraces the safe route and the same footfalls in reverse.
  const path=returning ? 2.16*(1-clamp((time-4.35)/1.83)) : time;
  const stepOut=easeTraffic((path-.28)/1.02);
  const walk=easeTraffic((path-1.28)/.88);
  const seat=at(stop,stop.side*.45,-.27);
  const along={x:mix(seat.x,stop.exit.x,stepOut),z:mix(seat.z,stop.exit.z,stepOut)};
  const x=mix(along.x,stop.stand.x,walk),z=mix(along.z,stop.stand.z,walk);
  const ground=navigation.walkHeight(x,z,stop.y+.66) ?? stop.y;
  const walkingYaw=Math.atan2(stop.stand.x-stop.exit.x,stop.stand.z-stop.exit.z);
  const towardViewer=Math.atan2(viewer.x-x,viewer.z-z);
  const viewerYaw=walkingYaw+wrap(towardViewer-walkingYaw);
  const walkTurn=easeTraffic((path-.85)/.57);
  const baseYaw=stop.yaw+wrap(walkingYaw-stop.yaw)*walkTurn;
  const face=easeTraffic((time-1.85)/.44) * (1-easeTraffic((time-4.03)/.36));
  const crouch=(1-easeTraffic((path-.60)/.58))*.59;
  const gesture=easeTraffic((time-2.21)/.27)*(1-easeTraffic((time-3.71)/.46));
  // One planted step per half beat, with a small heel lift between plants.
  const gait=clamp((path-.40)/1.76)*Math.PI*4;
  const effort=easeTraffic((path-.44)/.40)*(1-easeTraffic((path-1.98)/.18));
  return {
    x,y:ground,z,yaw:baseYaw+wrap(viewerYaw-baseYaw)*face,
    crouch,gesture,gait,effort,side:stop.side,
    reverses:returning,head:wrap(towardViewer-baseYaw)*face,
    door:(easeTraffic((time-.04)/.48)*(1-easeTraffic((time-6.10)/.48)))*.94,
    visible:(leaving || returning) ? path>.25 : true,
    clock:time,
  };
}
