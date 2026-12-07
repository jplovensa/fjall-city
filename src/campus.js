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
import { architecturalModel } from "./architecture-kit.js";
import { campus, campusDecks } from "./campus-site.js";

export function buildCampus({ scene, shadows, lowDetail }, furnishings) {
  const make = (name,tone,rough,metal) => makePbr(scene,"Campus / "+name,tone,rough,metal);
  const basalt=make("graphite extrusions",[.041,.053,.053],.34,.66);
  const stone=applyMaps(make("honed warm mineral stone",[.90,.84,.74],.73),"campus-mineral",{maps:"dn",repeat:1.75,normal:.36});
  const plaster=applyMaps(make("warm acoustic plaster",[.84,.80,.72],.86),"campus-mineral",{maps:"n",repeat:2.6,normal:.29});
  const teal=make("deep Fjäll teal",[.032,.194,.179],.53,.11);
  const acoustic = applyMaps(make("textured charcoal cork",[.25,.31,.27],.94),"campus-mineral",{maps:"n",repeat:4,normal:.23});  const timber=applyMaps(make("walnut veneer",[.63,.44,.30],.59),"oak",{maps:"dn",normal:.27});
  const floor=applyMaps(make("SPC oak floor",[.81,.70,.57],.55),"oak",{maps:"dn",repeat:3.7,normal:.18});
  const terrace=applyMaps(make("large-format campus paver",[.72,.73,.66],.81),"concrete",{maps:"dn",repeat:4,normal:.24});
  const metal=make("brushed champagne metal",[.53,.44,.31],.39,.77);
  const glass=make("low-iron glass",[.68,.82,.84],.15);
  setArchitecturalGlass(glass,[.66,.81,.84],.18);
  const lamp=make("warm recessed lighting",[.91,.77,.52],.4);
  lamp.emissiveColor.set(1.05,.81,.50);
  const inlay=applyMaps(make("gallery terrazzo floor",[.78,.75,.69],.75),"campus-terrazzo",{maps:"dn",repeat:2.62,normal:.24});
  const graphite=applyMaps(make("fine charcoal cladding",[.21,.26,.24],.86),"campus-mineral",{maps:"n",repeat:2,normal:.32});
  const mint=make("GreenShift edge-light diffuser",[.27,.85,.63],.38);
  mint.emissiveColor.set(.12,.76,.42);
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
    const height=128, width=Math.round(height*w/h);
    const tex=new DynamicTexture(name+" sign",{width,height},scene,true);
    const ctx=tex.getContext();
    ctx.clearRect(0,0,width,height);
    ctx.font="650 70px Arial";
    const fit=Math.min(1,width*.91/ctx.measureText(name).width);
    ctx.font=`650 ${70*fit}px Arial`;
    ctx.textAlign="center";
    ctx.textBaseline="middle";
    ctx.fillStyle=colour;
    ctx.fillText(name,width/2,height/2);
    tex.update();
    paint(name,tex,x,y,z,w,h,angle);
  }
  function signCassette(name,file,x,y,z,w,h,lit) {
    const finish=lit ? graphite : basalt;
    box(name+" recessed housing",finish,x,y,z,w,h,.19);
    box(name+" inset face",finish,x,y,z+.102,w-.11,h-.10,.027);
    const edge=lit ? mint : metal;
    for(const v of [-1,1]) {
      box(name+" horizontal trim",edge,x,y+v*(h/2-.026),z+.126,w-.052,.021,.039);
      box(name+" vertical trim",edge,x+v*(w/2-.026),y,z+.126,.022,h-.057,.039);
    }
    brand(name,file,x,y,z+.151,w*.82,w*.82/5.37);
  }
  function nameRail(name,x,y,z,w,angle=0) {
    const rail=box(name+" door transom",basalt,x,y,z,w,.23,.057);
    rail.rotation.y=angle;
    title(name,x+Math.sin(angle)*.037,y,z+Math.cos(angle)*.037,w-.11,.21,"#dce9e2",angle);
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
  function table(x,z,w,d) {
    box("Timber worktop",timber,x,.79,z,w,.08,d);
    for (const dx of [-.39,.39])for(const dz of [-.34,.34]){
      box("Desk steel frame",basalt,x+w*dx,.37,z+d*dz,.065,.74,.065);
    }
  }
  function samples(x,z,length,side=false) {
    for(let i=0;i<8;i++){
      const offset=(i-3.5)*length/8;
      const tone=[stone,timber,plaster,teal,metal,acoustic,terrace,basalt][i];
      if(side)box("Material sample",tone,x,1.26,z+offset,.095,.63,length/9);
      else box("Material sample",tone,x+offset,1.26,z,length/9,.63,.095);
    }
  }
  function shell(id) {
    const [w,d]=campus[id].size;
    box("Basalt rainscreen side",basalt,-w/2,.15,0,.16,.32,d);
    box("Basalt rainscreen side",basalt,w/2,.15,0,.16,.32,d);
    box("Rear wall plinth",stone,0,.15,-d/2,w,.30,.20);
    if(id==="office") {
      // Leave a real opening through all three roof layers above the reception.
      for(const [m,y,h,w2,d2] of [[plaster,3.18,.19,w+.26,d+.28],
        [basalt,3.39,.24,w+.80,d+.79],[stone,3.55,.12,w+.97,d+.98]]) {
        for(const side of [-1,1]) {
          box("Roof wing",m,side*(w2+6.1)/4,y,0,(w2-6.1)/2,h,d2);
          box("Roof end",m,0,y,side*(d2+2.55)/4,6.1,h,(d2-2.55)/2);
        }
      }
    } else {
      box("Architectural ceiling",plaster,0,3.18,0,w+.26,.19,d+.28);
      box("Shadow-gap roofline",basalt,0,3.39,0,w+.80,.24,d+.79);
      box("Stone roof fascia",stone,0,3.55,0,w+.97,.12,d+.98);
    }
    box("Finished interior floor",id==="studio" ? inlay : floor,0,.017,0,w-.11,.035,d-.12);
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
    const facade=architecturalModel(scene,shadows,"Office curved bronze pavilion");
    const at=(x,y,z)=>[origin[0]+x,origin[1]+y,origin[2]+z];
    const profile=x=>[4.78-.0115*x*x+.18*Math.sin(x*.24),6.40+.78*Math.cos(x*Math.PI/19)];
    const crest=[],back=[];
    for(let i=0;i<=48;i++){
      const x=-9.3+i*18.6/48,[y,z]=profile(x);
      crest.push(at(x,y,z));
      back.push(at(x,3.58+.13*Math.cos(x*Math.PI/19),4.01));
      if(i%2===0) facade.beam(metal,at(x,3.65,z-.15),at(x,y,z),.112,.26);
    }
    facade.tube(metal,crest,.10);
    facade.tube(stone,crest.map(([x,y,z])=>[x,y-.15,z-.034]),.105);
    facade.tube(lamp,crest.map(([x,y,z])=>[x,y-.17,z-.13]),.017);
    facade.tube(basalt,crest.map(([x,,z])=>[x,origin[1]+3.67,z-.16]),.072);
    for(let i=0;i<crest.length-1;i++){
      const a=crest[i],b=crest[i+1],c=back[i+1],d=back[i];
      facade.face(stone,[a,b,c,d],[0,2,1,0,3,2]);
      const underside=[a,b,c,d].map(([x,y,z])=>[x,y-.125,z]);
      facade.face(timber,underside,[0,1,2,0,2,3]);
      if(i%3===0) facade.beam(metal,underside[0],underside[3],.06,.085);
    }
    for(const side of [-1,1])for(let i=0;i<6;i++) {
      const x=side*(3.19+i*.92);
      facade.beam(metal,at(x+.18*side,.20,5.99),at(x,3.60,6.03),.064,.21);
    }
    facade.finish();
    box("Low-iron reception skylight",glass,0,3.77,0,6.40,.067,2.84);
    for(const x of [-3.12,-1.56,0,1.56,3.12]) box("Skylight bronze bridge",metal,x,3.69,0,.073,.16,2.97);
    for(const z of [-1.40,1.40]) box("Skylight bronze kerb",metal,0,3.69,z,6.45,.16,.092);
    box("Fjäll reception limestone feature wall",stone,0,1.61,-4.92,5.9,3.05,.18);
    box("Bronze reception wall reveal",metal,0,2.94,-4.805,5.4,.033,.03);
    box("Floating walnut logo wall",timber,0,1.91,-4.789,4.90,2.13,.066);
    for(let i=-15;i<=15;i++) box("Routed walnut fluting",timber,i*.155,1.91,-4.748,.082,2.13,.036);
    box("Reception brass reveal",metal,0,2.25,-4.738,3.33,.83,.035);
    box("Reception carved stone logo plaque",basalt,0,2.25,-4.713,3.25,.76,.031);
    brand("Fjäll Group reception logo","fjall-group-logo.webp",0,2.25,-4.694,2.43,.618);
    box("Brand wall concealed wash",lamp,0,3.00,-4.72,5.06,.026,.025);
    box("Office entrance sign casing",basalt,0,3.35,6.34,3.22,.53,.145);
    brand("Fjäll Group office entrance sign","fjall-group-logo.webp",0,3.35,6.42,1.82,.462);
    nameRail("DIRECTOR’S ROOM",-5.15,2.61,-2.56,1.41);
    nameRail("MEETING ROOM",5.11,2.61,-2.56,1.55);
    ovalDisk("Travertine oval reception plinth",stone,0,.08,.05,2.65,1.19,.16);
    ovalDisk("Dark teal oval reception",teal,0,.498,.05,2.52,1.09,.84);
    ellipse("Reception walnut fluting",timber,0,.53,.05,2.515,1.075,.76,.084,.08,Math.PI-.08);
    ovalDisk("Honed travertine desk top",stone,0,.956,.05,2.66,1.17,.106);
    ovalDisk("Central office planting plinth",stone,0,1.02,.0,.63,.48,.083);
    ellipse("Reception low-level lighting",lamp,0,.159,.05,2.619,1.158,.017,.029);
    ellipse("Oval teal ceiling trim",teal,0,3.044,.04,3.42,1.73,.08,.30);
    ellipse("Oval warm LED cove",lamp,0,2.992,.04,3.40,1.71,.024,.033);
    ellipse("Outer oval LED cove",lamp,0,3.052,.04,4.12,2.03,.018,.025);
    box("Frame for the Jakarta skyline artwork",basalt,8.602,1.86,3.09,.080,1.75,3.1);
    box("Warm picture light",lamp,8.544,2.751,3.09,.038,.024,2.98);
    brand("Jakarta skyline artwork","jakarta-lobby-art.webp",8.556,1.87,3.09,2.96,1.61,-Math.PI/2);
    for (const [x,l] of [[-7.3,2.53],[-3.63,1.58],[3.40,.80],[7.4,2.34]])glazing(x,-2.61,l);
    for (const x of [-2.92,2.97])glazing(x,-4.15,2.98,true);
    for (const x of [-7.8,7.81]) {
      const s=Math.sign(x);
      box("Experience wall plinth",stone,x,.48,-.18,.99,.96,3.98);
      for(let i=-7;i<=7;i++)box("Walnut display backing slat",timber,x+s*.40,1.57,-.18+i*.254,.095,2.7,.095);
      if(s<0) {
        for(const [z,height] of [[-1.45,.30],[-.24,.22],[.97,.36]]) {
          box("Bespoke concept model base",basalt,x,1.00,z,.68,.075,.82);
          box("Bespoke model glazing",screens,x,1.04+height/2,z,.42,height,.50);
          box("Bespoke model roof",stone,x,1.045+height,z,.62,.058,.65);
          for(let k=0;k<5;k++)box("Bespoke model screen",timber,x+.23,1.047+height/2,z-.21+k*.10,.026,height,.026);
        }
      } else samples(x-s*.43,-.18,3.50,true);
      nameRail(s<0?"BESPOKE PROJECT GALLERY":"MATERIAL STUDIO",x-s*.54,2.48,-.18,3.09,s<0?Math.PI/2:-Math.PI/2);
    }
    box("Director’s walnut wall panel",timber,-6.41,1.45,-5.66,3.65,2.83,.11);
    box("Meeting acoustic wall",acoustic,6.17,1.42,-5.69,3.7,2.73,.13);
    for(let i=0;i<8;i++) box("Walnut acoustic division",timber,4.46+i*.465,1.44,-5.60,.030,2.63,.045);
    ellipse("Conference ring light",lamp,5.96,2.86,-4.22,1.43,.49,.021,.047);
    box("Director’s room task lighting",lamp,-6.38,2.91,-4.34,2.37,.037,.043);
    box("Open office acoustic canopy",acoustic,5.54,2.98,2.73,4.52,.117,1.58);
    for(const z of [2.20,3.25]){
      box("Open office brass task rail",metal,5.54,2.827,z,4.41,.062,.079);
      box("Recessed desk luminaire",lamp,5.54,2.791,z,4.21,.016,.046);
    }
    box("Executive meeting display niche",basalt,6.07,1.82,-5.575,2.19,1.28,.114);
    brand("Meeting room presentation display","greenshift-coordination.webp",6.07,1.87,-5.510,2.04,.95);
    box("Meeting room credenza",timber,6.07,.43,-5.49,2.90,.60,.33);
    box("Meeting credenza stone top",stone,6.07,.749,-5.49,2.96,.048,.35);
    for(const x of [5.12,6.07,7.02]) box("Shadow-line finger pull",basalt,x,.686,-5.318,.88,.019,.021);
    box("Reception work surface monitor foot",metal,.90,1.023,-.35,.38,.027,.275);
    box("Reception monitor riser",metal,.90,1.132,-.41,.057,.25,.039);
    box("Reception screen housing",basalt,.90,1.277,-.42,.545,.31,.061);
    box("Reception rear screen inset",screens,.90,1.277,-.453,.513,.274,.006);

  }

  function studio() {
    shell("studio");
    signCassette("GreenShift entrance lightbox","greenshift-lit-mark.webp",0,3.39,5.50,4.43,.82,true);
    box("Backlit digital studio feature wall",graphite,-4.19,1.48,-4.78,7.38,2.83,.21);
    signCassette("GreenShift interior lightbox","greenshift-lit-mark.webp",-4.17,2.48,-4.63,3.98,.68,true);
    nameRail("DIGITAL DESIGN LAB",-4.17,1.959,-4.48,2.57);
    for(const z of [-3.64,-.70]) {
      box("Recessed studio linear task light",lamp,-4.65,2.735,z,4.17,.024,.044);
    }
    box("Charcoal acoustic ceiling raft",graphite,-4.42,2.99,-1.88,5.58,.083,5.78);
    for(let i=0;i<8;i++) {
      const x=-6.86+i*.69;
      box("Soft black ceiling baffle",acoustic,x,2.876,-1.88,.083,.227,5.75);
    }
    for(const x of [-7.16,-1.86]) {
      box("GreenShift ceiling knife-edge light",mint,x,2.877,-1.88,.035,.027,5.69);
    }
    box("Physical sample screen",teal,.04,1.51,-3.49,.18,3.02,2.82);
    box("Materials library storage",timber,7.29,.76,-3.59,.80,1.52,2.46);
    samples(6.86,-3.59,2.3,true);
    box("Scaled model plinth",teal,4.16,1.036,-.83,2.43,.033,1.16);
    for(const [x,z,w,h,d] of [[3.42,-.82,.78,.39,.69],[4.35,-.87,.88,.56,.66],[5.0,-.56,.40,.33,.41]]) {
      box("Panelised villa model",stone,x,1.054+h/2,z,w,h,d);
      box("Model roof",basalt,x,1.07+h,z,w+.07,.039,d+.06);
      box("Model glazing",screens,x,1.054+h*.45,z+d/2+.003,w*.71,h*.50,.016);
    }
    box("Model gallery pendant",lamp,4.64,2.82,-.84,2.46,.05,.06);
    box("Flush AV and coordination wall",graphite,4.60,1.62,-4.76,5.91,2.81,.22);
    box("Recessed coordination display housing",basalt,4.58,1.73,-4.626,4.78,1.73,.082);
    brand("GreenShift coordination display","greenshift-coordination.webp",4.58,1.73,-4.577,4.64,1.58);
    nameRail("PROTOTYPE GALLERY",4.58,2.81,-4.56,2.08);
    box("AV console floating shelf",timber,4.59,.73,-4.42,4.18,.10,.52);
    box("AV wall kick light",mint,4.59,.16,-4.61,4.67,.024,.032);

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
    for(const mesh of furnishings) {
      for(let node=mesh.parent;node;node=node.parent) {
        if(node.name===id+" furnished interior") {
          interior.push(mesh);
          break;
        }
      }
    }
    const light=new PointLight(id+" showroom fill",new Vector3(origin[0],origin[1]+2.76,origin[2]),scene);
    light.intensity=lowDetail?4.0:5.5;
    light.range=14;
    light.diffuse.set(1,.89,.71);
    light.specular.set(.20,.17,.13);
    light.includedOnlyMeshes=interior;
  }
}
