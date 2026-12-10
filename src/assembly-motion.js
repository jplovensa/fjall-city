import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { ownSceneAssets, stageModels } from "./scene-assets.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { buildAssemblyStage } from "./assembly-stage.js";
import { factory } from "./factory-site.js";
import { assetRoot } from "./render-materials.js";

const smooth = (t,a,b) => {
  const x = Math.max(0,Math.min(1,(t-a)/(b-a)));
  return x*x*(3-2*x);
};
const slide = (a,b,t) => a+(b-a)*t;
const jointDelta = new Quaternion();
const parentInverse = new Matrix();
const currentDirection = new Vector3();
const targetDirection = new Vector3();
const aim = (node, endpoint, target) => {
  const origin = node.computeWorldMatrix(true).getTranslation();
  node.parent.computeWorldMatrix(true).invertToRef(parentInverse);
  // Use the complete inverse transform. The imported root can be mirrored.
  Vector3.TransformNormalToRef(endpoint.subtract(origin), parentInverse, currentDirection);
  Vector3.TransformNormalToRef(target.subtract(origin), parentInverse, targetDirection);
  if (currentDirection.lengthSquared() < 1e-8 || targetDirection.lengthSquared() < 1e-8) return;
  Quaternion.FromUnitVectorsToRef(currentDirection.normalize(), targetDirection.normalize(), jointDelta);
  jointDelta.multiplyToRef(node.rotationQuaternion, node.rotationQuaternion);
  node.rotationQuaternion.normalize();
};
const gripDirection = new Vector3(0, .86, -.51);
const seamDirection = new Vector3(-.22, .20, -.95);

function reach(joints, side, position, weight, inspection = 0) {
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
  aim(upper,elbow,shoulder.add(axial.scale(fraction)).add(pole.scale(bend)));
  aim(fore,hand.computeWorldMatrix(true).getTranslation(),shoulder.add(axial.scale(length)));
  const finger = joints.get("middle_01_"+side);
  if (finger) {
    const palm = hand.computeWorldMatrix(true).getTranslation();
    const fingerAt = finger.computeWorldMatrix(true).getTranslation();
    const direction = Vector3.Lerp(gripDirection, seamDirection, inspection).normalize();
    const tip = palm.add(direction.scale(Vector3.Distance(palm, fingerAt)));
    aim(hand, fingerAt, Vector3.Lerp(fingerAt, tip, weight));
    const curl = weight * (1 - inspection);
    for (const name of ["index", "middle", "ring", "pinky"]) {
      const proximal = joints.get(name+"_01_"+side);
      const next = joints.get(name+"_02_"+side);
      const tip = joints.get(name+"_03_"+side);
      if (!proximal || !next || !tip) continue;
      const end = next.computeWorldMatrix(true).getTranslation();
      aim(proximal, end, end.add(new Vector3(0, -.007*curl, -.022*curl)));
      const last = tip.computeWorldMatrix(true).getTranslation();
      aim(next, last, last.add(new Vector3(0, -.016*curl, -.018*curl)));
    }
  }
}

function sidestep(joints, side, point, weight) {
  const thigh=joints.get("thigh_"+side), calf=joints.get("calf_"+side), foot=joints.get("foot_"+side);
  const upper=thigh.computeWorldMatrix(true).getTranslation();
  const knee=calf.computeWorldMatrix(true).getTranslation();
  const ankle=foot.computeWorldMatrix(true).getTranslation();
  const a=Vector3.Distance(upper,knee), b=.428*thigh.absoluteScaling.y;
  const direction=Vector3.Lerp(ankle,point,weight).subtract(upper);
  const length=Math.max(Math.abs(a-b)+.008,Math.min(a+b-.008,direction.length()));
  const path=direction.normalize();
  const bend=new Vector3(0,0,-1);
  const pole=bend.subtract(path.scale(Vector3.Dot(bend,path))).normalize();
  const along=(length*length+a*a-b*b)/(2*length);
  const desired=upper.add(path.scale(along)).add(pole.scale(Math.sqrt(Math.max(0,a*a-along*along))));
  const actual=upper.add(path.scale(length));
  aim(thigh,knee,desired);
  const calfMatrix=calf.computeWorldMatrix(true);
  aim(calf,Vector3.TransformCoordinates(new Vector3(0,.428,0),calfMatrix),actual);
  foot.position.copyFrom(Vector3.TransformCoordinates(actual,foot.parent.computeWorldMatrix(true).clone().invert()));
}

