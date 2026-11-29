import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import { CreateBox } from "@babylonjs/core/Meshes/Builders/boxBuilder.js";
import { CreateCylinder } from "@babylonjs/core/Meshes/Builders/cylinderBuilder.js";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder.js";
import { CreatePlane } from "@babylonjs/core/Meshes/Builders/planeBuilder.js";
import { PointLight } from "@babylonjs/core/Lights/pointLight.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { applyMaps, assetRoot, makePbr, setArchitecturalGlass } from "./render-materials.js";
import { campus, campusDecks } from "./campus-site.js";

export function buildCampus({ scene, shadows, lowDetail }) {
  const make = (name,tone,rough,metal) => makePbr(scene,"Campus / "+name,tone,rough,metal);
  const basalt=make("graphite extrusions",[.041,.053,.053],.34,.66);
  const stone=applyMaps(make("sand travertine",[.90,.83,.70],.82),"concrete",{maps:"dn",repeat:1.8,normal:.34});
  const plaster=make("warm acoustic plaster",[.82,.76,.65],.82);
  const teal=make("deep Fjäll teal",[.032,.194,.179],.53,.11);
  const fabric=make("ink wool upholstery",[.085,.213,.20],.87);
  const lightFabric=make("woven oatmeal",[.72,.62,.46],.95);
  const timber=applyMaps(make("walnut veneer",[.63,.44,.30],.59),"oak",{maps:"dn",normal:.27});
  const floor=applyMaps(make("SPC oak floor",[.81,.70,.57],.55),"oak",{maps:"dn",repeat:3.7,normal:.18});
  const terrace=applyMaps(make("large-format campus paver",[.72,.73,.66],.81),"concrete",{maps:"dn",repeat:4,normal:.24});
  const metal=make("brushed champagne metal",[.53,.44,.31],.39,.77);
  const glass=make("low-iron glass",[.68,.82,.84],.15);
  setArchitecturalGlass(glass,[.66,.81,.84],.18);
  const lamp=make("warm recessed lighting",[.91,.77,.52],.4);
  lamp.emissiveColor.set(1.05,.81,.50);
  const screens=make("display glass",[.034,.087,.085],.24,.22);
  screens.emissiveColor.set(.013,.066,.059);
  const leaves=make("interior planting",[.17,.32,.15],.81);
  const earth=make("planter soil",[.23,.17,.09],.97);
  let origin, chunks;

  function item(mesh, mat, x,y,z) {
    mesh.material=mat;
    mesh.position.set(origin[0]+x,origin[1]+y,origin[2]+z);
    mesh.isPickable=false;
    if (!chunks.has(mat)) chunks.set(mat,[]);
    chunks.get(mat).push(mesh);
    return mesh;
  }
  const box=(name,mat,x,y,z,w,h,d) =>
    item(CreateBox(name,{width:w,height:h,depth:d},scene),mat,x,y,z);
  const cyl=(name,mat,x,y,z,r,h,top=r)=>
    item(CreateCylinder(name,{diameterTop:2*top,diameterBottom:2*r,height:h,tessellation:36},scene),mat,x,y,z);
  const ball=(name,mat,x,y,z,w,h,d)=>{
    const sphere=item(CreateSphere(name,{diameter:1,segments:9},scene),mat,x,y,z);
    sphere.scaling.set(w,h,d);
  };
  const line=(name, mat,a,b,w,d)=>{
    const x=b[0]-a[0],z=b[1]-a[1];
    const part=box(name,mat,(a[0]+b[0])/2,a[2],(a[1]+b[1])/2,Math.hypot(x,z)+.008,w,d);
    part.rotation.y=-Math.atan2(z,x);
  };
  function ellipse(name, mat, x,y,z,rx,rz,w,d,start=0,end=Math.PI*2) {
    const segments=Math.ceil(68*(end-start)/(Math.PI*2));
    const at=t=>[x+rx*Math.cos(t),z+rz*Math.sin(t),y];
    for(let i=0;i<segments;i++)line(name,mat,at(start+(end-start)*i/segments),at(start+(end-start)*(i+1)/segments),w,d);
  }
  function ovalDisk(name,mat,x,y,z,rx,rz,h) {
    const mesh=cyl(name,mat,x,y,z,1,h);
    mesh.scaling.set(rx,1,rz);
  }
  function paint(name,texture,x,y,z,w,h,angle=0) {
    const mat=new StandardMaterial(name,scene);
    mat.diffuseTexture=texture;
    mat.emissiveColor.set(.94,.94,.94);
    mat.disableLighting=true;
    mat.useAlphaFromDiffuseTexture=true;
    mat.backFaceCulling=true;
    texture.hasAlpha=true;
    texture.uScale=-1;
    texture.uOffset=1;
    const plane=CreatePlane(name,{width:w,height:h},scene);
    plane.material=mat;
    plane.position.set(origin[0]+x,origin[1]+y,origin[2]+z);
    plane.rotation.y=Math.PI+angle;
    plane.isPickable=false;
  }
  function brand(name,file,x,y,z,w,h,angle=0) {
    paint(name,new Texture(assetRoot+file,scene),x,y,z,w,h,angle);
  }
  function title(name,x,y,z,w,h,colour="#d8eee8",angle=0) {
    const tex=new DynamicTexture(name+" sign",{width:896,height:128},scene,true);
    const ctx=tex.getContext();
    ctx.clearRect(0,0,896,128);
    ctx.font="650 66px Arial";
    ctx.textAlign="center";
    ctx.textBaseline="middle";
    ctx.fillStyle=colour;
    ctx.fillText(name,448,64,879);
    tex.update();
    paint(name,tex,x,y,z,w,h,angle);
  }
  function glazing(x,z,length,side=false) {
    const divisions=Math.ceil(length/1.61);
    const size=length/divisions;
    const piece=(name,mat,dx,y,w,h,d)=>side
      ? box(name,mat,x,y,z+dx,d,h,w) : box(name,mat,x+dx,y,z,w,h,d);
    for(let i=0;i<divisions;i++) {
      const offset=-length/2+(i+.5)*size;
      piece("Glazing pane",glass,offset,1.44,size-.053,2.56,.028);
      piece("Facade mullion",basalt,offset-size/2,1.49,.065,2.76,.102);
    }
    piece("Outer glazing jamb",basalt,length/2,1.49,.065,2.76,.102);
    for(const y of [.13,2.85])piece("Continuous glazing rail",basalt,0,y,length,.09,.105);
  }
  function plant(x,z,h=1.42) {
    cyl("Tapered ceramic planter",stone,x,.19,z,.17,.38,.23);
    cyl("Planter soil",earth,x,.369,z,.197,.015);
    for(let i=0;i<8;i++) {
      const a=i*2.39996;
      const radius=.13+(i%3)*.065;
      ball("Broadleaf foliage",leaves,x+Math.cos(a)*radius,.63+h*(.13+i*.075),z+Math.sin(a)*radius,.32,.43,.27);
    }
  }
  function chair(x,z,turn=0,cover=fabric) {
    box("Chair seat",cover,x,.475,z,.47,.15,.46);
    const back=box("Upholstered chair back",cover,x+Math.sin(turn)*.205,.72,z+Math.cos(turn)*.205,.48,.48,.09);
    back.rotation.y=turn;
    for (const dx of [-.171,.171])for(const dz of [-.17,.17]){
      cyl("Tapered chair leg",basalt,x+dx,.211,z+dz,.022,.422,.03);
    }
  }
  function table(x,z,w,d,desk=false) {
    box("Timber worktop",timber,x,.79,z,w,.08,d);
    for (const dx of [-.39,.39])for(const dz of [-.34,.34]){
      box("Desk steel frame",basalt,x+w*dx,.37,z+d*dz,.065,.74,.065);
    }
    if(desk)for(const dx of [-.32,0,.32]){
      box("Display stand",metal,x+w*dx,1.00,z-.12,.061,.39,.041);
      box("Digital workstation display",screens,x+w*dx,1.23,z-.14,.66,.39,.044);
      box("Workstation keyboard",basalt,x+w*dx,.844,z+.23,.30,.024,.12);
    }
  }
  function samples(x,z,length,side=false) {
    for(let i=0;i<8;i++){
      const offset=(i-3.5)*length/8;
      const tone=[stone,timber,plaster,teal,metal,fabric,terrace,basalt][i];
      if(side)box("Material sample",tone,x,1.26,z+offset,.095,.63,length/9);
      else box("Material sample",tone,x+offset,1.26,z,length/9,.63,.095);
    }
  }
  function lounge(x,z) {
    box("Curved bench timber base",timber,x,.235,z,3.9,.43,.98);
    for (let i=-2;i<=2;i++){
      const cx=x+i*.71, cz=z+Math.abs(i)*.076;
      box("Wool lounge seat cushion",fabric,cx,.46,cz,.72,.19,.86);
      const back=box("Wool lounge back cushion",fabric,cx,.75,cz-.37,.72,.52,.20);
      back.rotation.y=-i*.102;
    }
  }

  function shell(id) {
    const [w,d]=campus[id].size;
    box("Basalt rainscreen side",basalt,-w/2,.15,0,.16,.32,d);
    box("Basalt rainscreen side",basalt,w/2,.15,0,.16,.32,d);
    box("Rear wall plinth",stone,0,.15,-d/2,w,.30,.20);
    box("Architectural ceiling",plaster,0,3.18,0,w+.26,.19,d+.28);
    box("Shadow-gap roofline",basalt,0,3.39,0,w+.80,.24,d+.79);
    box("Stone roof fascia",stone,0,3.55,0,w+.97,.12,d+.98);
    box("Finished interior floor",floor,0,.017,0,w-.11,.035,d-.12);
    const gap=id==="office"?2.72:3.02;
    glazing(0,-d/2+.06,w-.12);
    for (const s of [-1,1]) {
      glazing(s*w/2,0,d-.12,true);
      glazing(s*(w+gap)/4,d/2,(w-gap)/2);
      box("Arrival portal side",basalt,s*(gap/2+.045),1.51,d/2,.132,3.01,.51);
    }
    box("Arrival portal lintel",basalt,0,3.02,d/2,gap+.21,.14,.53);
    box("Covered building entrance",basalt,0,2.99,d/2+1.10,gap+1.1,.133,2.28);
    box("Canopy lighting strip",lamp,0,2.902,d/2+1.68,gap+.57,.021,.032);
    for(const s of [-1,1])box("Ceiling perimeter cove",lamp,s*(w/2-.28),3.055,0,.042,.024,d-.62);
  }

  function office() {
    shell("office");
    box("Fjäll reception limestone feature wall",stone,0,1.61,-4.92,5.9,3.05,.18);
    box("Bronze reception wall reveal",metal,0,2.94,-4.805,5.4,.033,.03);
    brand("Fjäll Group reception logo","fjall-group-logo.webp",0,2.38,-4.81,3.06,.99);
    brand("Fjäll Group office entrance sign","fjall-group-logo.webp",0,3.42,7.08,2.84,.72);
    ovalDisk("Travertine oval reception plinth",stone,0,.08,.05,2.65,1.19,.16);
    ovalDisk("Dark teal oval reception",teal,0,.498,.05,2.52,1.09,.84);
    ellipse("Reception walnut fluting",timber,0,.53,.05,2.515,1.075,.76,.084,.08,Math.PI-.08);
    ovalDisk("Honed travertine desk top",stone,0,.956,.05,2.66,1.17,.106);
    ovalDisk("Central office planting plinth",stone,0,1.02,.0,.63,.48,.083);
    for (let i=0;i<12;i++) {
      const a=i*2.39996;
      ball("Reception planting",leaves,Math.cos(a)*.36,1.14+(i%3)*.12,Math.sin(a)*.25,.25,.30,.25);
    }
    ellipse("Reception low-level lighting",lamp,0,.159,.05,2.619,1.158,.017,.029);
    ellipse("Oval teal ceiling trim",teal,0,3.044,.04,3.42,1.73,.08,.30);
    ellipse("Oval warm LED cove",lamp,0,2.992,.04,3.40,1.71,.024,.033);
    ellipse("Outer oval LED cove",lamp,0,3.052,.04,4.12,2.03,.018,.025);
    for(const x of [-4.15,5.86]){
      lounge(x,3.06);
      cyl("Travertine lounge table",stone,x,.282,4.02,.43,.56);
    }
    box("Frame for the Jakarta skyline artwork",basalt,8.602,1.86,3.09,.080,1.75,3.1);
    box("Warm picture light",lamp,8.544,2.751,3.09,.038,.024,2.98);
    brand("Jakarta skyline artwork","jakarta-lobby-art.webp",8.556,1.87,3.09,2.96,1.61,-Math.PI/2);
    for (const [x,l] of [[-7.3,2.53],[-3.63,1.58],[3.40,.80],[7.4,2.34]])glazing(x,-2.61,l);
    for (const x of [-2.92,2.97])glazing(x,-4.15,2.98,true);
    for (const x of [-7.8,7.81]) {
      const s=Math.sign(x);
      box("Experience wall plinth",stone,x,.48,-.18,.99,.96,3.98);
      for(let i=-7;i<=7;i++)box("Walnut display backing slat",timber,x+s*.40,1.57,-.18+i*.254,.095,2.7,.095);
      samples(x-s*.48,-.18,3.65,true);
      title(s<0?"EPS EXPERIENCE HALL":"MATERIAL STUDIO",x-s*.54,2.48,-.18,3.09,.47,s<0?Math.PI/2:-Math.PI/2);
      plant(x-s*.13,4.47,1.39);
    }
    table(-6.38,-4.73,2.72,.91,true);
    table(0,-4.65,3.71,.69);
    chair(.26,-5.27,0,fabric);
    box("Director’s desk display", screens,.26,1.034,-4.80,.53,.34,.039);
    box("Director’s desk display base", metal,.26,.853,-4.79,.21,.045,.14);
    for(let i=0;i<5;i++)box("Material books", [teal,stone,basalt,plaster,lightFabric][i],-1.02+i*.081,.936,-4.77,.061,.214,.19);
    box("Director’s room task lighting",lamp,0,2.91,-4.49,2.37,.037,.043);
    table(6.13,-4.40,2.85,1.10);
    for(const x of [-7.28,-6.37,-5.5,5.22,6.13,7.06])chair(x,-3.42,Math.PI);
    for(const x of [5.37,6.13,6.94])chair(x,-5.36,0,lightFabric);
    for (const [x,z] of [[-2.1,-3.41],[2.29,-3.39],[-7.77,4.58],[7.76,4.52]])plant(x,z,1.1);
  }

  function studio() {
    shell("studio");
    box("White GreenShift sign plate",plaster,0,3.43,6.25,5.32,.91,.14);
    brand("GreenShift Studio entrance logo","greenshift-logo.webp",0,3.44,6.33,4.73,.87);
    box("White studio brand wall",plaster,-4.2,2.08,-4.78,5.45,1.19,.12);
    brand("GreenShift Studio brand wall logo","greenshift-logo.webp",-4.2,2.16,-4.71,4.68,.86);
    title("DIGITAL & DESIGN STUDIO",-4.2,1.63,-4.70,3.53,.45,"#22453d");
    for(const z of [-2.97,-.45]){
      table(-4.63,z,4.2,.81,true);
      for(const dx of [-1.4,0,1.4])chair(-4.63+dx,z+.76,Math.PI);
      box("Studio track light",lamp,-4.64,2.91,z,4.1,.032,.036);
    }
    box("Physical sample screen",teal,.04,1.51,-3.49,.18,3.02,2.82);
    box("Materials library storage",timber,7.29,.76,-3.59,.80,1.52,2.46);
    samples(6.86,-3.59,2.3,true);
    box("Prototype island",stone,4.64,.53,-.84,3.76,1.06,1.77);
    box("Scaled model plinth",teal,4.55,1.11,-.83,2.48,.11,1.19);
    for(const [x,z,w,h,d] of [[3.82,-.82,.78,.39,.69],[4.71,-.87,.88,.56,.66],[5.37,-.56,.40,.33,.41]]) {
      box("Panelised villa model",stone,x,1.16+h/2,z,w,h,d);
      box("Model roof",basalt,x,1.18+h,z,w+.07,.039,d+.06);
      box("Model glazing",screens,x,1.16+h*.45,z+d/2+.003,w*.71,h*.50,.016);
    }
    box("Model gallery pendant",lamp,4.64,2.82,-.84,2.46,.05,.06);
    box("Collaborative pinboard",teal,4.66,1.91,-4.81,5.36,1.63,.15);
    title("DESIGN DEVELOPMENT",4.66,2.54,-4.724,4,.55);
    for(let i=0;i<4;i++) {
      box("Pinned working drawing",plaster,3.11+i*1.01,1.83,-4.716,.73,.67,.026);
      for(let j=0;j<4;j++)box("Drawing graphite line",basalt,3.09+i*1.01,1.65+j*.092,-4.695,.47,.008,.006);
    }
    box("Sample seating bench",timber,6.62,.45,2.49,1.75,.17,.8);
    plant(6.77,3.87,1.4);
    plant(-7.13,3.56,.99);
  }

  function workers() {
    const [w,d]=campus.workers.size;
    box("Vented shelter roof",basalt,0,2.97,0,w+.95,.16,d+1.11);
    box("Continuous warm timber soffit",timber,0,2.854,0,w+.64,.08,d+.78);
    box("Air-gap roof cap",teal,0,3.12,-.27,w+.47,.11,d+.67);
    box("Back wall plinth",stone,0,.72,-3.42,w,.70,.24);
    for(const x of [-6.50,-2.15,2.15,6.50]){
      box("Breezeway post",basalt,x,1.43,-3.32,.22,2.86,.22);
      if(Math.abs(x)>6)box("Breezeway post",basalt,x,1.43,2.59,.22,2.86,.22);
    }
    for(let x=-7.06;x<7.11;x+=.23)box("Rear ventilation louvre",timber,x,1.67,-3.40,.107,2.26,.16);
    for(let z=-3.18;z<.74;z+=.223)box("Breezeway privacy louvre",timber,-6.66,1.56,z,.145,2.51,.11);
    for(const x of [-4.42,-.74]) {
      table(x,-.88,2.34,.74);
      for(const z of [-1.64,-.13]) {
        box("Break area bench",timber,x,.451,z,2.32,.14,.34);
        for(const dx of [-.89,.89])box("Bench frame",basalt,x+dx,.199,z,.081,.40,.27);
      }
    }
    for(let i=0;i<6;i++){
      const x=3.14+i*.409;
      box("Crew locker",teal,x,1.03,-2.90,.39,1.92,.59);
      box("Locker handle",metal,x+.097,1.04,-2.578,.025,.17,.026);
      for(let row=0;row<3;row++)box("Locker air slot",basalt,x,1.65+row*.044,-2.60,.13,.012,.012);
    }
    box("Water point cabinet",metal,6.38,.74,-2.53,1.03,1.37,.82);
    box("Water point stainless basin",basalt,6.37,1.465,-2.51,.66,.085,.48);
    cyl("Water dispenser tap",metal,6.36,1.66,-2.78,.027,.28);
    box("Water dispenser spout",metal,6.36,1.79,-2.69,.051,.053,.19);
    box("Crew rest area canopy sign backing",teal,0,2.83,3.89,4.39,.54,.11);
    title("WORKERS’ SHELTER",0,2.83,3.951,4.08,.51);
    for(const x of [-4.02,3.9])box("Shelter linear luminaire",lamp,x,2.796,0,3.47,.028,.06);
    plant(-5.66,1.87,1.03);
  }

  for (const [i,quad] of campusDecks.entries()) {
    const slab=new Mesh("Campus stone walkway "+i,scene);
    const positions = quad.flatMap(([x,y,z])=>[x,y+.005,z]);
    const data=new VertexData();
    data.positions=positions;
    data.indices=[0,2,1,0,3,2];
    data.normals=[0,1,0,0,1,0,0,1,0,0,1,0];
    data.uvs=quad.flatMap(([x,,z])=>[x*.29,z*.29]);
    data.applyToMesh(slab);
    slab.material=terrace;
    slab.isPickable=false;
    slab.receiveShadows=Boolean(shadows);
  }
  for(const [id, furnish] of [["office", office],["studio",studio],["workers",workers]]) {
    origin=campus[id].origin;
    chunks=new Map();
    const [w,d]=campus[id].size;
    box("Raised campus foundation",stone,0,-1.04,0,w+2.29,2.07,d+3.14);
    furnish();
    const interior=[];
    for(const [mat,meshes] of chunks){
      for(const mesh of meshes)mesh.computeWorldMatrix(true);
      const merged=Mesh.MergeMeshes(meshes,true,true);
      merged.name=id+" / "+mat.name;
      merged.isPickable=false;
      merged.receiveShadows=Boolean(shadows);
      merged.freezeWorldMatrix();
      interior.push(merged);
      if(![glass,lamp].includes(mat))shadows?.addShadowCaster(merged);
    }
    const light=new PointLight(id+" showroom fill",new Vector3(origin[0],origin[1]+2.76,origin[2]),scene);
    light.intensity=lowDetail?4.0:5.5;
    light.range=14;
    light.diffuse.set(1,.89,.71);
    light.specular.set(.20,.17,.13);
    light.includedOnlyMeshes=interior;
  }
}
