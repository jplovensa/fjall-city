import { furnitureBlocks } from "./ribbon-furniture-layout.js";
import { hillLocal, hillPartitions, hillRoomFrame, hillRoomHeight, hillWardrobe, hillWallThickness } from "./hill-villa-plans.js";

const halfTurn=Math.PI/2;
const run=(x,z,width,angle,units)=>({x,z,width,angle,units,depth:.66});
const island=(x,z,width,angle=0)=>({x,z,width,angle,depth:1.06,island:true,units:["drawers"]});
const room=(bounds,side,at)=>({bounds,side,at});
const frame=(x,z,angle,width,length)=>({x,z,angle,width,length});
const shot=(label,eye,target)=>({label,eye,target});
const on=(frame,id,u,h,v,w,height,depth,angle=0)=>{
  const [x,z]=hillLocal(frame,u,v);
  return [id,x,h,z,w,height,depth,frame.angle+angle];
};
const coordinate=(frame,[x,z])=>{
  const dx=x-frame.x,dz=z-frame.z,c=Math.cos(frame.angle),s=Math.sin(frame.angle);
  return [dx*c-dz*s,dx*s+dz*c];
};

function bathroom(frame){
  const {width}=frame,left=-width/2;
  return {frame,tray:[left+.77,.83],screen:[left+1.42,.75],
    toilet:[width/2-.55,.53],vanity:[width/2-.31,1.80]};
}

const westBath=frame(-42.04,-448.93,halfTurn,3.46,2.87);
const cliffBath=frame(56.92,-443.87,-halfTurn-.119,3.47,2.69);
const cliffBed=frame(53.17,-447.04,-.117,3.9,4.32);

