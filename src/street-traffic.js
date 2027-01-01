import { laneAt, limit } from "./traffic-network.js";
import { addVehicleDent } from "./vehicle-dents.js";
import { planTrafficStop, incidentPose, incidentDuration, reactionTime, easeTraffic } from "./traffic-incident.js";

const wrap=yaw=>Math.atan2(Math.sin(yaw),Math.cos(yaw));
const mix=(a,b,t)=>a+(b-a)*t;

const fleet = [
  {kind:"touring",style:"estate",road:0,at:.15,direction:1,speed:7.7},
  {kind:"gt",style:"coupe",road:0,at:.23,direction:-1,speed:8.1},
  {kind:"touring",style:"compact",road:0,at:.36,direction:1,speed:7.1},
  {kind:"gt",style:"saloon",road:0,at:.56,direction:-1,speed:8.5},
  {kind:"touring",style:"shuttle",road:0,at:.74,direction:1,speed:6.3},
  {kind:"gt",style:"estate",road:0,at:.9,direction:-1,speed:8},
  {kind:"gt",style:"compact",road:1,at:.11,direction:-1,speed:6.8},
  {kind:"touring",style:"saloon",road:1,at:.48,direction:1,speed:7.9},
  {kind:"gt",style:"coupe",road:1,at:.77,direction:-1,speed:7.5},
  {kind:"touring",style:"estate",road:2,at:.26,direction:-1,speed:7.5},
  {kind:"gt",style:"saloon",road:2,at:.71,direction:1,speed:7.1},
  {kind:"gt",style:"compact",road:3,at:.52,direction:1,speed:5.4},
  {kind:"touring",style:"shuttle",road:4,at:.32,direction:1,speed:6.7},
  {kind:"gt",style:"estate",road:4,at:.71,direction:-1,speed:7.5},
];
const braking=distance=>Math.sqrt(9*Math.max(0,distance));

