import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { ImportMeshAsync } from "@babylonjs/core/Loading/sceneLoader.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { factory } from "./factory-site.js";
import { assetRoot } from "./render-materials.js";

const smooth = (t,a,b) => {
  const x = Math.max(0,Math.min(1,(t-a)/(b-a)));
  return x*x*(3-2*x);
};
const slide = (a,b,t) => a+(b-a)*t;
const aim = (node, endpoint, target) => {
  const world = node.computeWorldMatrix(true);
  const origin = world.getTranslation();
  const current = endpoint.computeWorldMatrix(true).getTranslation().subtract(origin).normalize();
  const direction = target.subtract(origin).normalize();
  const delta = Quaternion.FromUnitVectorsToRef(current,direction,new Quaternion());
  const parent = node.parent.computeWorldMatrix(true);
  const inParent = Quaternion.FromRotationMatrix(parent.getRotationMatrix());
  node.rotationQuaternion.copyFrom(inParent.conjugate().multiply(delta).multiply(inParent).multiply(node.rotationQuaternion)).normalize();
};

function reach(joints, side, position, weight) {
  const upper = joints.get("upperarm_"+side), fore = joints.get("lowerarm_"+side), hand = joints.get("hand_"+side);
  const shoulder = upper.computeWorldMatrix(true).getTranslation();
  const elbow = fore.computeWorldMatrix(true).getTranslation();
  const wrist = hand.computeWorldMatrix(true).getTranslation();
  const a = Vector3.Distance(shoulder,elbow), b = Vector3.Distance(elbow,wrist);
  const point = Vector3.Lerp(wrist,position,weight);
  const direction = point.subtract(shoulder);
  if (direction.lengthSquared()<1e-8) return;
  const length = Math.min(a+b-.009,Math.max(Math.abs(a-b)+.009,direction.length()));
  const axial = direction.normalize();
  const down = new Vector3(side==="l" ? .26 : -.26,-1,.24);
  const pole = down.subtract(axial.scale(Vector3.Dot(down,axial))).normalize();
  const fraction = (a*a-b*b+length*length)/(2*length);
  const bend = Math.sqrt(Math.max(0,a*a-fraction*fraction));
  aim(upper,fore,shoulder.add(axial.scale(fraction)).add(pole.scale(bend)));
  aim(fore,hand,shoulder.add(axial.scale(length)));
  const finger = joints.get("middle_01_"+side);
  if (finger && weight>.02) {
    const palm = hand.computeWorldMatrix(true).getTranslation();
    // The wrist stops just off the panel and the palm turns into the face.
    const contact = palm.add(new Vector3(side==="l" ? .30 : -.30,.46,-.77));
    aim(hand,finger,Vector3.Lerp(finger.computeWorldMatrix(true).getTranslation(),contact,weight));
  }
}

function localTracks(group) {
  return new Map(group.targetedAnimations.map(({target,animation}) =>
    [target.name + ":" + animation.targetProperty,{target,animation,key:animation.targetProperty}]));
}

function worker(result, label, name) {
  const nodes = [...result.transformNodes,...result.meshes];
  const rig = nodes.find(node => node.name===name);
  const joints = new Map(rig.getDescendants().map(node => [node.name,node]));
  const idleGroup = result.animationGroups.find(group => group.name===label+":idle");
  const walkGroup = result.animationGroups.find(group => group.name===label+":walk");
  const walk = localTracks(walkGroup);
  const tracks = [...localTracks(idleGroup)].map(([key,track])=>({...track, walk:walk.get(key)?.animation}));
  const frame = (animation,phase) => {
    const keys=animation.getKeys();
    return animation.evaluate(slide(keys[0].frame,keys.at(-1).frame,phase));
  };

  function pose(time, distance, activity, work) {
    // Advance the two-step gait by travelled distance so a slow approach
    // cannot cycle through footfalls while the character stands still.
    const gait = (distance/1.36)%1;
    const rest = (time%6)/6;
    for (const {target,key,animation,walk} of tracks) {
      const legs = /^(foot|ball|thigh|calf)_/.test(target.name);
      const still = frame(animation,legs ? .12 : rest);
      const value = walk && activity>0
        ? (key==="rotationQuaternion" ? Quaternion.Slerp(still,frame(walk,gait),activity)
          : Vector3.Lerp(still,frame(walk,gait),activity))
        : still;
      target[key].copyFrom(value);
    }
    // A controlled lean transfers weight toward the supported hands.
    const chest=joints.get("spine_03");
    chest.rotationQuaternion.multiplyInPlace(Quaternion.RotationAxis(Vector3.Right(),-.10*work));
    rig.computeWorldMatrix(true);
  }

  return { rig, joints, pose };
}

