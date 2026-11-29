import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder.js";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder.js";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder.js";
import { SceneLoader } from "@babylonjs/core/Loading/sceneLoader.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { buildLayup, layupViews } from "./panel-line.js";
import { factory } from "./factory-site.js";
import { applyMaps, assetRoot, makePbr, setArchitecturalGlass } from "./render-materials.js";

const stage = (name, copy, seconds, from, at) => ({ name, copy, seconds, from, at });
const production = [
  stage("Receive beads", "Dry polystyrene beads arrive in sealed containers. The receiving hopper feeds the line.", 4.8, [-15.3,2.8,-14.55], [-17.92,1.89,-11.7]),
  stage("Pre-expand", "In the pre-expander, steam expands the beads into lightweight, air-filled cells. The viewing window shows that change.", 5.5, [-6.07,3.18,-11.3], [-9,2.17,-8.72]),
  stage("Condition", "Expanded beads rest in ventilated silos before moulding. The simulation condenses this waiting period.", 5.0, [-11.08,5.73,-8.25], [-15.04,4.62,-8.60]),
  stage("Mould a block", "The conditioned beads fuse in the block mould. The exit gate opens to release a single EPS block onto rollers.", 6.0, [5.6,3.3,-1.72], [.25,1.67,-5.38]),
  stage("Cool and inspect", "The block cools before cutting. The inspection station checks the block faces and releases it to the next station.", 4.7, [7.9,2.5,-8.89], [3.67,1.56,-5.28]),
  stage("Cut into boards", "A moving wire carriage cuts the block into boards. The separated layers move down the conveyor.", 5.7, [11.5,2.9,-1.65], [7.45,1.64,-5.32]),
  stage("Transfer EPS boards", "The cut EPS boards leave the foam line. The next station combines the core with its two reinforced facings.", 5.4, [19.01,2.75,-1.85], [15.85,1.32,-5.34]),
  ...layupViews.map(args => stage(...args)),
];
const assembly = [
  stage("Set the panel", "Two installers approach the jig. One braces the reference panel while the other reaches for the supported second panel.", 3.5, [11.60,2.54,14.55], [5.70,1.17,9.25]),
  stage("Guide and seat", "The installers shift their stance and guide the panel along the jig until the joint seats.", 4.8, [9.21,2.02,12.03], [5.73,1.21,9.32]),
  stage("Check the joint", "One installer checks the seam while the other steadies the panel. They release their grips and step back to reveal the joint.", 3.7, [9.36,2.17,12.01], [5.69,1.15,9.24]),
];
const ease = (v) => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); };
const blend = (a, b, t) => a + (b - a) * t;
const worldPosition = (local) => new Vector3(factory.x + local[0], factory.y + local[1], factory.z + local[2]);