export function makeStreetTraffic(navigation,content,network,onReaction=()=>{},createDriver,visibleLimit=9) {
  const cars=fleet.filter((_,i)=>visibleLimit>5 || ![3,8,13].includes(i)).map(profile=>{
    const road=network.roads[profile.road];
    return {...profile,road,along:road.length*profile.at,cruise:profile.speed,speed:0,yaw:0,
      ready:false,hold:0,deflection:0,roll:0,lastReaction:-8,lastDent:-8,dents:new Map(),dirty:false,
      queueTime:0,blockedTime:0,initial:true};
  });
  let time=0,incident;
  const clearAt=(x,z)=>cars.every(car=>!car.ready || Math.hypot(car.x-x,car.z-z)>5.4);
  const sample=(car,along=car.along,offset=car.deflection)=>laneAt(car.road,along,car.direction,offset);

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
    for (const junction of network.junctions) junction.owner=null;
    for (const car of cars) {
      car.mesh?.dispose();
      car.mesh=undefined;
      car.reaction=undefined;
      car.ready=false;
      car.initial=true;
      car.queueTime=car.blockedTime=0;
      car.stop=undefined;
    }
  }

  function beginIncident(car,player) {
    const stop=planTrafficStop(navigation,car,player,(along,offset)=>sample(car,along,offset));
    if (!stop || cars.some(other=>other!==car && other.ready && Math.hypot(other.x-stop.x,other.z-stop.z)<5)) return false;
    const episode=incident={car,stop,from:{x:car.x,y:car.y,z:car.z,yaw:car.yaw,along:car.along},pull:0,pose:0,wait:0};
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
      Object.assign(car,{x,y,z,yaw,speed,along:mix(from.along,stop.along,p)});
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

  function draw(car,visible) {
    if (!visible) {
      car.mesh?.dispose();
      car.mesh=undefined;
      return;
    }
    if (!car.mesh) {
      car.mesh=content.makePeerCar(car.kind,car.style);
      car.dirty=car.dents.size>0;
    }
    if (car.dirty) {
      car.mesh.vehicleBody?.apply(car.dents);
      car.dirty=false;
    }
    car.mesh.position.set(car.x,car.y+.08,car.z);
    car.mesh.rotation.y=car.yaw;
    car.mesh.rotation.z=car.roll;
    car.mesh.setTrafficBrake?.(car.braking || car===incident?.car);
  }

  function queueAtJunction(car,player,dt) {
    const stop=car.road.stops
      .filter(stop=>stop.direction===car.direction && (stop.at-car.along)*car.direction>-8)
      .sort((a,b)=>(a.line-b.line)*car.direction)[0];
    if (stop!==car.stop) {
      if (car.stop?.junction.owner===car) car.stop.junction.owner=null;
      car.stop=stop;
      car.queueTime=0;
    }
    if (!stop || stop.junction.owner===car) return {speed:Infinity,gap:Infinity};
    const gap=(stop.line-car.along)*car.direction;
    if (gap<-.35) return {speed:Infinity,gap:Infinity};
    if (gap<.48 && car.speed<.37) {
      car.queueTime+=dt;
      const {junction}=stop;
      const playerInside=Math.hypot(junction.x-player.x,junction.z-player.z)<5.5 &&
        Math.abs(player.y-car.y)<1.5;
      const waitingFirst=cars.every(other=>other===car || other.stop?.junction!==junction ||
        other.queueTime<=car.queueTime);
      if (!junction.owner && car.queueTime>.82 && waitingFirst && !playerInside) {
        junction.owner=car;
        return {speed:Infinity,gap:Infinity};
      }
    } else car.queueTime=0;
    return {speed:braking(gap-.12),gap:Math.max(0,gap-.11)};
  }

  function playerGap(car,player) {
    if (Math.abs(player.y-car.y)>1.4) return Infinity;
    const dx=player.x-car.x,dz=player.z-car.z;
    const ahead=Math.sin(car.yaw)*dx+Math.cos(car.yaw)*dz;
    if (ahead<=.20 || ahead>21) return Infinity;
    const future=sample(car,car.along+car.direction*ahead);
    const clearance=Math.hypot(future.x-player.x,future.z-player.z);
    if (clearance>1.78) return Infinity;
    return Math.max(0,ahead-5.5);
  }

  function frontGap(car) {
    let gap=Infinity;
    for (const other of cars) {
      if (other===car || !other.ready || other.road!==car.road) continue;
      if (other.direction!==car.direction && !car.road.narrow && !other.turn) continue;
      const difference=(other.along-car.along)*car.direction;
      if (difference>0) gap=Math.min(gap,Math.max(0,difference-5.7));
    }
    return gap;
  }

  function turnAt(road,direction,at,t,radius) {
    const {x,z,dx,dz}=laneAt(road,at,direction);
    const angle=Math.PI*t;
    const forward=direction*radius*Math.sin(angle),across=direction*radius*(1-Math.cos(angle));
    return {x:x+dx*forward+dz*across,z:z+dz*forward-dx*across,
      yaw:Math.atan2(direction*(dx*Math.cos(angle)+dz*Math.sin(angle)),
        direction*(dz*Math.cos(angle)-dx*Math.sin(angle)))};
  }

  function turnaround(car,player,endpoint,dt) {
    const close=(x,z)=>Math.hypot(player.x-x,player.z-z)<5.0 && Math.abs(player.y-car.y)<1.4 ||
      cars.some(other=>other!==car && other.ready && Math.hypot(other.x-x,other.z-z)<4.35);
    if (!car.turn) {
      const lane=sample(car,endpoint,0);
      if (car.road.narrow) {
        // The service car waits at the cul-de-sac. Recycle it only when both ends are out of view.
        const other=sample(car,car.direction>0?2:car.road.length-2,0);
        if (Math.hypot(car.x-player.x,car.z-player.z)>95 && Math.hypot(other.x-player.x,other.z-player.z)>95) {
          car.along=other.along;
          car.initial=true;
        }
        return true;
      }
      let y=car.y,last=car;
      for (let i=1;i<=10;i++) {
        const next=turnAt(car.road,car.direction,endpoint,i/10,lane.lane);
        const floor=navigation.roadHeight(next.x,next.z);
        if (floor===null || Math.abs(floor-y)>.55 || close(next.x,next.z) ||
            navigation.vehicleBlocked(next.x,floor,next.z,next.yaw,last.x,last.z,last.yaw)) return true;
        last=next;y=floor;
      }
      car.turn={at:endpoint,r:lane.lane,t:0};
    }
    const turn=car.turn;
    const step=Math.min(1,turn.t+dt/2.6);
    const next=turnAt(car.road,car.direction,turn.at,step,turn.r);
    if (close(next.x,next.z)) {car.speed=0;return true;}
    const y=navigation.roadHeight(next.x,next.z);
    if (y===null || navigation.pedestrianContact?.(next.x,y,next.z,next.yaw)) {car.speed=0;return true;}
    car.speed=turn.r*Math.PI/2.6;
    Object.assign(car,{x:next.x,z:next.z,y,yaw:next.yaw});
    turn.t=step;
    if (step>=1) {car.direction*=-1;car.turn=undefined;car.queueTime=0;}
    return true;
  }

  function moveCar(car,player,dt,reacts) {
    const gap=car.ready?Math.hypot(car.x-player.x,car.z-player.z):Infinity;
    if (car.reaction && time>=car.reaction.at) {
      if (reacts && gap<28 && Math.abs(car.y-player.y)<1.4) onReaction(car,car.reaction.line);
      car.reaction=undefined;
    }
    car.hold=Math.max(0,car.hold-dt);
    if (gap>4.6) car.deflection*=Math.exp(-dt*1.9);
    const endpoint=car.direction>0 ? car.road.length-4.1 : 4.1;
    if (car.initial) {
      const lane=sample(car);
      Object.assign(car,{x:lane.x,z:lane.z,y:navigation.roadHeight(lane.x,lane.z)??0,yaw:lane.yaw,initial:false});
      car.ready=car.y>.4;
    }
    if (car.turn || (endpoint-car.along)*car.direction<.19 && car.speed<.38) {
      car.speed=0;
      if (turnaround(car,player,endpoint,dt)) return;
    }
    const remaining=Math.max(0,(endpoint-car.along)*car.direction);
    const stop=queueAtJunction(car,player,dt);
    const blocking=playerGap(car,player);
    const traffic=frontGap(car);
    const curve=sample(car,car.along+car.direction*7);
    const turnSeverity=Math.abs(wrap(curve.yaw-car.yaw));
    const near=gap<90;
    const crosswalk=near && navigation.pedestrianContact?.(curve.x,car.y,curve.z,curve.yaw,curve.x,curve.z,curve.yaw,1.45);
    const target=car.hold>0 || crosswalk ? 0 : Math.min(car.cruise*(1-Math.min(.49,turnSeverity*.61)),
      braking(remaining),stop.speed,braking(blocking),braking(traffic));
    car.braking=target+.50<car.speed || target<.50;
    car.speed=Math.max(0,car.speed+limit(target-car.speed,-dt*6.8,dt*2.6));
    if (blocking<1.4 && blocking<=traffic && blocking<=stop.gap+.35 && car.speed<.5) {
      car.blockedTime+=dt;
      if (reacts && car.blockedTime>1.65) schedule(car,"Could you move over?",.12);
    } else car.blockedTime=0;
    const advance=Math.min(remaining,car.speed*dt,stop.gap,blocking,traffic);
    const position=sample(car,car.along+car.direction*advance);
    const floor=navigation.roadHeight(position.x,position.z);
    if (floor===null || navigation.vehicleBlocked(position.x,floor,position.z,position.yaw,car.x,car.z,car.yaw) ||
        near && navigation.pedestrianContact?.(position.x,floor,position.z,position.yaw,car.x,car.z,car.yaw)) {
      car.speed=0;
      car.braking=true;
      return;
    }
    car.along=position.along;
    Object.assign(car,{x:position.x,z:position.z,y:floor,ready:true});
    car.yaw+=wrap(position.yaw-car.yaw)*(1-Math.exp(-dt*8.5));
  }

  function frame(dt,player,active,reacts=true) {
    if (!active) {
      clear();
      return;
    }
    time+=dt;
    const stopped=incident?.car;
    if (stopped && stopped.stop?.junction.owner===stopped) stopped.stop.junction.owner=null;
    if (incident) updateIncident(dt,player,reacts);
    for (const car of cars) {
      car.roll*=Math.exp(-dt*4.3);
      if (car!==stopped) moveCar(car,player,dt,reacts);
    }
    const visible=new Set(cars.filter(car=>car.ready && Math.hypot(car.x-player.x,car.z-player.z)<96)
      .map(car=>({car,range:Math.hypot(car.x-player.x,car.z-player.z)-(car.mesh?6:0)-(car===stopped?96:0)}))
      .sort((a,b)=>a.range-b.range).slice(0,visibleLimit).map(({car})=>car));
    for(const car of cars) draw(car,visible.has(car));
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
