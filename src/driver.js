const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
export const vehicles = {
  gt: { label: "FJÄLL GT", colour: [.48, .32, .16], acceleration: 10, grip: 7.2, speed: 31 },
  touring: { label: "FJÄLL TOURING", colour: [.10, .17, .18], acceleration: 8.2, grip: 9.1, speed: 26 },
};

export class Driver {
  place(x, z, yaw, navigation) {
    this.x = x;
    this.z = z;
    this.y = navigation.roadHeight(x, z);
    this.yaw = yaw;
    this.travelYaw = yaw;
    this.speed = 0;
    this.steer = 0;
    this.spin = 0;
    this.pitch = 0;
    this.roll = 0;
    this.impact = 0;
    this.impactKind = "";
    this.onRoad = true;
  }

  step(dt, input, navigation, tuning, street = false) {
    this.impact = 0;
    this.impactKind = "";
    const offRoad=street && !this.onRoad;
    const priorSpeed = this.speed;
    const moving = Math.abs(this.speed);
    const steering = input.left - input.right;
    const reverse = this.speed < -.2;
    this.steer += (steering - this.steer) * Math.min(1, dt * (street ? 12 : 9));
    if (input.forward) this.speed += (reverse ? 17 : tuning.acceleration * (offRoad ? .54 : street ? .78 : 1)) * input.forward * dt;
    if (input.back) this.speed -= (this.speed > .3 ? 17 : 3.6) * input.back * dt;
    if (!input.forward && !input.back) this.speed *= Math.exp(-(offRoad ? 1.65 : street ? .63 : 1.02) * dt);
    if (input.brake) this.speed *= Math.exp(-1.1 * dt);
    if (offRoad && this.speed > 11.4) this.speed = 11.4 + (this.speed-11.4)*Math.exp(-4.1*dt);
    this.speed = clamp(this.speed, -5.5, street ? Math.min(tuning.speed, 19) : tuning.speed);
    if (moving < .1 && !input.forward && !input.back) this.speed = 0;

    const turnRate = (input.brake ? 1.6 : 1.20) / (1 + moving / (street ? 16 : 35));
    this.yaw = wrap(this.yaw + this.steer * Math.min(moving / 2.4, 1) * turnRate * (reverse ? -1 : 1) * dt);
    const grip = input.brake && moving > 4 ? 1.6 : offRoad ? tuning.grip*.59 : tuning.grip;
    this.travelYaw = wrap(this.travelYaw + wrap(this.yaw - this.travelYaw) * Math.min(grip * dt, 1));
    const x = this.x + Math.sin(this.travelYaw) * this.speed * dt;
    const z = this.z + Math.cos(this.travelYaw) * this.speed * dt;
    const h = street ? navigation.vehicleGround(x,z,this.y+.84) : navigation.roadHeight(x,z);
    const barrier = h!==null && street && navigation.vehicleBlocked(x,h,z,this.yaw,this.x,this.z);
    if (h === null || Math.abs(h - this.y) > (street ? .73 : .95) + moving * dt * .45 || barrier) {
      if (street) {
        this.impact = Math.abs(this.speed);
        this.impactKind = barrier ? "structure" : "terrain";
        if (barrier && this.impact > 2.3) {
          const sideX = navigation.vehicleGround(x,this.z,this.y+.58);
          const sideZ = navigation.vehicleGround(this.x,z,this.y+.58);
          if (sideX!==null && Math.abs(sideX-this.y)<.65
              && !navigation.vehicleBlocked(x,sideX,this.z,this.yaw,this.x,this.z)
              && Math.abs(x-this.x) > Math.abs(z-this.z)*.5) {
            this.x=x;
            this.y=sideX;
            this.speed*=.54;
            return 0;
          }
          if (sideZ!==null && Math.abs(sideZ-this.y)<.65
              && !navigation.vehicleBlocked(this.x,sideZ,z,this.yaw,this.x,this.z)
              && Math.abs(z-this.z) > Math.abs(x-this.x)*.5) {
            this.z=z;
            this.y=sideZ;
            this.speed*=.54;
            return 0;
          }
          this.speed *= -.24;
          this.pitch = Math.sign(priorSpeed)*.067;
          return 0;
        }
      }
      this.speed *= Math.exp(-(street ? 22 : 10) * dt);
      return 0;
    }
    this.x = x;
    this.y = h;
    this.z = z;
    this.spin += this.speed * dt / .355;
    if (street) {
      const road=navigation.roadHeight(x,z);
      this.onRoad=road!==null && Math.abs(road-h)<.46;
      const frontX=Math.sin(this.yaw)*1.18, frontZ=Math.cos(this.yaw)*1.18;
      const front=navigation.vehicleGround(x+frontX,z+frontZ,h+.65) ?? h;
      const rear=navigation.vehicleGround(x-frontX,z-frontZ,h+.65) ?? h;
      const acceleration=clamp((this.speed-priorSpeed)/dt,-12,9);
      const pitch=clamp(Math.atan2(rear-front,2.36)-acceleration*.0021,-.18,.18);
      const roll=clamp(this.steer*moving*.0027,-.049,.049);
      this.pitch+=(pitch-this.pitch)*(1-Math.exp(-dt*8));
      this.roll+=(roll-this.roll)*(1-Math.exp(-dt*6));
    }
    const slip = Math.abs(wrap(this.yaw - this.travelYaw));
    return input.brake && moving > 5 && slip > .11 ? slip * moving * dt * 5 : 0;
  }
  collide(other, navigation) {
    if (Math.abs(this.y - other.y) > 1.3) return;
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const peerSin = Math.sin(other.yaw), peerCos = Math.cos(other.yaw);
    const dx = this.x - other.x, dz = this.z - other.z;
    if (dx * dx + dz * dz > 23) return;
    let contact;
    for (const a of [-1.03, 1.03]) {
      for (const b of [-1.03, 1.03]) {
        const x = dx + sin * a - peerSin * b, z = dz + cos * a - peerCos * b;
        const distance = Math.hypot(x, z);
        if (!contact || distance < contact.distance) contact = { x, z, distance };
      }
    }
    const { x, z, distance } = contact;
    if (distance >= 1.93) return;
    const nx = distance < .001 ? cos : x / distance;
    const nz = distance < .001 ? -sin : z / distance;
    const approach = -((sin * this.speed - peerSin * other.speed) * nx
      + (cos * this.speed - peerCos * other.speed) * nz);
    const correction = (1.93 - distance) * .54 + .012;
    const nextX = this.x + nx * correction, nextZ = this.z + nz * correction;
    const height = navigation.vehicleGround(nextX,nextZ,this.y+.55);
    if (height !== null && Math.abs(height - this.y) < .55
        && !navigation.vehicleBlocked(nextX,height,nextZ,this.yaw,this.x,this.z)) {
      this.x = nextX;
      this.z = nextZ;
      this.y = height;
    }
    if (approach > .8) {
      if (approach > this.impact) this.impactKind = "vehicle";
      this.impact = Math.max(this.impact, approach);
      this.speed *= .24;
    }
  }

}
