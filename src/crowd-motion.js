import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";

const mix = (a, b, t) => a + (b - a) * t;
const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const ease = value => { const t = clamp(value); return t * t * (3 - 2 * t); };
const up = Vector3.Up();
const position = node => node.computeWorldMatrix(true).getTranslation();

function rotateWorld(node, delta) {
  const parent = Quaternion.FromRotationMatrix(node.parent.computeWorldMatrix(true).getRotationMatrix());
  const local = parent.conjugate().multiply(delta).multiply(parent);
  node.rotationQuaternion.copyFrom(local.multiply(node.rotationQuaternion)).normalize();
}

function aim(node, from, toward, weight = 1) {
  const a = from.normalize(), b = toward.normalize();
  if (a.lengthSquared() < 1e-6 || b.lengthSquared() < 1e-6) return;
  const rotation = Quaternion.FromUnitVectorsToRef(a, b, new Quaternion());
  rotateWorld(node, weight < 1 ? Quaternion.Slerp(Quaternion.Identity(), rotation, weight) : rotation);
}

function solveLimb(upper, lower, tip, target, bend) {
  const base = position(upper), joint = position(lower);
  const end = tip(lower);
  const a = Vector3.Distance(base, joint), b = Vector3.Distance(joint, end);
  const axis = target.subtract(base);
  const length = clamp(axis.length(), Math.abs(a - b) + .002, a + b - .002);
  axis.normalize();
  const pole = bend.subtract(axis.scale(Vector3.Dot(bend, axis))).normalize();
  const along = (length * length + a * a - b * b) / (2 * length);
  const elbow = base.add(axis.scale(along)).add(pole.scale(Math.sqrt(Math.max(0, a * a - along * along))));
  const reach = base.add(axis.scale(length));
  aim(upper, joint.subtract(base), elbow.subtract(base));
  const at = position(lower);
  aim(lower, tip(lower).subtract(at), reach.subtract(at));
  return reach;
}

function idleSampler(groups) {
  const group = groups.find(({ name }) => /idle$/i.test(name));
  const joints = new Map();
  const tracks = (group?.targetedAnimations ?? []).map(({ target, animation }) => {
    const joint = target.name.split(" · ").at(-1).toLowerCase();
    joints.set(joint, target);
    const keys = animation.getKeys(), first = keys[0].frame, last = keys.at(-1).frame;
    return { target, key: animation.targetProperty, sample: phase => animation.evaluate(mix(first, last, phase)) };
  });
  return {
    joints,
    apply(phase) {
      for (const { target, key, sample } of tracks) {
        target[key].copyFrom(sample(phase));
      }
    },
  };
}

// Each touchdown has a fixed distance along the route. The other foot swings
// to its next touchdown while the support foot stays at its world position.
function footprint(progress, steps, side, length) {
  const last = 2 * Math.floor((progress - side) / 2) + side;
  const swing = clamp((progress - last - 1.04) / .96);
  const step = length / steps;
  const anchor = index => index <= 0 ? 0
    : index >= steps - 1 ? length
      : (index + (index === 1 ? .12 : .37)) * step;
  return {
    along: mix(anchor(last), anchor(last + 2), ease(swing)),
    lift: Math.sin(Math.PI * swing) ** 1.4,
    pitch: Math.sin(2 * Math.PI * swing),
  };
}

function travelDistance(time, duration, ramp, speed, length) {
  const entrance = t => {
    const u = t / ramp;
    return ramp * speed * (u ** 3 - .5 * u ** 4);
  };
  if (time < ramp) return entrance(time);
  if (time > duration - ramp) return length - entrance(duration - time);
  return (time - ramp / 2) * speed;
}

function routeFor(actor) {
  const { length, point, to, heights, phase, yaw } = actor;
  if (!length) return null;
  const speed = .97 + phase * .34;
  const ramp = .44 + phase * .16;
  const duration = length / speed + ramp;
  const pause = 2.05 + phase * 2.30;
  const half = duration + pause;
  const steps = Math.max(4, Math.round(length / (.51 + phase * .13)));
  const floor = distance => {
    const index = clamp(distance / length) * (heights.length - 1);
    return mix(heights[Math.floor(index)], heights[Math.ceil(index)], index % 1);
  };
  return {
    floor,
    at(seconds, animated) {
      const time = (seconds + half * 2 * phase) % (half * 2);
      const reverse = time >= half;
      const leg = time % half;
      const distance = travelDistance(Math.min(leg, duration), duration, ramp, speed, length);
      const along = reverse ? length - distance : distance;
      const progress = distance / length * steps;
      const turn = clamp((leg - duration - .55) / 1.42);
      const effort = animated ? ease(leg / ramp) * ease((duration - leg) / ramp) : 0;
      return { x: mix(point[0], to[0], along / length), z: mix(point[2], to[2], along / length),
        along, progress, steps, turn, effort, reverse, heading: yaw + (reverse ? Math.PI : 0) };
    },
  };
}