function buildProcess(world) {
  const { scene } = world;
  const root = new TransformNode("Animated EPS process", scene);
  root.position.copyFrom(worldPosition([0,0,0]));
  const finish = (name, colour, rough, metal) => makePbr(scene, name, colour, rough, metal);
  const panel = applyMaps(finish("Fine cell EPS", [.88,.92,.91], .96), "eps", { maps:"n", normal:.43 });
  const bead = finish("Expanded polystyrene beads", [.92,.94,.91], .78);
  const steel = finish("Brushed process steel", [.42,.49,.47], .35, .63);
  const lid = finish("Basalt machine frames", [.057,.079,.076], .42, .34);
  const glass = finish("Process viewing window", [.60,.78,.81], .16, 0);
  setArchitecturalGlass(glass, [.63,.81,.84], .23);
  const alert = finish("Inspection status", [.71,.24,.051], .34);
  const ribbon = finish("Pallet banding", [.071,.128,.10], .59);
  const own = (mesh, material, x,y,z) => {
    mesh.material = material;
    mesh.parent = root;
    mesh.position.set(x,y,z);
    mesh.isPickable = false;
    mesh.receiveShadows = true;
    for (const light of world.factoryLights) light.includedOnlyMeshes.push(mesh);
    return mesh;
  };
  const box = (name, material, x,y,z, width,height,depth) =>
    own(CreateBox(name,{width,height,depth},scene),material,x,y,z);
  const cylinder = (name, material,x,y,z,r,h) =>
    own(CreateCylinder(name,{diameter:r*2,height:h,tessellation:48},scene),material,x,y,z);
  const view = cylinder("Illustrated expansion cutaway",glass,-9,2.21,-8.70,.66,1.48);
  cylinder("Cutaway inspection collar",steel,-9,1.47,-8.70,.68,.13);
  cylinder("Cutaway inspection collar",steel,-9,2.98,-8.70,.68,.13);
  for (const x of [-9.65,-8.35]) box("Cutaway frame side",lid,x,2.23,-8.7,.064,1.48,.09);
  const siloView = cylinder("Conditioning sample cutaway",glass,-15.04,4.63,-8.60,.41,1.75);
  cylinder("Silo sample window lower frame",steel,-15.04,3.76,-8.60,.425,.085);
  cylinder("Silo sample window upper frame",steel,-15.04,5.51,-8.60,.425,.085);

  const beads = Array.from({length:100}, (_, index) => {
    const particle = own(CreateSphere("EPS bead sample", {diameter:.099,segments:5},scene),bead,0,0,0);
    const seed = ((1664525 * (index+747) + 1013904223) >>> 0) / 4294967296;
    return {particle, angle:index*2.39996, height:((index*37)%101)/100, seed};
  });
  const gate = box("Moving mould exit gate",lid,.116,2.03,-5.40,.19,2.53,3.37);
  const block = box("Moulded EPS block",panel,-1.25,1.44,-5.30,2.30,1.31,2.30);
  const led = box("Inspection cycle signal",alert,4.11,3.22,-3.75,.28,.24,.18);
  const carriage = box("Animated cutting carriage",steel,6.53,3.22,-5.31,.16,.11,2.82);
  const wire = box("Visible cutting line",steel,6.53,2.74,-5.31,.016,.016,2.62);
  const boards = Array.from({length:8}, (_, index) =>
    box("Separated EPS board " + (index+1),panel,7.06,.83+index*.163,-5.30,2.27,.148,2.28));
  const bands = [-.67,.67].flatMap((x) => [
    box("Dispatch band top",ribbon,17.36+x,2.02,-5.30,.074,.02,2.34),
    ...[-6.45,-4.15].map((z) => box("Dispatch band side",ribbon,17.36+x,1.40,z,.074,1.23,.02)),
  ]);
  const drawLayup = buildLayup(scene, root, { box, cylinder, finish, panel, steel, lid });
  root.setEnabled(false);
  return {
    close() { root.setEnabled(false); drawLayup(-1,0); },
    draw(index, progress, elapsed) {
      root.setEnabled(true);
      drawLayup(index - 7, progress);
      view.setEnabled(index === 1);
      siloView.setEnabled(index === 2);
      for (const {particle,angle,height,seed} of beads) {
        const visible = index < 3 && (index > 0 || height < .65);
        particle.setEnabled(visible);
        if (!visible) continue;
        if (index === 0) {
          const falling = (height+elapsed*.63)%1;
          const swirl = .12+falling*.30;
          particle.position.set(-17.92+Math.cos(angle)*swirl, 2.95-falling*.90, -11.71+Math.sin(angle)*swirl);
          particle.scaling.setAll(.57);
        } else if (index === 1) {
          const grow = blend(.40,1.20,ease(progress));
          const r = (.14+seed*.43);
          const lift = .53*((height+elapsed*.16)%1);
          particle.position.set(-9+Math.cos(angle+elapsed*.42)*r,1.57+height*.65+lift,-8.7+Math.sin(angle+elapsed*.42)*r);
          particle.scaling.setAll(grow);
        } else {
          const r = .30*Math.sqrt(height), angle2 = angle + elapsed*.07;
          particle.position.set(-15.04+Math.cos(angle2)*r,3.86+seed*1.53,-8.6+Math.sin(angle2)*r);
          particle.scaling.setAll(1.04);
        }
      }
      gate.position.y = 2.03 + (index < 3 ? 0 : index === 3 ? ease((progress-.18)/.52) : 1)*2.39;
      block.setEnabled(index >= 3 && index <= 5 && !(index === 5 && progress > .70));
      block.position.x = index === 3 ? blend(-1.26,2.10,ease((progress-.24)/.69))
        : index === 4 ? blend(2.10,4.02,ease(progress)) : blend(4.02,6.6,ease(progress/.55));
      led.setEnabled(index === 4);
      if (index === 4) {
        const ok = progress > .74;
        alert.albedoColor.set(ok ? .11 : .70, ok ? .72 : .24, ok ? .34 : .05);
        alert.emissiveColor.copyFrom(alert.albedoColor).scaleInPlace(.49);
      }
      const cutting = index === 5 ? Math.sin(Math.PI*ease(progress)) : 0;
      carriage.position.y = 3.21 - cutting*1.10;
      wire.position.y = 2.96 - cutting*1.30;
      for (const [i,board] of boards.entries()) {
        board.setEnabled(index === 6 || (index === 5 && progress > .64));
        board.position.x = index === 6 ? blend(9.38,17.36,ease(progress))
          : blend(6.6,9.38,ease((progress-.64)/.36));
        const party = index === 5 ? Math.sin(Math.PI*ease((progress-.64)/.36))*.067 : 0;
        board.position.y = .836 + i*(.157+party);
      }
      for (const band of bands) band.setEnabled(index === 6 && progress > .86);
    },
  };
}

