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
    prop("living-sofa",-2.08,1.55,-quarter,[.61,.82,.68]),
    prop("living-table",-1.94,.52,0,.37),
    prop("entry-rug",-2.02,1.24,0,.98),
    prop("entry-plant",2.29,1.65,0,.53),
  ],
  p: [
    prop("living-chair-a",-2.02,1.45,-.85,.80),
    prop("living-chair-b",1.48,1.57,2.35,.76),
    prop("terrace-table",-1.41,.78,0,.69),
    prop("living-rug",.00,1.36,0,.53),
    prop("entry-plant",2.52,1.74,.7,.52),
  ],
  s: [
    prop("living-sofa",-2.65,1.52,-quarter,[.70,.90,.78]),
    prop("living-table",-2.13,.40,0,.50),
    prop("living-chair-a",2.07,1.39,2.17,.87),
    prop("living-rug",-.99,1.30,0,.74),
    prop("living-plant",3.22,2.22,.74,.56),
  ],
  studio: [
    prop("dining-chair-0",-2.78,1.72,quarter,.91),
    prop("dining-chair-0",-1.49,1.73,-quarter,.91),
    prop("living-chair-b",2.03,1.19,1.92,.86),
    prop("terrace-table",2.85,1.66,.18,.77),
    prop("entry-rug",-.10,2.23,0,1.17),
    prop("living-olive",3.30,2.33,1,.56),
  ],
  v: [
    prop("living-sofa",-2.77,1.09,-quarter,[.66,.92,.71]),
    prop("living-table",-2.62,2.19,0,.51),
    prop("living-chair-a",2.25,1.78,2.13,.90),
    prop("living-chair-b",2.45,.22,1.13,.84),
    prop("terrace-table",3.17,1.08,.35,.86),
    prop("living-rug",-1.72,1.32,0,.79),
    prop("living-plant",3.51,2.49,.3,.59),
  ],
};

export function podFitout(pod) {
  const w=pod.width/2,d=pod.depth/2;
  const compact=pod.id==="m" || pod.id==="p";
  const loft=pod.id==="v";
  const studio=pod.id==="studio";
  const vanity={ x:-w+1.70,z:-d+.84,width:compact?.91:1.10,depth:.49,height:.90 };
  const shower={ x:-w+(loft?1.37:1.21),z:-d+1.75,width:compact?.73:.88,depth:.90,height:1.95 };
  const toilet={ x:-w+2.13,z:-d+1.88,width:.40,depth:.58,height:.70 };
  const counter=loft ? {x:1.82,z:-d+1.00,width:2.31,depth:.62,height:.94,kitchen:true}
    : studio ? {x:-2.31,z:-.23,width:2.12,depth:.64,height:.94,kitchen:true}
    : {x:compact?-1.74:-2.09,z:-.48,width:compact?1.16:1.34,depth:.53,height:.94};
  // The eaves are lowest beside the bed. Place low storage forward of it in single-level pods.
  const storage=loft ? {x:1.07,y:loftLevel,z:-3.48,width:.60,depth:.58,height:1.04}
    : {x:w-(compact?.93:1.23),y:0,z:compact?.32:-.10,width:.49,depth:1.15,height:compact?.91:1.15};
  const bed=loft ? prop("guest-bed",-.59,-2.93,-quarter,.87,loftLevel)
    : prop("guest-bed",compact?1.17:1.46,-d+1.49,-quarter,compact?.86:.92);
  const lamp=loft ? prop("guest-side-a",.51,-2.16,0,.60,loftLevel)
    : prop("guest-side-a",compact?2.34:2.70,-d+.91,0,.62);
  const veranda=pod.balcony ? [
    prop("terrace-chair-0",w-1.12,d+1.00,1.13,.75),
    prop("terrace-table",w-1.91,d+1.02,0,.75),
  ] : [];
  return {vanity,shower,toilet,counter,storage,veranda,furniture:[bed,lamp,...lounges[pod.id]]};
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
  const { vanity, shower, toilet, counter, storage, veranda, furniture }=podFitout(pod);
  return [...furniture,...veranda].map(propBox).filter(Boolean)
    .concat([vanity,toilet,counter,storage].map(cabinetBox))
    .concat(pod.id==="studio"?[cabinetBox(studioTable)]:[])
    .concat([[shower.x-shower.width/2,0,shower.z-shower.depth/2,
      shower.x-shower.width/2+.055,shower.height,shower.z+shower.depth/2]]);
}