function makeGreeting(joints, root, phase) {
  const upper = joints.get("upperarm_r"), lower = joints.get("lowerarm_r") ?? joints.get("forearm_r");
  const hand = joints.get("hand_r"), finger = joints.get("middle_01_r");
  const index = joints.get("index_01_r"), pinky = joints.get("pinky_01_r");
  const chest = joints.get("spine_03") ?? joints.get("chest"), head = joints.get("head");
  if (!upper || !lower || !hand || !finger || !index || !pinky || !head) return null;
  const old = [upper, lower, hand].map(() => Quaternion.Identity());
  return (seconds, look) => {
    const raise = ease(seconds / .42) * ease((1.86 - seconds) / .53);
    if (raise === 0) return;
    const wave = ease((seconds - .35) / .23) * ease((1.55 - seconds) / .25);
    const swing = Math.sin((seconds - .40) * (12.5 + phase * 1.9)) * wave;
    const angle = root.rotation.y + look * .48;
    const forward = new Vector3(Math.sin(angle), 0, Math.cos(angle));
    const right = new Vector3(-forward.z, 0, forward.x);
    if (chest) rotateWorld(chest, Quaternion.RotationAxis(up, look * .23 * raise));
    rotateWorld(head, Quaternion.RotationAxis(up, look * .49 * raise));
    rotateWorld(head, Quaternion.RotationAxis(right, Math.sin(seconds * 4.9) * .064 * raise));
    [upper, lower, hand].forEach((node, i) => old[i].copyFrom(node.rotationQuaternion));

    const shoulder = position(upper);
    const arm = Vector3.Distance(shoulder, position(lower)) + Vector3.Distance(position(lower), position(hand));
    const target = shoulder.add(right.scale(arm * (.45 + .11 * swing)))
      .add(up.scale(arm * (.37 + phase * .12 - .035 * Math.abs(swing))))
      .add(forward.scale(arm * (.38 + .024 * swing)));
    solveLimb(upper, lower, () => position(hand), target, right.scale(.34).subtract(up).add(forward.scale(.18)));

    const wrist = position(hand);
    const fingers = up.add(right.scale(.27 + .29 * swing)).add(forward.scale(.05 + .09 * swing)).normalize();
    aim(hand, position(finger).subtract(wrist), fingers);
    const across = position(index).subtract(position(pinky));
    const around = vector => vector.subtract(fingers.scale(Vector3.Dot(vector, fingers))).normalize();
    const a = around(across), b = around(right.negate());
    const roll = Math.atan2(Vector3.Dot(Vector3.Cross(a, b), fingers), Vector3.Dot(a, b));
    rotateWorld(hand, Quaternion.RotationAxis(fingers, roll));
    [upper, lower, hand].forEach((node, i) => {
      Quaternion.SlerpToRef(old[i], node.rotationQuaternion, raise, node.rotationQuaternion);
    });
  };
}