// Coordinates were surveyed on the authored floors. Bedrooms in the Main
// House and Arrival Wing are new inserts. The other two suites keep their
// own glazed perimeter, room doors and bathroom walls.
export const ribbonEstatePlans=[
  {
    id:"west-residence",title:"West Residence",level:14.75,
    description:"An L-shaped kitchen and reading lounge serve the existing west suite with its stone bathroom.",
    kitchen:[run(-43.06,-437.43,5.62,0,["fridge","sink","cook","drawers"]),
      run(-46.19,-435.64,2.91,halfTurn,["drawers","pantry"])],
    bathroom:bathroom(westBath),
    furniture:[
      ["rug",-47.37,.014,-441.85,4.16,.018,3.12,-.13],
      ["sofa",-47.44,.014,-443.04,3.04,.85,1.02,-.14],
      ["coffee",-47.40,.014,-441.69,1.59,.43,.77,-.14],
      ["lounge",-45.68,.014,-440.62,.91,.88,.85,-2.20],
      ["plant",-49.03,.014,-441.01,.58,1.33,.53],
      ["rug",-37.65,.014,-451.94,3.25,.018,3.24],
      ["bed",-37.60,.014,-451.91,2.19,1.04,2.23,Math.PI],
      ["plant",-35.17,.014,-454.04,.52,1.34,.53],
    ],
    views:[
      shot("Living room",[-43.98,-442.10],[-47.30,-441.97]),
      shot("Kitchen",[-42.09,-434.55],[-43.45,-437.34]),
      shot("Bedroom",[-36.18,-450.12],[-37.73,-452.15]),
      shot("Bathroom",[-39.94,-448.16],[-41.64,-449.10]),
    ],
  },
  {
    id:"cliff-suites",title:"Cliff Suites",level:4.15,
    description:"A sheltered kitchen and reading lounge lead to a bedroom and walk-in shower beside the limestone garden cut.",
    kitchen:[run(56.61,-429.08,5.58,0,["fridge","sink","cook","drawers"]),island(56.51,-431.29,2.93)],
    walls:[{axis:"z",at:-429.47,from:53.72,to:59.52}],
    bathroom:bathroom(cliffBath),
    furniture:[
      ["rug",43.95,.014,-432.47,4.28,.013,3.17,.20],
      ["sofa",44.0,.014,-433.45,2.94,.85,1.04,.20],
      ["coffee",44.32,.015,-432.08,1.57,.46,.72,.20],
      ["lounge",46.67,.016,-431.72,1.02,.87,.94,-1.85],
      ["lounge",41.64,.016,-431.55,1.02,.87,.94,2.15],
      ["plant",46.68,.016,-433.62,.56,1.28,.54],
      ["console",49.35,.016,-429.17,1.88,.89,.43,2.9],
      on(cliffBed,"bed",0,.017,-.34,2.16,1.05,2.17,Math.PI),
      on(cliffBed,"rug",0,.017,-.30,3.13,.016,2.92),
    ],
    views:[
      shot("Living room",[51.87,-435.62],[44.24,-432.49]),
      shot("Kitchen",[53.28,-431.48],[56.61,-429.08]),
      shot("Bedroom",[51.71,-445.12],[53.17,-447.15]),
      shot("Bathroom",[54.88,-443.34],[56.47,-444.47]),
    ],
  },
  {
    id:"main-house",title:"Main House",level:7,
    description:"A long kitchen and social island sit off the main living room, with a private guest bedroom and ensuite in the west bay.",
    bed:room([26.84,-412.17,31.70,-403.76],"north",29.64),
    bath:room([23.13,-412.17,26.84,-408.66],"east",-410.16),
    kitchen:[run(49.13,-393.32,5.36,-.105,["fridge","sink","cook","drawers"]),island(49.22,-395.65,3.34,-.105)],
    furniture:[
      ["rug",41.72,.012,-397.33,5.30,.02,3.66,-.18],
      ["sofa",41.57,.011,-398.54,3.37,.87,1.01,-.18],
      ["coffee",41.75,.013,-397.13,1.84,.48,.83,-.18],
      ["lounge",43.94,.012,-396.55,1.09,.91,.96,-2.21],
      ["lounge",39.52,.012,-396.34,1.09,.91,.96,2.20],
      ["plant",38.31,.015,-394.83,.76,1.67,.71],
      ["side",44.14,.012,-397.93,.51,.47,.51],
    ],
    views:[
      shot("Living room",[37.97,-404.57],[41.95,-397.10]),
      shot("Kitchen",[45.94,-396.12],[49.13,-393.32]),
      shot("Bedroom",[28.91,-405.44],[29.29,-410.76]),
      shot("Bathroom",[26.08,-410.28],[24.13,-410.44]),
    ],
  },
  {
    id:"arrival-wing",title:"Arrival Wing",level:2.8,
    description:"A breakfast kitchen follows the arrival curve. A quieter guest room and shower room open off the reception lounge.",
    bed:room([82.36,-373.70,88.04,-369.33],"west",-371.67),
    bath:room([82.36,-369.33,86.15,-365.86],"south",84.59),
    kitchen:[run(76.64,-368.15,5.23,2.89,["fridge","sink","cook","drawers"]),island(76.10,-370.26,2.61,2.89)],
    furniture:[
      ["rug",79.9,.014,-373.10,4.22,.02,2.84,.37],
      ["sofa",80.10,.014,-374.17,2.93,.85,1.01,.37],
      ["coffee",79.91,.015,-372.94,1.48,.45,.75,.37],
      ["lounge",77.92,.014,-372.61,1.01,.85,.91,1.88],
      ["side",78.50,.015,-374.10,.48,.48,.50],
    ],
    views:[
      shot("Living room",[75.66,-373.16],[79.77,-373.30]),
      shot("Kitchen",[73.52,-370.56],[76.64,-368.14]),
      shot("Bedroom",[83.86,-371.64],[86.78,-371.52]),
      shot("Bathroom",[84.59,-368.59],[84.77,-366.94]),
    ],
  },
];

const furnitureFinishes=/^(Natural teak|Linen|Sage textile|Cane|White ceramic|Dark bronze)$/;
const worktopFinishes=/^(Travertine|PV silver)$/;
const bathFinishes=/^(Bath glass|Pool water|Reflecting pool|Sand limestone)$/;
export const estateFittingMaterial=material=>
  furnitureFinishes.test(material)||worktopFinishes.test(material)||bathFinishes.test(material);
