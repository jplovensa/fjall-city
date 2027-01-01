import { addVehicleDent } from "./vehicle-dents.js";
import { planTrafficStop, incidentPose, incidentDuration, reactionTime, easeTraffic } from "./traffic-incident.js";

const wrap=yaw=>Math.atan2(Math.sin(yaw),Math.cos(yaw));
const mix=(a,b,t)=>a+(b-a)*t;

// Follow the existing surveyed driving route without requiring another physics engine.
export function makeStreetTraffic(navigation, content, route, onReaction=()=>{},createDriver) {
  const points=route.flat().filter((point,index,all)=>index===0 ||
    point[0]!==all[index-1][0] || point[1]!==all[index-1][1]);
  const legs=[];
  let distance=0;
  for(let i=1;i<points.length;i++) {
    const [x,north]=points[i-1];
    const dx=points[i][0]-x,dz=north-points[i][1],length=Math.hypot(dx,dz);
    legs.push({x,z:-north,dx:dx/length,dz:dz/length,start:distance});
    distance+=length;
  }

  const cars=[
    {kind:"touring",along:42,direction:1,cruise:7.5},
    {kind:"gt",along:distance*.62,direction:-1,cruise:8.4},
  ].map(car=>({...car,speed:0,yaw:0,ready:false,hold:0,deflection:0,roll:0,lastReaction:-8,
    lastDent:-8,dents:new Map(),dirty:false}));

  let time=0,incident;
  const clearAt=(x,z)=>cars.every(car=>!car.ready || Math.hypot(car.x-x,car.z-z)>5.4);
  function sample(along,direction,offset) {
    along=Math.max(0,Math.min(distance,along));
    const leg=legs.findLast(leg=>leg.start<=along);
    const step=along-leg.start;
    const centreX=leg.x+leg.dx*step,centreZ=leg.z+leg.dz*step,side=1.8*direction+offset;
    return {x:centreX+leg.dz*side,z:centreZ-leg.dx*side,centreX,centreZ,along,offset,
      yaw:Math.atan2(leg.dx*direction,leg.dz*direction)};
  }
  function schedule(car,line,delay) {
    if (time-car.lastReaction<5.5 || car.reaction) return;
    car.lastReaction=time;
    car.reaction={line,at:time+delay};
  }

  function endIncident() {
    if (!incident) return;
    const {car,actor}=incident;
    actor?.dispose();
    car.mesh?.vehicleBody?.moveDoor(0,0);
    car.reaction=undefined;
    incident=undefined;
  }

  function clear() {
    endIncident();
    for (const car of cars) {
      car.mesh?.dispose();
      car.mesh=undefined;
      car.reaction=undefined;
      car.ready=false;
    }
  }

  function beginIncident(car,player) {
    const stop=planTrafficStop(navigation,car,player,(along,offset)=>sample(along,car.direction,offset));
    if (!stop || cars.some(other=>other!==car && other.ready && Math.hypot(other.x-stop.x,other.z-stop.z)<5)) return false;
    const episode=incident={car,stop,from:{x:car.x,y:car.y,z:car.z,yaw:car.yaw},pull:0,pose:0,wait:0};
    car.lastReaction=time;
    Promise.resolve().then(()=>createDriver(stop)).then(actor=>{
      if (incident===episode) episode.actor=actor;
      else actor?.dispose();
    }).catch(()=>{if (incident===episode) episode.failed=true;});
    return true;
  }

  function updateIncident(dt,player,reacts) {
    const phase=incident,{car,stop,from,actor}=phase;
    if (!reacts || Math.hypot(car.x-player.x,car.z-player.z)>38) {
      endIncident();
      return;
    }
    if (phase.pull<1) {
      phase.pull=Math.min(1,phase.pull+dt/.98);
      const p=easeTraffic(phase.pull),x=mix(from.x,stop.x,p),z=mix(from.z,stop.z,p);
      const yaw=from.yaw+wrap(stop.yaw-from.yaw)*p;
      const y=navigation.vehicleGround(x,z,car.y+.54);
      if (y===null || Math.hypot(x-player.x,z-player.z)<2.75 && Math.abs(y-player.y)<1.2 ||
          navigation.vehicleBlocked(x,y,z,yaw,car.x,car.z,car.yaw)) {
        car.hold=1.35;
        endIncident();
        return;
      }
      const speed=phase.pull===1 ? 0 : Math.min(9,Math.hypot(x-car.x,z-car.z)/dt);
      Object.assign(car,{x,y,z,yaw,speed});
      if (phase.pull===1) {
        car.along=stop.along;
        car.deflection=stop.offset;
        if (Math.hypot(car.x-player.x,car.z-player.z)<26) onReaction(car,"Hey! Pull over!");
      }
      return;
    }
    if (!actor) {
      phase.wait+=dt;
      if (phase.wait>4 || phase.failed) endIncident();
      return;
    }
    phase.pose+=dt;
    const pose=incidentPose(stop,phase.pose,player,navigation);
    if (Math.abs(pose.y-player.y)<1.1 && Math.hypot(pose.x-player.x,pose.z-player.z)<1.65) {
      endIncident();
      car.hold=1.35;
      return;
    }
    car.mesh?.vehicleBody?.moveDoor(stop.side,pose.door);
    actor.pose(pose);
    phase.focus=pose.visible ? pose : undefined;
    if (!phase.spoke && phase.pose>=reactionTime) {
      phase.spoke=true;
      onReaction(car,"Look what you did to my car!",false);
    }
    if (phase.pose>=incidentDuration) endIncident();
  }

  function draw(car,player) {
    if (car.ready && Math.hypot(car.x-player.x,car.z-player.z)<90) {
      if (!car.mesh) {
        car.mesh=content.makePeerCar(car.kind);
        car.dirty=car.dents.size>0;
      }
      if (car.dirty) {
        car.mesh.vehicleBody?.apply(car.dents);
        car.dirty=false;
      }
      car.mesh.setEnabled(true);
      car.mesh.position.set(car.x,car.y+.08,car.z);
      car.mesh.rotation.y=car.yaw;
      car.mesh.rotation.z=car.roll;
    } else car.mesh?.setEnabled(false);
  }

  function frame(dt,player,active,reacts=true) {
    if (!active) {
      clear();
      return;
    }
    time+=dt;
    const stopped=incident?.car;
    if (incident) updateIncident(dt,player,reacts);
    for (const car of cars) {
      car.roll*=Math.exp(-dt*4.3);
      if (car===stopped) {
        draw(car,player);
        continue;
      }
      const gap=car.ready?Math.hypot(car.x-player.x,car.z-player.z):Infinity;
      const sameLevel=!car.ready || Math.abs(car.y-player.y)<1.4;
      const facingPlayer=(player.x-car.x)*Math.sin(car.yaw)+(player.z-car.z)*Math.cos(car.yaw);
      if (car.reaction && time>=car.reaction.at) {
        if (reacts && gap<28 && sameLevel) onReaction(car,car.reaction.line);
        car.reaction=undefined;
      }
      car.hold=Math.max(0,car.hold-dt);
      if (gap>4.6 || !sameLevel) car.deflection*=Math.exp(-dt*1.9);
      const targetSpeed=car.hold>0 || (gap<4 && sameLevel && facingPlayer>0) ? 0
        : sameLevel && gap<7 && facingPlayer>0 ? car.cruise*.28 : car.cruise;
      car.speed+=(targetSpeed-car.speed)*(1-Math.exp(-dt*2));
      car.along+=car.speed*car.direction*dt;
      if (car.along<0 || car.along>distance) {
        car.direction*=-1;
        car.along=Math.max(0,Math.min(distance,car.along));
      }
      const lane=sample(car.along,car.direction,car.deflection);
      let {x,z}=lane;
      let height=navigation.roadHeight(x,z);
      if (height===null) {
        x=lane.centreX;
        z=lane.centreZ;
        height=navigation.roadHeight(x,z);
      }
      Object.assign(car,{x,z,y:height??player.y,ready:height!==null});
      car.yaw+=wrap(lane.yaw-car.yaw)*(car.mesh?1-Math.exp(-dt*6):1);
      draw(car,player);
    }
  }

  return {
    clear,clearAt,frame,
    get focus() { return incident?.focus; },
    reactToHorn(player) {
      for (const car of cars) {
        if (!car.ready || car===incident?.car || Math.abs(car.y-player.y)>1.3) continue;
        const dx=car.x-player.x,dz=car.z-player.z,gap=Math.hypot(dx,dz);
        if (gap<9 && dx*Math.sin(player.yaw)+dz*Math.cos(player.yaw)>gap*.63 && car.speed<4) {
          schedule(car,"Easy on the horn!",.36);
          return;
        }
      }
    },
    collide(player) {
      for (const car of cars) {
        if (!car.ready) continue;
        const force=player.collide(car,navigation,(hit,force)=>{
          if (force<=4.2 || time-car.lastDent<.50) return;
          addVehicleDent(car.dents,hit,force);
          car.lastDent=time;
          car.dirty=true;
        });
        if (force<2.3 || car===incident?.car) continue;
        if (force>=9 && !incident && createDriver && time-car.lastReaction>=5.5 && beginIncident(car,player)) continue;
        car.hold=.7+Math.min(2.4,force*.16);
        if (force>4) schedule(car,force>9?"Hey! Pull over!":"Watch the bumper!",.40);
        car.speed*=.17;
        const dx=car.x-player.x,dz=car.z-player.z;
        const side=Math.sign(Math.cos(car.yaw)*dx-Math.sin(car.yaw)*dz);
        car.deflection=Math.max(-.65,Math.min(.65,car.deflection+side*car.direction*force*.032));
        car.roll=side*Math.min(.11,force*.014);
      }
    },
  };
}