export function createCrowdMotion(actor, groups) {
  const { root, contact, point, heights, offset, phase } = actor;
  const idle = idleSampler(groups);
  const route = routeFor(actor);
  const phaseAt = seconds => (seconds * (.82 + phase * .29) / 6 + phase) % 1;
  idle.apply(phaseAt(0));

  const pelvis = idle.joints.get("pelvis");
  const torso = idle.joints.get("spine_03");
  const legs = route ? ["l", "r"].map(side => {
    const thigh = idle.joints.get("thigh_" + side), calf = idle.joints.get("calf_" + side), foot = idle.joints.get("foot_" + side);
    if (!thigh || !calf || !foot) return null;
    // The MakeHuman foot bones are siblings of the leg chains.
    const endpoint = Vector3.TransformCoordinates(position(foot), calf.computeWorldMatrix(true).clone().invert());
    return { thigh, calf, foot, rest: foot.position.clone(), endpoint, arm: idle.joints.get("upperarm_" + side),
      forearm: idle.joints.get("lowerarm_" + side), hand: idle.joints.get("hand_" + side) };
  }).filter(Boolean) : [];
  const greet = makeGreeting(idle.joints, root, phase);
  const head = idle.joints.get("head");
  const neck = idle.joints.get("neck");

  function react(seconds, greeting) {
    const look = actor.attention ?? 0;
    if (head && Math.abs(look) > .003) {
      rotateWorld(head, Quaternion.RotationAxis(up, look * .64));
      if (neck) rotateWorld(neck, Quaternion.RotationAxis(up, look * .21));
    }
    if (greeting) greet?.(seconds - greeting.start, greeting.look);
  }

  function pose(seconds, animated, greeting) {
    idle.apply(phaseAt(seconds));
    const motion = route?.at(seconds, animated);
    const floor = motion ? route.floor(motion.along) : heights[0];
    root.position.set(motion?.x ?? point[0], floor + offset, motion?.z ?? point[2]);
    contact?.position.set(root.position.x, floor + .016, root.position.z);
    root.rotation.y = motion ? motion.heading + Math.PI * ease(motion.turn) : actor.yaw + (actor.talkTurn ?? 0);
    if (!motion || !animated || !legs.length || (!motion.effort && !(motion.turn > 0 && motion.turn < 1))) {
      react(seconds, greeting);
      return;
    }

    const { along, progress, effort, steps, turn, heading, reverse } = motion;
    const rotating = turn > 0 && turn < 1;
    const gait = (rotating ? turn * 4 : progress) * Math.PI;
    const forward = new Vector3(Math.sin(root.rotation.y), 0, Math.cos(root.rotation.y));
    const side = new Vector3(forward.z, 0, -forward.x);
    const straight = new Vector3(Math.sin(heading), 0, Math.cos(heading));
    if (pelvis) {
      const lift = (-.032 + .019 * Math.cos(2 * gait + .7)) * effort - (rotating ? .022 * Math.sin(Math.PI * turn) : 0);
      const transfer = .024 * Math.sin(gait) * effort;
      const world = pelvis.parent.computeWorldMatrix(true).clone().invert();
      pelvis.position.addInPlace(Vector3.TransformNormal(up.scale(lift).add(side.scale(transfer)), world));
      rotateWorld(pelvis, Quaternion.RotationAxis(up, .065 * Math.cos(gait) * effort));
      if (torso) rotateWorld(torso, Quaternion.RotationAxis(up, -.115 * Math.cos(gait) * effort));
    }

    for (const [i, leg] of legs.entries()) {
      leg.foot.position.copyFrom(leg.rest);
      const rest = position(leg.foot);
      let target, lift, pitch, footYaw = 0;
      if (rotating) {
        const p = turn * 4;
        const first = ease(p - i), second = ease(p - 2 - i);
        const pivot = heading + Math.PI / 2 * (first + second);
        const angle = pivot - root.rotation.y;
        const relative = rest.subtract(root.position);
        target = root.position.add(new Vector3(
          relative.x * Math.cos(angle) + relative.z * Math.sin(angle),
          relative.y, -relative.x * Math.sin(angle) + relative.z * Math.cos(angle)));
        lift = .048 * (Math.sin(Math.PI * first) + Math.sin(Math.PI * second));
        footYaw = angle;
        pitch = 0;
      } else {
        const step = footprint(progress, steps, i, actor.length);
        const stepAt = reverse ? actor.length - step.along : step.along;
        target = rest.add(straight.scale(step.along - (reverse ? actor.length - along : along)))
          .add(side.scale((i ? .046 : -.046) * effort));
        target.y += route.floor(stepAt) - floor;
        lift = (.060 + phase * .019) * step.lift;
        pitch = step.pitch * .21;
      }
      target.y += lift;
      const tip = calf => Vector3.TransformCoordinates(leg.endpoint, calf.computeWorldMatrix(true));
      const endpoint = solveLimb(leg.thigh, leg.calf, tip, target, forward.add(side.scale(i ? -.06 : .06)));
      leg.foot.position.copyFrom(Vector3.TransformCoordinates(endpoint, leg.foot.parent.computeWorldMatrix(true).clone().invert()));
      if (footYaw) rotateWorld(leg.foot, Quaternion.RotationAxis(up, footYaw));
      if (pitch) rotateWorld(leg.foot, Quaternion.RotationAxis(side, pitch));
      const swing = Math.cos(gait + (i ? Math.PI : 0)) * effort;
      if (leg.arm) rotateWorld(leg.arm, Quaternion.RotationAxis(side, swing * (.23 + phase * .1)));
      if (leg.forearm) rotateWorld(leg.forearm, Quaternion.RotationAxis(side, -.075 * effort + swing * .07));
      if (leg.hand) rotateWorld(leg.hand, Quaternion.RotationAxis(side, swing * -.075));
    }
    react(seconds,greeting);
  }
  return { pose, canGreet: Boolean(greet), location:seconds=>route?.at(seconds,true) };
}

