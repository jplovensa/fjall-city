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
  }

  step(dt, input, navigation, tuning, street = false) {
    const priorSpeed = this.speed;
    const moving = Math.abs(this.speed);
    const steering = input.left - input.right;
    const reverse = this.speed < -.2;
    this.steer += (steering - this.steer) * Math.min(1, dt * 9);
    if (input.forward) this.speed += (reverse ? 17 : tuning.acceleration * (street ? .66 : 1)) * input.forward * dt;
    if (input.back) this.speed -= (this.speed > .3 ? 17 : 3.6) * input.back * dt;
    if (!input.forward && !input.back) this.speed *= Math.exp(-1.02 * dt);
    if (input.brake) this.speed *= Math.exp(-1.1 * dt);
    this.speed = clamp(this.speed, -5.5, street ? Math.min(tuning.speed, 17) : tuning.speed);
    if (moving < .1 && !input.forward && !input.back) this.speed = 0;

    const turnRate = (input.brake ? 1.6 : 1.20) / (1 + moving / (street ? 16 : 35));
    this.yaw = wrap(this.yaw + this.steer * Math.min(moving / 2.4, 1) * turnRate * (reverse ? -1 : 1) * dt);
    const grip = input.brake && moving > 4 ? 1.6 : tuning.grip;
    this.travelYaw = wrap(this.travelYaw + wrap(this.yaw - this.travelYaw) * Math.min(grip * dt, 1));
    const x = this.x + Math.sin(this.travelYaw) * this.speed * dt;
    const z = this.z + Math.cos(this.travelYaw) * this.speed * dt;
    const h = navigation.roadHeight(x, z);
    if (h === null || Math.abs(h - this.y) > .95 + moving * dt * .45) {
      this.speed *= Math.exp(-10 * dt);
      return 0;
    }
    this.x = x;
    this.y = h;
    this.z = z;
    this.spin += this.speed * dt / .355;
    if (street) {
      const frontX=Math.sin(this.yaw)*1.18, frontZ=Math.cos(this.yaw)*1.18;
      const front=navigation.roadHeight(x+frontX,z+frontZ) ?? h;
      const rear=navigation.roadHeight(x-frontX,z-frontZ) ?? h;
      const acceleration=clamp((this.speed-priorSpeed)/dt,-12,9);
      const pitch=clamp(Math.atan2(rear-front,2.36)-acceleration*.0021,-.18,.18);
      const roll=clamp(this.steer*moving*.0027,-.049,.049);
      this.pitch+=(pitch-this.pitch)*(1-Math.exp(-dt*8));
      this.roll+=(roll-this.roll)*(1-Math.exp(-dt*6));
    }
    const slip = Math.abs(wrap(this.yaw - this.travelYaw));
    return input.brake && moving > 5 && slip > .11 ? slip * moving * dt * 5 : 0;
  }
}
