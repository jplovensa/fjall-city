import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder.js";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { GlowLayer } from "@babylonjs/core/Layers/glowLayer.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { applyMaps, makePbr, setArchitecturalGlass } from "./render-materials.js";
import { buildMaterialExhibits } from "./materials-exhibits.js";
import { materialLab, specimenBays } from "./materials-lab-site.js";

export function buildMaterialsLab({ scene, shadows, lowDetail }) {
  const root = new TransformNode("Fjäll Materials Lab", scene);
  root.position.set(...materialLab.origin);
  const finish = (name, rgb, rough, metal) => makePbr(scene, "Materials Lab / " + name, rgb, rough, metal);
  const warmStone = applyMaps(finish("Honed limestone", [.78,.72,.62], .82), "campus-mineral", { maps:"dn", repeat:2.2, normal:.26 });
  const floor = applyMaps(finish("Honed terrazzo floor", [.76,.75,.68], .68), "campus-terrazzo", { maps:"dn", repeat:6, normal:.30 });
  const timber = applyMaps(finish("Smoked oak cladding", [.71,.57,.41], .62), "oak", { maps:"dn", repeat:1.5, normal:.26 });
  const metal = finish("Charcoal mullions", [.063,.091,.088], .46, .59);
  const roofing = applyMaps(finish("Pavilion charcoal roof", [.13,.171,.163], .59, .59), "roof-seam", { maps:"n", repeat:3, normal:.21 });
  const deepTeal = finish("Teal joinery", [.07,.23,.205], .52, .14);
  const darkness = finish("Shadow gap", [.027,.042,.036], .68);
  const glass = finish("Clear display glazing", [.73,.85,.84], .18);
  setArchitecturalGlass(glass, [.73,.85,.84], .16);
  const light = finish("Warm exhibit light", [.92,.82,.61], .38);
  light.emissiveColor.set(.87,.76,.52);

  const diffuser = finish("Mint LED diffuser", [.20,.70,.55], .29);
  diffuser.emissiveColor.set(.36,1.05,.79);
  const bezel = finish("Anodised sign housing", [.057,.085,.076], .32,.69);
  const byMaterial = new Map();
  function box(name, mat, x,y,z,w,h,d) {
    const mesh = CreateBox(name,{width:w,height:h,depth:d},scene);
    mesh.parent=root;
    mesh.position.set(x,y,z);
    mesh.material=mat;
    if (!byMaterial.has(mat)) byMaterial.set(mat, []);
    byMaterial.get(mat).push(mesh);
    return mesh;
  }

  function sign(title, tagline, x,y,z,width,height) {
    const depth = .138;
    box(title + " · powder-coated housing",bezel,x,y,z+.033,width,height,depth);
    const rim = .021;
    for (const direction of [-1,1]) {
      box(title + " · vertical LED diffuser",diffuser,x+direction*(width-rim)/2,y,z-.039,rim,height,.018);
      box(title + " · horizontal LED diffuser",diffuser,x,y+direction*(height-rim)/2,z-.039,width-rim*2,rim,.018);
    }
    const texture = new DynamicTexture("Lab sign / "+title, {width:2048,height:384},scene,true);
    const ctx = texture.getContext();
    const gradient = ctx.createLinearGradient(0,0,0,384);
    gradient.addColorStop(0,"#163c33");
    gradient.addColorStop(.55,"#0a211d");
    gradient.addColorStop(1,"#14342b");
    ctx.fillStyle=gradient;
    ctx.fillRect(0,0,2048,384);
    ctx.fillStyle="#80e5c6";
    ctx.font="600 48px sans-serif";
    ctx.textAlign="center";
    ctx.fillText(tagline,1024,133);
    ctx.fillStyle="#effff6";
    ctx.shadowBlur=22;
    ctx.shadowColor="#4dd8ab80";
    ctx.font="700 116px sans-serif";
    ctx.fillText(title,1024,279,1840);
    texture.uScale=-1;
    texture.uOffset=1;
    texture.update();
    const mat=new StandardMaterial(title+" · backlit acrylic face",scene);
    mat.diffuseTexture=texture;
    mat.emissiveTexture=texture;
    mat.emissiveColor=new Color3(.90,.97,.94);
    mat.disableLighting=true;
    const plane=CreatePlane(title,{width:width-.036,height:height-.039},scene);
    plane.parent=root;
    plane.position.set(x,y,z-.044);
    plane.material=mat;
    plane.isPickable=false;
  }

  box("Raised lab plinth", warmStone,0,-1.11,0,24.18,2.15,16.03);
  box("Interior terrazzo", floor,0,-.007,0,21.98,.09,12.92);
  for (const x of [-1.58,1.58]) box("Brass circulation inlay",metal,x,.039,0,.023,.007,12.6);
  for (const x of [-10.98,10.98]) {
    box("Continuous sill",metal,x,.41,0,.25,.78,13.04);
    box("Window head",metal,x,3.67,0,.30,.12,13.07);
    for (let col=0;col<5;col++) {
      const z=-5.22+col*2.61;
      box("Side glazing",glass,x,2.22,z,.04,2.85,2.56);
      box("Side mullion",metal,x,1.94,z-1.305,.14,3.88,.14);
    }
  }
  for (const end of [-1,1]) {
    const z=end*6.50;
    box("Facade transom", metal,0,3.53,z,22,.24,.26);
    for (const side of [-1,1]) {
      box("Facade base",warmStone,side*6.38,.36,z,9.20,.70,.23);
      for (let span=0;span<3;span++) {
        const centre=side*(3.26+span*3.06);
        box("Facade light well",glass,centre,2.10,z,3.02,2.78,.046);
        box("Facade mullion",metal,side*(1.73+3.06*span),1.76,z,.16,3.54,.20);
      }
      box("Portal columns", deepTeal,side*1.76,1.76,z,.16,3.54,.38);
    }
  }

  function roofFold(name, mat, from, to, offset, thickness, width) {
    const length=Math.hypot(to[0]-from[0],to[1]-from[1]);
    const part=box(name,mat,0,(from[1]+to[1])/2+offset,(from[0]+to[0])/2,width,thickness,length+.025);
    part.rotation.x=-Math.atan2(to[1]-from[1],to[0]-from[0]);
  }
  const folds=[[-8.2,3.78],[-1.8,5.17],[2.15,4.92],[7.76,3.82]];
  for(let i=1;i<folds.length;i++) {
    roofFold("Folded metal roof",roofing,folds[i-1],folds[i],.145,.25,24.5);
    roofFold("Smoked oak soffit",timber,folds[i-1],folds[i],.011,.035,24.35);
  }
  // Triangulated clerestory is filled by a series of clear panels between the roof and transom.
  for(const x of [-10.98,10.98]) for(let i=0;i<12;i++){
    const z=-5.96+i*1.085;
    const end=folds.findIndex(([a])=>a>z);
    const [a,h]=folds[end-1], [b,j]=folds[end];
    const ceiling=h+(j-h)*(z-a)/(b-a)-.052;
    box("Clerestory",glass,x,(ceiling+3.73)/2,z,.044,ceiling-3.73,1.079);
  }
  for (const x of [-8,-3,3,8]) box("Recessed ceiling light",light,x,3.94,.31,.044,.025,6.3);
  sign("MATERIALS LAB", "FJÄLL GROUP",0,3.26,-6.75,6.15,.73);

  for (const [key,[x]] of Object.entries(specimenBays)) {
    const label=key==="ror"?"RoR ROOFING":"BEMMELS";
    box("Display table toe kick",darkness,x,.047,.65,5.40,.094,2.63);
    box("Display table cabinetry",deepTeal,x,.46,.65,5.28,.76,2.61);
    box("Exhibit worktop",warmStone,x,.863,.65,5.55,.095,2.80);
    box("Recessed worktop edge",metal,x,.852,.65,5.54,.019,2.802);
    for (const corner of [-1,1]) {
      box("Anodised bench frame",metal,x+corner*2.61,.466,-.667,.055,.73,.065);
    }
    box("Exhibit kick-light",light,x,.215,-.666,5,.021,.014);
    sign(label,key==="ror" ? "ROOF ASSEMBLY" : "BASALT COMPOSITE",x,.568,-.726,3.52,.55);
  }
  for (const x of [-5.3,5.3]) {
    box("Sample shelf cabinet",timber,x,.48,5.99,6.52,.94,.68);
    box("Sample shelf top",warmStone,x,.967,5.99,6.59,.055,.70);
    for (let i=0;i<6;i++) box("Material sample card",i%2 ? roofing : metal,x-1.68+i*.59,1.116,5.99,.43,.245,.177);
    sign(x<0 ? "ROOF BUILD-UPS" : "STRUCTURAL INTERFACES","PROJECT DESIGN",x,2.25,6.205,4.30,.75);
  }

  const glow = lowDetail ? null : new GlowLayer("Materials Lab LED glow",scene,{mainTextureRatio:.28,blurKernelSize:24});
  if (glow) glow.intensity=.47;
  for (const [mat, list] of byMaterial) {
    list.forEach(mesh=>mesh.computeWorldMatrix(true));
    const mesh=Mesh.MergeMeshes(list,true,true);
    mesh.name="Materials Lab / "+mat.name.split(" / ").at(-1);
    mesh.isPickable=false;
    mesh.receiveShadows=true;
    mesh.freezeWorldMatrix();
    if (mat===diffuser) glow?.addIncludedOnlyMesh(mesh);
    if (mat!==glass && mat!==light && mat!==diffuser) shadows?.addShadowCaster(mesh);
  }

  return buildMaterialExhibits(scene, root);
}

export function specPoint(product, offset) {
  return Vector3.FromArray(materialLab.origin.map((value,i)=>value + specimenBays[product][i] + offset[i]));
}