// Pose the existing MakeHuman rig for the short car-exit sequence.
export function createRoadsideMotion(actor,groups) {
  const {root,offset}=actor;
  const idle=idleSampler(groups);
  const joint=name=>idle.joints.get(name);
  idle.apply(.12);
  const pelvis=joint("pelvis"),torso=joint("spine_03"),head=joint("head");
  const legs=["l","r"].map(side=>{
    const upper=joint("thigh_"+side),lower=joint("calf_"+side),foot=joint("foot_"+side);
    if (!upper || !lower || !foot) return null;
    return {upper,lower,foot,rest:foot.position.clone(),
      endpoint:Vector3.TransformCoordinates(position(foot),lower.computeWorldMatrix(true).clone().invert())};
  });
  const arms=["l","r"].map(side=>({
    upper:joint("upperarm_"+side),lower:joint("lowerarm_"+side),hand:joint("hand_"+side),
  }));

  return state=>{
    idle.apply((.12+state.clock*.13)%1);
    root.setEnabled(state.visible);
    if (!state.visible) return;
    root.position.set(state.x,state.y+offset,state.z);
    root.rotation.y=state.yaw;
    const forward=new Vector3(Math.sin(state.yaw),0,Math.cos(state.yaw));
    const right=new Vector3(forward.z,0,-forward.x);
    if (pelvis) {
      const shift=right.scale(.021*Math.sin(state.gait)*state.effort)
        .add(up.scale(-state.crouch-.023*state.effort+.014*Math.cos(state.gait*2)*state.effort));
      pelvis.position.addInPlace(Vector3.TransformNormal(shift,pelvis.parent.computeWorldMatrix(true).clone().invert()));
    }
    if (torso) {
      rotateWorld(torso,Quaternion.RotationAxis(right,state.crouch*.42+.06*state.gesture));
      rotateWorld(torso,Quaternion.RotationAxis(up,.11*Math.sin(state.gait)*state.effort-.13*state.gesture));
    }

    for (const [i,leg] of legs.entries()) {
      if (!leg) continue;
      leg.foot.position.copyFrom(leg.rest);
      const phase=state.gait+i*Math.PI;
      const stride=.235*Math.cos(phase)*state.effort*(state.reverses?-1:1);
      const lift=.068*Math.max(0,Math.sin(phase))*state.effort;
      const target=position(leg.foot).add(forward.scale(stride+state.crouch*.55))
        .add(up.scale(lift+state.crouch*.18));
      const tip=node=>Vector3.TransformCoordinates(leg.endpoint,node.computeWorldMatrix(true));
      const reached=solveLimb(leg.upper,leg.lower,tip,target,forward.add(right.scale(i?.08:-.08)));
      leg.foot.position.copyFrom(Vector3.TransformCoordinates(reached,leg.foot.parent.computeWorldMatrix(true).clone().invert()));
    }

    for (const [i,arm] of arms.entries()) {
      if (!arm.upper || !arm.lower || !arm.hand) continue;
      const side=i?1:-1;
      const gesture=state.gesture*(i?1:.66);
      const brace=state.crouch*.46;
      rotateWorld(arm.upper,Quaternion.RotationAxis(right,.25*Math.cos(state.gait+i*Math.PI)*state.effort));
      if (gesture+brace<.015) continue;
      const shoulder=position(arm.upper),rest=position(arm.hand);
      const lift=.08+.045*Math.sin(state.clock*8+i*.8)*gesture;
      const open=shoulder.add(right.scale(side*.40)).add(forward.scale(.27)).add(up.scale(-.28+lift));
      const braceTarget=shoulder.add(right.scale(side*.28)).add(forward.scale(.27)).add(up.scale(-.38));
      const target=Vector3.Lerp(rest,gesture>brace?open:braceTarget,Math.min(1,gesture+brace));
      solveLimb(arm.upper,arm.lower,()=>position(arm.hand),target,right.scale(side*.58).subtract(up));
    }

    if (head) {
      const turn=clamp(state.head,-.8,.8)*.37;
      rotateWorld(head,Quaternion.RotationAxis(up,turn+.14*Math.sin(state.clock*12)*state.gesture));
      rotateWorld(head,Quaternion.RotationAxis(right,.12*state.crouch+.073*Math.sin(state.clock*9)*state.gesture));
    }
  };
}
