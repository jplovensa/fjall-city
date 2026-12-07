const quarter = Math.PI / 2;
export const loftLevel = 2.72;

// Dimensions of the source geometry, measured before applying each placement's scale.
const dimensions = {
  "living-chair-a":[.851,.955,.834], "living-chair-b":[.851,.955,.834],
  "living-plant":[.803,1.837,.874], "living-olive":[.803,1.639,.874],
  "entry-plant":[.803,1.276,.874], "terrace-table":[.559,.633,.559],
  "terrace-chair-0":[.851,.955,.834], "dining-chair-0":[.573,.822,.573],
  "guest-bed":[2.334,.880,2.021], "guest-side-a":[.479,.980,.479],
};
const prop = (id,x,z,angle,scale,y=0) => ({id,x,y,z,angle,scale});
// The upholstered models face along +X in the source, while the dining chair faces +Z.
function chairTowards(id,x,z,lookX,lookZ,scale) {
  const sourceHeading=id==="dining-chair-0"?.144:1.766;
  return prop(id,x,z,Math.atan2(lookX-x,lookZ-z)-sourceHeading,scale);
}

const loungeProps = {
  m: [
    prop("entry-plant",1.93,1.91,0,.48),
  ],
  p: [
    chairTowards("living-chair-a",-1.86,.83,-.99,1.35,.74),
    chairTowards("living-chair-a",-1.81,1.94,-.99,1.35,.75),
    prop("entry-plant",1.82,2.10,.45,.47),
  ],
  s: [
    chairTowards("living-chair-a",-1.04,2.67,-1.37,1.31,.80),
    prop("living-plant",2.50,2.43,.74,.53),
  ],
  studio: [
    chairTowards("dining-chair-0",-2.84,1.72,-2.14,1.72,.91),
    chairTowards("dining-chair-0",-1.42,1.73,-2.14,1.72,.91),
    chairTowards("living-chair-b",1.97,1.12,2.48,1.92,.86),
    prop("living-olive",2.58,2.66,1,.50),
  ],
  v: [
    chairTowards("living-chair-a",1.50,2.83,1.40,1.32,.80),
    chairTowards("living-chair-b",1.70,-.43,1.40,1.32,.83),
    prop("living-plant",2.46,2.95,.30,.55),
    prop("entry-plant",-2.69,2.58,0,.51),
  ],
};

const composition = {
  m: {
    sofa:{x:-1.88,z:1.28,width:.84,depth:1.79,height:.78,facing:1},
    tables:[{x:-.96,z:1.11,width:.53,depth:.68,height:.34}],
    rug:{x:-1.50,z:1.28,width:1.61,depth:1.96},
    focus:[-1.45,.72,1.17],
  },
  p: {
    tables:[{x:-.99,z:1.35,width:.49,depth:.52,height:.40}],
    rug:{x:-1.55,z:1.41,width:1.60,depth:1.86},
    focus:[-1.55,.76,1.41],
  },
  s: {
    sofa:{x:-2.38,z:1.20,width:.87,depth:1.99,height:.80,facing:1},
    tables:[{x:-1.37,z:1.31,width:.63,depth:.85,height:.35}],
    bench:{x:2.24,z:1.25,width:.52,depth:1.36,height:.47},
    rug:{x:-1.71,z:1.51,width:2.06,depth:2.53},
    focus:[-1.69,.74,1.42],
  },
  studio: {
    tables:[{x:2.48,z:1.92,width:.43,depth:.47,height:.44}],
    rug:{x:2.07,z:1.78,width:1.48,depth:1.88},
    focus:[-2.14,.87,1.69],
  },
  v: {
    sofa:{x:2.42,z:1.12,width:.88,depth:1.91,height:.80,facing:-1},
    tables:[{x:1.40,z:1.32,width:.65,depth:.96,height:.34}],
    rug:{x:1.88,z:1.36,width:1.98,depth:2.49},
    focus:[1.88,.76,1.47],
  },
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
  const storage=loft ? {x:1.16,y:loftLevel,z:-3.25,width:.46,depth:.94,height:.82}
    : {x:compact?1.99:2.56,y:0,z:compact?.22:-.17,width:.49,depth:1.15,height:compact?.91:1.15};
  const bed=loft ? prop("guest-bed",-.59,-2.93,-quarter,.87,loftLevel)
    : prop("guest-bed",compact?1.08:1.40,-d+1.49,-quarter,compact?.82:.90);
  const lamp=loft ? prop("guest-side-a",.63,-2.23,0,.60,loftLevel)
    : prop("guest-side-a",compact?2.14:2.60,-d+.91,0,.62);
  const veranda=pod.balcony ? [
    chairTowards("terrace-chair-0",w-1.12,d+1.00,w-1.91,d+1.02,.75),
    prop("terrace-table",w-1.91,d+1.02,0,.75),
  ] : [];
  return {bathroom,counter,storage,bed,veranda,lounge:composition[pod.id],furniture:[bed,lamp,...loungeProps[pod.id]]};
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

export const studioTable = { x:-2.14,z:1.72,width:.77,depth:.88,height:.74 };

export function podFurnitureWalls(pod) {
  const {bathroom,counter,storage,veranda,furniture,lounge}=podFitout(pod);
  return [...furniture,...veranda].map(propBox).filter(Boolean)
    .concat([bathroom.vanity,bathroom.toilet,counter,storage,...lounge.tables,lounge.sofa,lounge.bench].filter(Boolean).map(cabinetBox))
    .concat(pod.id==="studio"?[cabinetBox(studioTable)]:[])
    .concat(bathWalls(bathroom));
}