export async function loadLiveAssembly(world) {
  const { scene } = world;
  const result = await ImportMeshAsync(assetRoot+"assembly-workshop.glb",scene,{pluginOptions:{gltf:{animationStartMode:0}}});
  const root = new TransformNode("Interactive GX-100 workshop",scene);
  root.position.set(factory.x+5.65,factory.y+.034,factory.z+9.15);
  result.meshes[0].parent=root;
  for (const group of result.animationGroups) group.stop();
  const lead = worker(result,"lead","Panel installer rig");
  const mate = worker(result,"mate","Assembly technician rig");
  const panel = result.transformNodes.find(node => node.name==="Sliding composite panel");
  if(!panel) throw new Error("The panel model could not load.");
  for (const mesh of result.meshes) {
    if (!mesh.getTotalVertices()) continue;
    mesh.receiveShadows=true;
    mesh.isPickable=false;
    for (const light of world.factoryLights) light.includedOnlyMeshes.push(mesh);
    if (!world.lowDetail && !mesh.material?.needAlphaBlending()) world.shadows?.addShadowCaster(mesh);
  }
  root.setEnabled(false);

  function draw(t) {
    const seat = smooth(t,4.15,7.70);
    const test = smooth(t,8.00,8.62)*(1-smooth(t,9.13,9.72));
    const withdraw=smooth(t,10.05,12.15);
    panel.position.set(slide(1.38,.718,seat),1.152+.013*Math.sin(Math.PI*seat),.016*(1-seat));
    panel.computeWorldMatrix(true);
    for(const [model,assist] of [[lead,false],[mate,true]]) {
      const timeToSet = assist ? 2.72 : 2.18;
      const walkIn = smooth(t,.1,timeToSet);
      const travel = assist ? 1.26 : .97;
      const shuffle=assist ? .54*seat : 0;
      const enter = smooth(t,.06,.51)*(1-smooth(t,timeToSet-.53,timeToSet));
      const sidestep = assist ? .52*smooth(t,4.18,4.63)*(1-smooth(t,7.03,7.54)) : 0;
      const back = .78*smooth(t,10.07,10.53)*(1-smooth(t,11.65,12.17));
      const contact = smooth(t,assist?2.42:1.98,3.61);
      const left = contact*(1-smooth(t,9.27,10.23));
      const right = contact*(1-smooth(t,9.03,10.02));
      const x = assist ? 1.32-shuffle+.24*withdraw : -.48-.08*(1-walkIn)-.14*withdraw;
      const z = .538+travel*(1-walkIn)+.56*withdraw;
      model.rig.position.set(x,0,z);
      model.rig.rotationQuaternion.copyFrom(Quaternion.RotationAxis(Vector3.Up(),
        Math.PI+(assist ? .14-.31*seat : -.115)+.21*withdraw));
      model.pose(t+(assist?.26:0),travel*walkIn+shuffle+withdraw*.65,Math.max(enter,sidestep,back),contact*(1-withdraw));
      if(left>.001) {
        const point=new Vector3(assist?panel.position.x-.285:-.64,1.24+(assist?.08:0),.126+panel.position.z);
        reach(model.joints,"l",point.add(root.position),left);
      }
      if(right>.001) {
        const point=new Vector3(assist?slide(panel.position.x+.166,.19,test*.85):-.23,
          1.20+(assist?.22*test:.10),.126+panel.position.z);
        reach(model.joints,"r",point.add(root.position),right);
      }
    }
  }

  return { root, draw };
}
