// Use the existing driving route and collision surface for lightweight solo traffic.
export function makeStreetTraffic(navigation, content, route, onReaction=()=>{}) {
  const points = route.flat().filter((point, index, all) => index === 0
    || point[0] !== all[index - 1][0] || point[1] !== all[index - 1][1]);
  const legs = [];
  let distance = 0;
  for (let i = 1; i < points.length; i++) {
    const [x, north] = points[i - 1];
    const dx = points[i][0] - x, dz = north - points[i][1];
    const length = Math.hypot(dx, dz);
    legs.push({ x, z: -north, dx: dx / length, dz: dz / length, length, start: distance });
    distance += length;
  }

  const cars = [
    { kind: "touring", along: 42, direction: 1, cruise: 7.5 },
    { kind: "gt", along: distance * .62, direction: -1, cruise: 8.4 },
  ].map(car => ({ ...car, speed: 0, yaw: 0, ready: false, hold: 0, deflection: 0, roll: 0, lastReaction: -8 }));

  let time=0;
  const clearAt=(x,z)=>cars.every(car=>!car.ready || Math.hypot(car.x-x,car.z-z)>5.4);
  function schedule(car,line,delay) {
    if (time-car.lastReaction<5.5 || car.reaction) return;
    car.lastReaction=time;
    car.reaction={line,at:time+delay};
  }

  function clear() {
    for (const car of cars) {
      car.mesh?.dispose();
      car.mesh = undefined;
      car.reaction=undefined;
    }
  }

  function frame(dt, player, active, reacts=true) {
    if (!active) {
      clear();
      return;
    }
    time+=dt;
    for (const car of cars) {
      const gap = car.ready ? Math.hypot(car.x - player.x, car.z - player.z) : Infinity;
      const sameLevel = !car.ready || Math.abs(car.y - player.y) < 1.4;
      const facingPlayer = (player.x - car.x) * Math.sin(car.yaw) + (player.z - car.z) * Math.cos(car.yaw);
      if (car.reaction && time>=car.reaction.at) {
        if (reacts && gap<28 && sameLevel) onReaction(car,car.reaction.line);
        car.reaction=undefined;
      }
      car.hold=Math.max(0,car.hold-dt);
      car.roll*=Math.exp(-dt*4.3);
      if (gap>4.6 || !sameLevel) car.deflection*=Math.exp(-dt*1.9);
      const targetSpeed = car.hold>0 || (gap<4 && sameLevel && facingPlayer>0) ? 0
        : sameLevel && gap<7 && facingPlayer>0 ? car.cruise*.28 : car.cruise;
      car.speed += (targetSpeed - car.speed) * (1 - Math.exp(-dt * 2));
      car.along += car.speed * car.direction * dt;
      if (car.along < 0 || car.along > distance) {
        car.direction *= -1;
        car.along = Math.max(0, Math.min(distance, car.along));
      }
      const leg = legs.findLast(leg => leg.start <= car.along);
      const step = car.along - leg.start;
      const centreX = leg.x + leg.dx * step, centreZ = leg.z + leg.dz * step;
      const side = 1.8*car.direction+car.deflection;
      car.x = centreX + leg.dz * side;
      car.z = centreZ - leg.dx * side;
      let height = navigation.roadHeight(car.x, car.z);
      if (height === null) {
        car.x = centreX;
        car.z = centreZ;
        height = navigation.roadHeight(car.x, car.z);
      }
      car.y = height ?? player.y;
      const yaw = Math.atan2(leg.dx * car.direction, leg.dz * car.direction);
      const delta = Math.atan2(Math.sin(yaw - car.yaw), Math.cos(yaw - car.yaw));
      car.yaw += car.ready ? delta * (1 - Math.exp(-dt * 6)) : delta;
      car.ready = height !== null;
      if (car.ready && Math.hypot(car.x - player.x, car.z - player.z) < 90) {
        car.mesh ??= content.makePeerCar(car.kind);
        car.mesh.setEnabled(true);
        car.mesh.position.set(car.x, car.y + .08, car.z);
        car.mesh.rotation.y = car.yaw;
        car.mesh.rotation.z = car.roll;
      } else car.mesh?.setEnabled(false);
    }
  }

  return {
    clear,
    clearAt,
    frame,
    reactToHorn(player) {
      for (const car of cars) {
        if (!car.ready || Math.abs(car.y-player.y)>1.3) continue;
        const dx=car.x-player.x,dz=car.z-player.z;
        const gap=Math.hypot(dx,dz);
        if (gap<9 && dx*Math.sin(player.yaw)+dz*Math.cos(player.yaw)>gap*.63 && car.speed<4) {
          schedule(car,"Easy on the horn!",.36);
          return;
        }
      }
    },
    collide(player) {
      for (const car of cars) {
        if (!car.ready) continue;
        const force=player.collide(car,navigation);
        if (force<2.3) continue;
        car.hold=.7+Math.min(2.4,force*.16);
        if (force>4) schedule(car,force>9 ? "Hey! Pull over!" : "Watch the bumper!",.40);
        car.speed*=.17;
        const dx=car.x-player.x,dz=car.z-player.z;
        const direction=Math.sign(Math.cos(car.yaw)*dx-Math.sin(car.yaw)*dz);
        car.deflection=Math.max(-.65,Math.min(.65,car.deflection+direction*car.direction*force*.032));
        car.roll=direction*Math.min(.11,force*.014);
      }
    },
  };
}
