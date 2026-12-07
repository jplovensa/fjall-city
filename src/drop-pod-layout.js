const quarter = Math.PI / 2;
export const loftLevel = 2.72;

// Dimensions of the source geometry, measured before applying each placement's scale.
const dimensions = {
  "living-sofa":[1.500,.828,2.794], "living-table":[1.418,.655,1.418],
  "living-chair-a":[.851,.955,.834], "living-chair-b":[.851,.955,.834],
  "living-plant":[.803,1.837,.874], "living-olive":[.803,1.639,.874],
  "entry-plant":[.803,1.276,.874], "terrace-table":[.559,.633,.559],
  "terrace-chair-0":[.851,.955,.834], "dining-chair-0":[.573,.822,.573],
  "guest-bed":[2.334,.880,2.021], "guest-side-a":[.479,.980,.479],
};
const prop = (id,x,z,angle,scale,y=0) => ({id,x,y,z,angle,scale});
const lounges = {
  m: [
    prop("living-sofa",-1.91,1.26,Math.PI,[.62,.84,.66]),
    prop("living-table",-.96,1.02,0,.34),
    prop("entry-rug",-1.54,1.00,quarter,1.10),
    prop("entry-plant",1.99,1.98,0,.48),
  ],
  p: [
    prop("living-chair-a",-1.95,1.44,-.85,.78),
    prop("living-chair-b",1.27,1.38,2.35,.72),
    prop("terrace-table",-1.21,.64,0,.69),
    prop("living-rug",.00,1.36,0,.53),
    prop("entry-plant",1.94,2.16,.7,.46),
  ],
  s: [
    prop("living-sofa",-2.44,1.14,Math.PI,[.69,.90,.75]),
    prop("living-table",-1.36,1.25,0,.44),
    prop("living-chair-a",2.07,1.39,2.17,.87),
    prop("living-rug",-.99,1.30,0,.74),
    prop("living-plant",2.60,2.50,.74,.52),
  ],
  studio: [
    prop("dining-chair-0",-2.78,1.72,quarter,.91),
    prop("dining-chair-0",-1.49,1.73,-quarter,.91),
    prop("living-chair-b",2.03,1.19,1.92,.86),
    prop("terrace-table",2.48,1.92,.18,.73),
    prop("entry-rug",-.10,2.23,0,1.17),
    prop("living-olive",2.58,2.66,1,.50),
  ],
  v: [
    prop("living-sofa",-2.48,1.06,Math.PI,[.66,.92,.73]),
    prop("living-table",-2.50,2.73,0,.51),
    prop("living-chair-a",2.08,1.77,2.13,.87),
    prop("living-chair-b",1.98,.12,1.13,.82),
    prop("terrace-table",2.45,.89,.20,.70),
    prop("living-rug",-1.50,1.62,0,.74),
    prop("living-plant",2.48,2.83,.3,.54),
  ],
};

export function podBathroom(pod) {
  const compact=pod.id==="m" || pod.id==="p", loft=pod.id==="v";
  const back=-pod.depth/2+.49;
  const front=back+(loft?2.42:compact?2.28:2.35);
  const left=loft?-2.74:compact?-2.15:-2.60;
  const right=loft?-.76:compact?-.54:-.62;
  const opening=[back+(loft?1.08:1.00),back+(loft?2.08:1.96)];
  const double=pod.id==="m";
  const vanity={x:left+(double?.70:.61),y:.17,z:front-.265,width:double?1.22:.91,
    depth:.41,height:.70,front:-1};
  const shower={x:left+(compact?.465:.495),z:back+.56,width:compact?.87:.93,depth:1.01,height:2.04};
  const toilet={x:left+.337,y:.20,z:front-.86,width:.612,depth:.39,height:.29};
  return {left,right,back,front,opening,vanity,shower,toilet,double};
}

function bathWalls({left,right,back,front,opening,shower}) {
  const [start,end]=opening, high=2.18, t=.055;
  return [
    [left-t,0,back-t,left+t,high,front+t],
    [left,0,back-t,right,high,back+t],
    [left,0,front-t,right,high,front+t],
    [right-t,0,back,right+t,high,start],
    [right-t,0,end,right+t,high,front],
    [shower.x-shower.width/2,0,shower.z+shower.depth/2-.008,
      shower.x+shower.width/2,shower.height,shower.z+shower.depth/2+.008],
  ];
}

export function podFitout(pod) {
  const w=pod.width/2,d=pod.depth/2;
  const compact=pod.id==="m" || pod.id==="p";
  const loft=pod.id==="v";
  const studio=pod.id==="studio";
  const bathroom=podBathroom(pod);
  const counter=loft ? {x:1.24,z:-d+1.00,width:2.13,depth:.62,height:.94,kitchen:true}
    : studio ? {x:-2.07,z:-.32,width:1.94,depth:.64,height:.94,kitchen:true}
    : {x:compact?-1.62:-2.09,z:bathroom.front+.207,width:compact?1.12:1.34,depth:.29,height:.94};
  // The eaves are lowest beside the bed. Place low storage forward of it in single-level pods.
  const storage=loft ? {x:1.07,y:loftLevel,z:-3.48,width:.60,depth:.58,height:1.04}
    : {x:compact?1.99:2.56,y:0,z:compact?.22:-.17,width:.49,depth:1.15,height:compact?.91:1.15};
  const bed=loft ? prop("guest-bed",-.59,-2.93,-quarter,.87,loftLevel)
    : prop("guest-bed",compact?1.08:1.40,-d+1.49,-quarter,compact?.82:.90);
  const lamp=loft ? prop("guest-side-a",.51,-2.16,0,.60,loftLevel)
    : prop("guest-side-a",compact?2.14:2.60,-d+.91,0,.62);
  const veranda=pod.balcony ? [
    prop("terrace-chair-0",w-1.12,d+1.00,1.13,.75),
    prop("terrace-table",w-1.91,d+1.02,0,.75),
  ] : [];
  return {bathroom,counter,storage,bed,veranda,furniture:[bed,lamp,...lounges[pod.id]]};
}

function propBox(item) {
  if (!dimensions[item.id]) return null; // Rugs don’t interrupt foot travel.
  const [w,h,d]=dimensions[item.id];
  const [sx,sy,sz]=Array.isArray(item.scale)?item.scale:[item.scale,item.scale,item.scale];
  const c=Math.abs(Math.cos(item.angle)), s=Math.abs(Math.sin(item.angle));
  return cabinetBox({x:item.x,y:item.y,z:item.z,width:w*sx*c+d*sz*s,depth:w*sx*s+d*sz*c,height:h*sy});
}

function cabinetBox({x,y=0,z,width,depth,height}) {
  return [x-width/2,y,z-depth/2,x+width/2,y+height,z+depth/2];
}

export const studioTable = { x:-2.14,z:1.72,width:.66,depth:.67,height:.74 };

export function podFurnitureWalls(pod) {
  const {bathroom,counter,storage,veranda,furniture}=podFitout(pod);
  return [...furniture,...veranda].map(propBox).filter(Boolean)
    .concat([bathroom.vanity,bathroom.toilet,counter,storage].map(cabinetBox))
    .concat(pod.id==="studio"?[cabinetBox(studioTable)]:[])
    .concat(bathWalls(bathroom));
}
