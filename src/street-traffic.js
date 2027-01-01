// Use the existing driving route and collision surface for lightweight solo traffic.
export function makeStreetTraffic(navigation, content, route) {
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
  ].map(car => ({ ...car, speed: 0, yaw: 0, ready: false }));

  function clear() {
    for (const car of cars) {
      car.mesh?.dispose();
      car.mesh = undefined;
    }
  }

  function frame(dt, player, active) {
    if (!active) {
      clear();
      return;
    }
    for (const car of cars) {
      const gap = car.ready ? Math.hypot(car.x - player.x, car.z - player.z) : Infinity;
      const sameLevel = !car.ready || Math.abs(car.y - player.y) < 1.4;
      const facingPlayer = (player.x - car.x) * Math.sin(car.yaw) + (player.z - car.z) * Math.cos(car.yaw);
      const targetSpeed = sameLevel && gap < 7 && facingPlayer > 0 ? car.cruise * .28 : car.cruise;
      car.speed += (targetSpeed - car.speed) * (1 - Math.exp(-dt * 2));
      car.along += car.speed * car.direction * dt;
      if (car.along < 0 || car.along > distance) {
        car.direction *= -1;
        car.along = Math.max(0, Math.min(distance, car.along));
      }
      const leg = legs.findLast(leg => leg.start <= car.along);
      const step = car.along - leg.start;
      const centreX = leg.x + leg.dx * step, centreZ = leg.z + leg.dz * step;
      const side = 1.8 * car.direction;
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
      } else car.mesh?.setEnabled(false);
    }
  }

  return {
    clear,
    frame,
    collide(player) {
      for (const car of cars) {
        if (car.ready) player.collide(car, navigation);
      }
    },
  };
}