export function makeFactoryExhibit(ui, world) {
  const total = (steps) => steps.reduce((n, item) => n + item.seconds, 0);
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const process = buildProcess(world);
  let demo, assemblyPromise, asset, playing=false, time=0, last=-1, request=0;
  const label = (n) => Number(n).toFixed(0).padStart(2, "0");
  const seek = (next) => {
    if (!demo) return;
    time = Math.max(0, Math.min(total(demo.steps), next));
    render();
  };

  function loadAssembly() {
    if (!assemblyPromise) {
      assemblyPromise = SceneLoader.ImportMeshAsync("",assetRoot,"gx100-installers.glb?v=planted-steps",world.scene).then((result) => {
        const root = new TransformNode("Blender assembly exhibit",world.scene);
        root.position.copyFrom(worldPosition([5.65,.022,9.15]));
        result.meshes[0].parent=root;
        for (const mesh of result.meshes) {
          if (!mesh.getTotalVertices()) continue;
          mesh.receiveShadows=true;
          mesh.isPickable=false;
          for (const light of world.factoryLights) light.includedOnlyMeshes.push(mesh);
          if (!world.lowDetail && !mesh.material?.needAlphaBlending()) world.shadows?.addShadowCaster(mesh);
        }
        const clips=result.animationGroups;
        if (!clips.length) throw new Error("The assembly motion could not load.");
        for (const clip of clips) {
          clip.start(false);
          clip.pause();
        }
        root.setEnabled(false);
        return {root,clips};
      }).catch((error)=>{ assemblyPromise=null; throw error; });
    }
    return assemblyPromise;
  }

  function close() {
    request++;
    demo=null; playing=false; last=-1;
    process.close();
    asset?.root.setEnabled(false);
    ui["factory-demo"].hidden=true;
  }

  async function open(kind) {
    close();
    const current=++request;
    demo={ kind,steps:kind==="assembly" ? assembly : production };
    time=0;
    ui["factory-demo"].hidden=false;
    ui["demo-type"].textContent=kind==="assembly" ? "Panel assembly demonstration" : "GX-100 production simulation";
    ui["demo-controls"].hidden=true;
    ui["demo-steps"].replaceChildren();
    ui["demo-title"].textContent="Preparing the demonstration";
    ui["demo-copy"].textContent="";
    if (kind==="assembly") {
      try { asset=await loadAssembly(); }
      catch (error) {
        if (request===current) ui["demo-title"].textContent=error.message;
        return;
      }
      if (request!==current) return;
      asset.root.setEnabled(true);
    }
    let offset=0;
    for (const item of demo.steps) {
      const start=offset;
      offset+=item.seconds;
      const button=Object.assign(document.createElement("button"),{
        type:"button",textContent:item.name,onclick:()=>seek(start+.001),
      });
      ui["demo-steps"].append(button);
    }
    ui["demo-scrub"].max=total(demo.steps);
    ui["demo-controls"].hidden=false;
    playing=!reducedMotion.matches;
    render();
  }

  function render() {
    if (!demo || ui["demo-controls"].hidden) return;
    let remaining=time, index=0;
    for (;index<demo.steps.length-1 && remaining>=demo.steps[index].seconds;index++) {
      remaining-=demo.steps[index].seconds;
    }
    const step=demo.steps[index], t=Math.min(1,remaining/step.seconds);
    if (last!==index) {
      last=index;
      ui["demo-title"].textContent=step.name;
      ui["demo-copy"].textContent=step.copy;
      [...ui["demo-steps"].children].forEach((button,i)=>button.setAttribute("aria-pressed",String(i===index)));
    }
    ui["demo-scrub"].value=time;
    ui["demo-clock"].textContent=label(time)+" / "+label(total(demo.steps))+" s";
    ui["demo-play"].textContent=playing ? "Pause" : "Play";
    if (demo.kind==="assembly") {
      for (const clip of asset.clips) clip.goToFrame(blend(clip.from,clip.to,time/total(demo.steps)));
    } else process.draw(index,t,time);
    const motion=reducedMotion.matches ? 0 : t*.45;
    const from=worldPosition(step.from), target=worldPosition(step.at);
    world.camera.position.copyFrom(Vector3.Lerp(from,target,motion*.16));
    world.camera.fov=.88;
    world.camera.setTarget(target);
    world.recenterLight(target.x,target.y,target.z);
  }

  ui["demo-play"].addEventListener("click",()=>{
    if (!demo) return;
    if (time>=total(demo.steps)) time=0;
    playing=!playing;
    render();
  });
  ui["demo-restart"].addEventListener("click",()=>seek(0));
  ui["demo-scrub"].addEventListener("input",(event)=>seek(+event.target.value));
  return {
    open,close,active:()=>Boolean(demo),
    frame(dt) {
      if (playing && demo) {
        time=Math.min(total(demo.steps),time+dt);
        if (time===total(demo.steps)) playing=false;
        render();
      }
    },
  };
}
