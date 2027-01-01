import { addVehicleDent } from "./vehicle-dents.js";

const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
const clamp = (n, min, max) => Math.max(min, Math.min(n, max));
const carSamples = [-1.23,0,1.23];
const carContactWidth = 1.74;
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
    this.lateralX = this.lateralZ = this.yawKick = 0;
    this.damage = 0;
    this.dents = new Map();
    this.hitPoint = null;
    this.spinTime = 0;
  }

  step(dt, input, navigation, tuning, street = false) {
    this.impact = 0;
    this.impactKind = "";
    this.hitPoint = null;
    const offRoad=street && !this.onRoad;
    const priorSpeed = this.speed;
    const priorYaw = this.yaw;
    const damping = Math.exp(-dt*(offRoad?4.8:3.4));
    this.lateralX*=damping;
    this.lateralZ*=damping;
    this.spinTime=Math.max(0,this.spinTime-dt);
    const spinning=this.spinTime>0;
    this.yawKick*=Math.exp(-dt*(spinning?1.70:5));
    const drivePower=street ? Math.max(0,1-this.damage*.67) : 1;
    const moving = Math.abs(this.speed);
    const steering = input.left - input.right;
    const reverse = this.speed < -.2;
    this.steer += (steering - this.steer) * Math.min(1, dt * (street ? 12 : 9));
    if (street && (this.disabled || spinning)) {
      this.speed=Math.abs(this.speed)<.12 ? 0 : this.speed*Math.exp(-(spinning?1.95:2.5)*dt);
    }
    else {
      if (input.forward) this.speed+=(reverse?17:tuning.acceleration*(offRoad?.54:street?.78:1))*input.forward*drivePower*dt;
      if (input.back) this.speed-=(this.speed>.3?17:3.6*drivePower)*input.back*dt;
    }
    if (!input.forward && !input.back) this.speed *= Math.exp(-(offRoad ? 1.65 : street ? .63 : 1.02) * dt);
    if (input.brake) this.speed *= Math.exp(-1.1 * dt);
    if (offRoad && this.speed > 11.4) this.speed = 11.4 + (this.speed-11.4)*Math.exp(-4.1*dt);
    this.speed = clamp(this.speed, -5.5, street ? Math.min(tuning.speed, 19) : tuning.speed);
    if (moving < .1 && !input.forward && !input.back) this.speed = 0;

    const turnRate = (input.brake ? 1.6 : 1.20) / (1 + moving / (street ? 16 : 35));
    this.yaw = wrap(this.yaw + (this.steer * Math.min(moving / 2.4, 1) * turnRate * (reverse ? -1 : 1) * (spinning?.23:1) + this.yawKick) * dt);
    const grip = spinning ? .83 : input.brake && moving > 4 ? 1.6 : offRoad ? tuning.grip*.59 : tuning.grip;
    this.travelYaw = wrap(this.travelYaw + wrap(this.yaw - this.travelYaw) * Math.min(grip * dt, 1));
    const vx=Math.sin(this.travelYaw)*this.speed+this.lateralX;
    const vz=Math.cos(this.travelYaw)*this.speed+this.lateralZ;
    const x=this.x+vx*dt, z=this.z+vz*dt;
    const h=street ? navigation.vehicleGround(x,z,this.y+.84) : navigation.roadHeight(x,z);
    const canReach=h!==null && Math.abs(h-this.y)<=(street?.73:.95)+moving*dt*.45;
    if (!canReach) {
      if (street) {
        this.impact=Math.hypot(vx,vz);
        this.impactKind="terrain";
        this.lateralX*=.32;
        this.lateralZ*=.32;
      }
      this.speed*=Math.exp(-(street?22:10)*dt);
      return 0;
    }
    if (street && navigation.pedestrianContact?.(x,h,z,this.yaw,this.x,this.z,priorYaw)) {
      this.speed=this.lateralX=this.lateralZ=this.yawKick=0;
      this.yaw=priorYaw;
      return 0;
    }
    const contact=street && navigation.vehicleContact(x,h,z,this.yaw,this.x,this.z,priorYaw);
    if (contact) {
      const { nx,nz,axle,kind }=contact;
      const incoming=Math.min(0,vx*nx+vz*nz);
      const slideX=vx-incoming*nx, slideZ=vz-incoming*nz;
      this.impact=-incoming;
      this.impactKind=kind;
      if (navigation.vehicleContact(this.x,this.y,this.z,this.yaw,this.x,this.z,priorYaw)) this.yaw=priorYaw;
      const tangentX=this.x+slideX*dt*.78,tangentZ=this.z+slideZ*dt*.78;
      const floor=navigation.vehicleGround(tangentX,tangentZ,this.y+.52);
      if (floor!==null && Math.abs(floor-this.y)<.62 &&
          !navigation.vehicleBlocked(tangentX,floor,tangentZ,this.yaw,this.x,this.z)) {
        this.x=tangentX;
        this.z=tangentZ;
        this.y=floor;
      }
      const rebound=this.impact>2.1 ? -.23*incoming : 0;
      this.setVelocity(slideX*.76+nx*rebound,slideZ*.76+nz*rebound);
      if (this.impact>2.1) this.jolt(this.impact,nx,nz,axle,priorSpeed,true);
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
  get disabled() { return this.damage>=1; }

  takeDamage() {
    if (this.impactKind==="terrain" || this.impact<=4.2) return;
    this.damage=this.impact>=14.5 ? 1 : clamp(this.damage+(this.impact-4.1)*.062,0,1);
    if (this.hitPoint) addVehicleDent(this.dents,this.hitPoint,this.impact);
  }

  setVelocity(vx,vz) {
    const sin=Math.sin(this.travelYaw),cos=Math.cos(this.travelYaw);
    this.speed=clamp(vx*sin+vz*cos,-9,21);
    this.lateralX=clamp(vx-this.speed*sin,-9,9);
    this.lateralZ=clamp(vz-this.speed*cos,-9,9);
  }

  jolt(force,nx,nz,offset,priorSpeed,primary) {
    const sin=Math.sin(this.yaw),cos=Math.cos(this.yaw);
    const localX=-(cos*nx-sin*nz),localZ=-(sin*nx+cos*nz);
    if (primary) this.hitPoint={localX,localZ,axle:offset};
    // The side of a nose impact or the end of a side impact determines its torque.
    const arm=-offset*localX+(Math.abs(localZ)>.63 ? localX*.27 : 0);
    if (force>7.2 && Math.abs(arm)>.34) {
      const impulse=clamp(force*arm*.56,-5.7,5.7);
      this.yawKick=clamp(this.yawKick+impulse,-6.5,6.5);
      this.spinTime=Math.max(this.spinTime,Math.min(1.05,.56+force*.023));
    } else this.yawKick=clamp(this.yawKick+force*arm*.11,-1.9,1.9);
    this.pitch=Math.sign(priorSpeed)*Math.min(.11,force*.011);
    this.roll=clamp(arm*force*.012,-.14,.14);
  }

  collide(other,navigation,onContact) {
    if (Math.abs(this.y-other.y)>1.23) return 0;
    const dx=this.x-other.x,dz=this.z-other.z;
    if (dx*dx+dz*dz>19) return 0;
    const sin=Math.sin(this.yaw),cos=Math.cos(this.yaw);
    const peerSin=Math.sin(other.yaw),peerCos=Math.cos(other.yaw);
    let square=carContactWidth**2,contactX,contactZ,axle,otherAxle;
    for (const a of carSamples) {
      for (const b of carSamples) {
        const x=dx+sin*a-peerSin*b,z=dz+cos*a-peerCos*b;
        const separation=x*x+z*z;
        if (separation<square) {
          square=separation;
          contactX=x;
          contactZ=z;
          axle=a;
          otherAxle=b;
        }
      }
    }
    if (axle===undefined) return 0;
    const distance=Math.sqrt(square);
    const centre=Math.hypot(dx,dz);
    const nx=distance>.03 ? contactX/distance : centre>.03 ? dx/centre : cos;
    const nz=distance>.03 ? contactZ/distance : centre>.03 ? dz/centre : -sin;
    const vx=Math.sin(this.travelYaw)*this.speed+this.lateralX;
    const vz=Math.cos(this.travelYaw)*this.speed+this.lateralZ;
    const approach=-((vx-peerSin*other.speed)*nx+(vz-peerCos*other.speed)*nz);
    const correction=(carContactWidth-distance)*.52+.007;
    const nextX=this.x+nx*correction,nextZ=this.z+nz*correction;
    const height=navigation.vehicleGround(nextX,nextZ,this.y+.55);
    if (height!==null && Math.abs(height-this.y)<.55 &&
        !navigation.vehicleBlocked(nextX,height,nextZ,this.yaw,this.x,this.z) &&
        !navigation.pedestrianContact?.(nextX,height,nextZ,this.yaw,this.x,this.z)) {
      this.x=nextX;
      this.z=nextZ;
      this.y=height;
    }
    if (approach>.8) {
      const primary=approach>this.impact;
      if (primary) {
        this.impact=approach;
        this.impactKind="vehicle";
      }
      const impulse=approach*.66;
      this.jolt(approach,nx,nz,axle,this.speed,primary);
      this.setVelocity(vx+nx*impulse,vz+nz*impulse);
      onContact?.({localX:peerCos*nx-peerSin*nz,localZ:peerSin*nx+peerCos*nz,axle:otherAxle},approach);
    }
    return Math.max(0,approach);
  }
}