const lateralSteps={
  l:[[4.32,4.98],[5.84,6.56]],
  r:[[5.04,5.79],[6.64,7.45]],
};
function lateralFoot(side,t,origin){
  let travel=0, height=0;
  for(const [start,end] of lateralSteps[side]){
    const move=smooth(t,start,end);
    travel+=.29*move;
    height+=.059*Math.sin(Math.PI*move)**2;
  }
  return origin.add(new Vector3(1.31+(side==="l"?-.205:.205)-travel,.076+height,side==="l"?.628:.566));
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

  function pose(time, distance, activity, work, effort, assist) {
    // Advance the two-step gait by travelled distance so a slow approach
    // cannot cycle through footfalls while the character stands still.
    const gait = ((assist ? .37 : .13) + distance / (assist ? 1.36 : 1.22)) % 1;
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
    chest.rotationQuaternion.multiplyInPlace(Quaternion.FromEulerAngles(
      -.082*work - .029*effort, (assist ? -.064 : .046)*effort, .012*work*Math.sin(time*2.1)
    ));
    rig.computeWorldMatrix(true);
  }

  return { rig, joints, pose };
}

export async function loadLiveAssembly(world) {
  const { scene } = world;
  const [result]=await stageModels(scene,[assetRoot+"assembly-workshop.glb"]);
  const scope=ownSceneAssets(world,()=>{
    result.addAllToScene();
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
    const stage = buildAssemblyStage(world,root,panel,result.meshes.filter(mesh=>mesh.getTotalVertices()));
    root.setEnabled(false);

    function draw(t) {
      const seat = smooth(t,4.43,7.6);
      const test = smooth(t,8.50,8.97)*(1-smooth(t,9.75,10.21));
      const withdraw=smooth(t,10.88,13.38);
      // A small change in speed at the joint gives the guided panel a clear stop.
      const takeUp = smooth(t,4.22,4.62)*.079;
      const fit = smooth(t,7.1,7.86)*.065;
      const progress = takeUp + .856*seat + fit;
      panel.position.set(slide(1.38,.718,progress),1.152,.010*(1-progress));
      panel.computeWorldMatrix(true);
      for(const [model,assist] of [[lead,false],[mate,true]]) {
        const timeToSet = assist ? 3.08 : 2.42;
        const walkIn = smooth(t,.1,timeToSet);
        const travel = assist ? 1.68 : 1.22;
        const shuffle=assist ? .58*progress : 0;
        const enter = smooth(t,.06,.51)*(1-smooth(t,timeToSet-.53,timeToSet));
        const sideWeight=assist ? smooth(t,4.10,4.34)*(1-smooth(t,10.75,11.07)) : 0;
        const back = .65*smooth(t,10.92,11.32)*(1-smooth(t,12.76,13.37));
        const start = assist ? 2.78 : 2.13;
        const contact = smooth(t,start,3.78);
        const left = smooth(t,start,3.66)*(1-smooth(t,10.24,10.90));
        const right = smooth(t,start+.17,4.02)*(1-smooth(t,9.93,10.63));
        const effort = smooth(t,4.18,5.10)*(1-smooth(t,7.08,8.52));
        const sway = .016*(Math.sin(t*2.5)+.24*Math.sin(t*4.7));
        const x = assist ? 1.22-shuffle+.30*withdraw-.10*test+sway : -.45-.10*(1-walkIn)-.18*withdraw+sway;
        const z = .545+travel*(1-walkIn)+.71*withdraw-.074*test-.039*effort;
        model.rig.position.set(x,-.031*sideWeight,z);
        model.rig.rotationQuaternion.copyFrom(Quaternion.RotationAxis(Vector3.Up(),
          Math.PI+(assist ? .14-.31*seat : -.115)+.21*withdraw));
        const distance = travel*walkIn + shuffle - withdraw*.69 + .72;
        model.pose(t+(assist?.26:0),distance,Math.max(enter,back),contact*(1-withdraw),effort,assist);
        if(sideWeight>.001){
          for(const side of ["l","r"]) sidestep(model.joints,side,lateralFoot(side,t,root.position),sideWeight);
        }
        const [leftGrip,rightGrip]=stage.grips[assist?"mate":"lead"];
        const leftAt=leftGrip.computeWorldMatrix(true).getTranslation();
        const rightAt=rightGrip.computeWorldMatrix(true).getTranslation();
        const seam=root.position.add(new Vector3(-.03,1.44,.167));
        const inspection = assist ? test : 0;
        if(left>.001) reach(model.joints,"l",leftAt,left);
        if(right>.001) reach(model.joints,"r",Vector3.Lerp(rightAt,seam,inspection),right,inspection);
      }
      stage.updateCrew([lead,mate]);
    }

    return { root, draw };
  },[result]);
  return {...scope.value,dispose:scope.dispose};
}