// Only triangles from obsolete fittings inside these measured joinery
// envelopes are removed. The wall and glazing footprints stay in place.
const replacementVolumes=[
  {frame:westBath,level:14.75,side:.11,back:.075,front:2.75,top:2.22,bath:true},
  {frame:cliffBath,level:4.15,side:.12,back:.075,front:2.61,top:2.22,bath:true},
  {frame:frame(-37.61,-453.58,0,2.28,3.19),level:14.75,side:.025,back:0,front:3.19,top:1.42},
  {frame:frame(53.14,-448.99,-.117,2.38,2.89),level:4.15,side:.02,back:0,front:2.89,top:1.42},
  {frame:frame(49.05,-396.83,0,5.29,4.11),level:7,side:0,back:0,front:4.11,top:2.25,kitchen:true},
  {frame:frame(76.02,-369.89,0,4.84,3.33),level:2.8,side:0,back:0,front:3.33,top:1.50,kitchen:true},
];

export function isReplacedEstateFitting([x,y,z],material,highest=y){
  return replacementVolumes.some(({frame,level,side,back,front,top,bath,kitchen})=>{
    if(y<=level+.035||highest>=level+top||Math.abs(x-frame.x)>7||Math.abs(z-frame.z)>7)return false;
    // The original walk mesh has no material tags. Its walls are excluded
    // by the inset footprint and the fixture height range.
    if(material&&!furnitureFinishes.test(material)&&
      !((bath||kitchen)&&worktopFinishes.test(material))&&!(bath&&bathFinishes.test(material)))return false;
    const [u,v]=coordinate(frame,[x,z]);
    const inset=bath&&material==="Bath glass"?side*.5:side;
    return Math.abs(u)<frame.width/2-inset&&v>back&&v<front;
  });
}

export function estateInteriorLayout(plan){
  const partitions=plan.bed&&plan.bath?hillPartitions(plan):{walls:plan.walls??[],doors:[]};
  const bedroom=plan.bed?hillRoomFrame(plan.bed):null;
  return {
    origin:[0,plan.level,0],kitchen:plan.kitchen,partitions,
    bedroom:bedroom?{frame:bedroom,closet:hillWardrobe(plan,bedroom)}:null,
    bathroom:plan.bath?bathroom(hillRoomFrame(plan.bath)):plan.bathroom,
    bathFloor:plan.bath?.bounds,ceilings:plan.bed?[plan.bed.bounds,plan.bath.bounds]:[],
  };
}

export function estateRoomFurniture(plan){
  const bedroom=plan.bed?hillRoomFrame(plan.bed):null;
  return bedroom?[...plan.furniture,
    on(bedroom,"bed",0,.016,1.39,2.15,1.08,2.33),
    on(bedroom,"rug",0,.015,1.95,3.14,.018,2.65),
  ]:plan.furniture;
}

export function estateInteriorBlocks(){
  return ribbonEstatePlans.flatMap(plan=>{
    const {partitions,bedroom,bathroom:{frame,screen,toilet,vanity}}=estateInteriorLayout(plan);
    const y=plan.level,t=hillWallThickness/2;
    const walls=partitions.walls.map(({axis,at,from,to})=>axis==="x"?
      [at-t,y,from,at+t,y+hillRoomHeight,to]:[from,y,at-t,to,y+hillRoomHeight,at+t]);
    const items=[...estateRoomFurniture(plan),
      ...plan.kitchen.map(({x,z,width,depth,angle})=>["cabinet",x,0,z,width,2.24,depth,angle]),
      on(frame,"wc",toilet[0],0,toilet[1],.44,.80,.63),
      on(frame,"vanity",vanity[0],0,vanity[1],1.21,1.02,.59,-halfTurn),
      on(frame,"screen",screen[0],.10,screen[1],1.26,2.08,.038,halfTurn),
    ];
    if(bedroom){
      const {frame:bed,closet}=bedroom;
      for(const side of [-1,1])items.push(on(bed,"nightstand",side*1.29,0,.68,.47,.63,.50));
      items.push(on(bed,"wardrobe",closet.u,0,closet.v,closet.width,2.34,closet.depth,closet.yaw));
    }
    return [...walls,...furnitureBlocks(items,[0,y,0])];
  });
}
