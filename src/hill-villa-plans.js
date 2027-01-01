import { furnitureBlocks } from "./ribbon-furniture-layout.js";

const inside = [-6.10,-5.59,5.94,5.57];
const run = (x,z,width,angle,units) => ({x,z,width,angle,units,depth:.66});
const island = (x,z,width,angle=0) => ({x,z,width,angle,depth:.94,island:true,units:["drawers"]});
const wet = (bounds,side,at) => ({bounds,side,at});
const halfTurn = Math.PI/2;

// Local X faces the bay and the north edge (+Z) meets the promenade.
// Dimensioned room envelopes, openings, cabinet runs and camera stops are
// shared by the renderer and the visitor collision builder.
export const hillVillaPlans = {
  headland:{
    description:"A bay-facing bedroom and a separate stone bathroom sit behind an open kitchen with a curved island.",
    bed:wet([.82,-5.59,5.94,-.66],"north",2.17),
    bath:wet([-6.10,-5.59,-2.48,-2.17],"north",-4.36),
    kitchen:[run(-5.75,.89,4.68,halfTurn,["fridge","sink","cook","drawers"]),island(-2.86,.74,2.28,halfTurn)],
    kitchenEye:[-1.24,2.20], lounge:[3.54,2.02], loungeEye:[.28,4.36],
  },
  crest:{
    description:"A private west bedroom connects to a side hall, while the kitchen opens to the bay across a broad island.",
    bed:wet([-6.10,-5.59,-1.26,-.98],"east",-2.41),
    bath:wet([-6.10,-.98,-3.26,2.32],"east",.81),
    kitchen:[run(2.60,-5.24,5.06,0,["fridge","sink","cook","drawers"]),island(2.82,-2.83,2.75)],
    kitchenEye:[.06,-3.66], lounge:[3.49,2.28], loungeEye:[.38,4.46],
  },
  contour:{
    description:"Two rear rooms leave the full length of the bay glazing open. An L-shaped kitchen wraps the entry corner.",
    bed:wet([-2.95,-5.59,1.65,-1.30],"north",.45),
    bath:wet([-6.10,-5.59,-2.95,-1.30],"north",-4.63),
    kitchen:[run(-5.75,2.10,5.56,halfTurn,["fridge","sink","cook","drawers"]),
      run(-3.98,5.23,2.92,Math.PI,["drawers","pantry"])],
    kitchenEye:[-2.65,2.90], lounge:[3.42,1.22], loungeEye:[.36,3.87],
  },
  tideview:{
    description:"A long galley serves the pool terrace. The bedroom faces the bay and the bathroom is tucked between the two wings.",
    bed:wet([1.72,-5.59,5.94,-1.12],"north",3.47),
    wardrobe:"entry wall",
    bath:wet([-1.65,-5.59,1.72,-2.45],"north",.06),
    kitchen:[run(-5.75,-3.19,4.47,halfTurn,["fridge","sink","cook"]),
      run(-3.27,-3.37,3.05,-halfTurn,["drawers","pantry"])],
    kitchenEye:[-4.37,-.98], lounge:[3.44,2.05], loungeEye:[.33,4.02],
  },
  cove:{
    description:"A sheltered front bedroom sits beside a secluded bathroom. A rear kitchen and curved island face the living room.",
    bed:wet([-6.10,.68,-1.96,5.57],"east",2.32),
    bath:wet([-6.10,-2.90,-2.59,.68],"east",-1.01),
    kitchen:[run(1.27,-5.24,6.42,0,["fridge","pantry","sink","cook","drawers"]),island(-.38,-2.72,2.53)],
    kitchenEye:[2.48,-3.07], lounge:[3.51,1.80], loungeEye:[.35,4.00],
    entryWindow:[-5.36,-2.45],
  },
  lagoon:{
    description:"The bedroom looks across the pool, with a separate entrance-side bathroom and a kitchen peninsula in the rear living wing.",
    bed:wet([1.46,.99,5.94,5.57],"west",2.56),
    bath:wet([-6.10,2.05,-2.63,5.57],"east",3.54),
    kitchen:[run(-5.75,-2.51,5.58,halfTurn,["fridge","sink","cook","drawers"]),island(-3.12,-2.64,2.40,halfTurn)],
    kitchenEye:[-4.32,.75], lounge:[3.35,-2.67], loungeEye:[.06,-.84], loungeYaw:Math.PI,
  },
  garden:{
    description:"The bedroom looks into the entry garden. A compact L-shaped kitchen and a rear bathroom open off the central passage.",
    bed:wet([-6.10,1.17,-1.24,5.57],"east",2.93),
    bath:wet([-6.10,-5.59,-2.59,-2.22],"north",-4.22),
    kitchen:[run(-5.74,-.62,2.90,halfTurn,["fridge","sink"]),
      run(-3.37,.79,3.99,Math.PI,["drawers","cook","pantry"])],
    kitchenEye:[-2.48,-1.36], lounge:[3.44,2.13], loungeEye:[.32,4.14],
    entryWindow:[-5.37,-2.08],
  },
  grove:{
    description:"A central kitchen sits between a quiet bedroom and a daylight bathroom with a screened bay window.",
    bed:wet([-6.10,-5.59,-1.48,-.52],"east",-1.91),
    bath:wet([2.25,-5.59,5.94,-1.80],"north",4.20),
    kitchen:[run(.34,-5.24,3.30,0,["fridge","sink","drawers"]),
      run(1.88,-3.13,3.49,-halfTurn,["cook","drawers","pantry"])],
    kitchenEye:[.12,-2.56], lounge:[3.46,2.11], loungeEye:[.31,4.25],
    bathWindow:[-5.57,-1.80],
  },
};

export const hillWallThickness=.15;
export const hillRoomHeight=2.72;
export const hillDoorHeight=2.18;
export const hillDoorWidth=1.17;

const headings = {north:0,south:Math.PI,east:halfTurn,west:-halfTurn};
export function hillRoomFrame(room){
  const [a,b,c,d]=room.bounds;
  const vertical=room.side==="north"||room.side==="south";
  return {
    x:room.side==="east"?a:room.side==="west"?c:(a+c)/2,
    z:room.side==="north"?b:room.side==="south"?d:(b+d)/2,
    angle:headings[room.side],width:vertical?c-a:d-b,length:vertical?d-b:c-a,
  };
}

export function hillLocal(frame,u,v){
  const c=Math.cos(frame.angle),s=Math.sin(frame.angle);
  return [frame.x+u*c+v*s,frame.z-u*s+v*c];
}

export function hillPartitions(plan){
  const lines=new Map(),doors=[];
  for(const room of [plan.bed,plan.bath]){
    const [a,b,c,d]=room.bounds;
    const edges=[["east","x",c,b,d],["west","x",a,b,d],["north","z",d,a,c],["south","z",b,a,c]];
    for(const [side,axis,at,from,to] of edges){
      if(at===inside[axis==="x"?0:1]||at===inside[axis==="x"?2:3])continue;
      const id=axis+at;
      const line=lines.get(id)??{axis,at,runs:[],openings:[]};
      line.runs.push([from,to]);
      if(room.side===side){
        line.openings.push([room.at-hillDoorWidth/2,room.at+hillDoorWidth/2]);
        doors.push({axis,at,center:room.at,side,name:room===plan.bed?"Bedroom":"Bathroom"});
      }
      lines.set(id,line);
    }
  }
  const walls=[];
  for(const {axis,at,runs,openings} of lines.values()){
    const cuts=[...new Set([...runs,...openings].flat())].sort((a,b)=>a-b);
    const sections=[];
    for(let i=1;i<cuts.length;i++){
      const from=cuts[i-1],to=cuts[i],middle=(from+to)/2;
      if(!runs.some(([a,b])=>middle>a&&middle<b)||openings.some(([a,b])=>middle>a&&middle<b))continue;
      if(sections.at(-1)?.[1]===from)sections.at(-1)[1]=to;
      else sections.push([from,to]);
    }
    for(const [from,to] of sections)walls.push({axis,at,from,to});
  }
  return {walls,doors};
}

const propIn = (frame,id,u,h,v,width,height,depth,yaw=0)=>{
  const [x,z]=hillLocal(frame,u,v);
  return [id,x,h,z,width,height,depth,frame.angle+yaw];
};

export function hillVillaFurniture(plan){
  const [x,z]=plan.lounge,angle=plan.loungeYaw??0;
  const living={x,z,angle};
  const bedroom=hillRoomFrame(plan.bed);
  return [
    propIn(living,"rug",0,.014,-.05,3.45,.018,2.70),
    propIn(living,"sofa",0,.014,.98,3.04,.83,.95,Math.PI),
    propIn(living,"coffee",.11,.014,-.12,1.48,.43,.71),
    propIn(living,"lounge",.94,.014,-1.21,.90,.86,.86,-.37),
    propIn(bedroom,"bed",0,.018,1.35,1.99,1.09,2.27),
    propIn(bedroom,"rug",0,.012,1.92,2.94,.012,2.52),
    ["lounge",7.01,.014,-5.20,.93,.85,.91,.52],
    ["lounge",8.84,.014,-5.20,.93,.85,.91,-.48],
    ["side",7.93,.014,-5.30,.46,.42,.46],
  ];
}

export function hillBathFixtures(plan){
  const frame=hillRoomFrame(plan.bath);
  const {width}=frame, left=-width/2;
  return {frame, tray:[left+.78,.83], screen:[left+1.42,.75],
    toilet:[width/2-.60,.54], vanity:[width/2-.31,1.78]};
}

export function hillWardrobe(plan,bed){
  return plan.wardrobe==="entry wall" ?
    {u:bed.width/2-.81,v:bed.length-.32,yaw:Math.PI,width:1.42,depth:.50} :
    {u:bed.width/2-.31,v:bed.length-1.06,yaw:-halfTurn,width:1.48,depth:.58};
}

export function hillVillaInteriorBlocks(plan,origin=[0,0,0]){
  const [x,y,z]=origin;
  const t=hillWallThickness/2;
  const walls=hillPartitions(plan).walls.map(({axis,at,from,to})=>axis==="x"?
    [x+at-t,y,z+from,x+at+t,y+hillRoomHeight,z+to]:
    [x+from,y,z+at-t,x+to,y+hillRoomHeight,z+at+t]);
  const {frame,screen,toilet,vanity}=hillBathFixtures(plan);
  const bed=hillRoomFrame(plan.bed);
  const closet=hillWardrobe(plan,bed);
  const fixtures=[
    ...plan.kitchen.map(({x,z,width,depth,angle})=>["cabinet",x,0,z,width,2.24,depth,angle]),
    propIn(frame,"wc",toilet[0],0,toilet[1],.43,.81,.63),
    propIn(frame,"vanity",vanity[0],0,vanity[1],1.16,1.02,.55,-halfTurn),
    propIn(frame,"shower glass",screen[0],.10,screen[1],1.26,2.08,.038,halfTurn),
    ...[-1,1].map(side=>propIn(bed,"nightstand",side*1.29,0,.68,.47,.63,.50)),
    propIn(bed,"wardrobe",closet.u,0,closet.v,closet.width,2.34,closet.depth,closet.yaw),
  ];
  return [...walls,...furnitureBlocks([...hillVillaFurniture(plan),...fixtures],origin)];
}

export function hillInteriorViews(plan){
  const bedroom=hillRoomFrame(plan.bed),bath=hillRoomFrame(plan.bath);
  const [kx,kz]=plan.kitchenEye,[lx,lz]=plan.loungeEye;
  const work=plan.kitchen[0], wc=hillBathFixtures(plan);
  return [
    {label:"Living room",eye:[lx,lz],look:plan.lounge,height:1.16,description:plan.description},
    {label:"Kitchen",eye:[kx,kz],look:[work.x,work.z],height:1.13},
    {label:"Bedroom",eye:hillLocal(bedroom,-.85,bedroom.length-.64),look:hillLocal(bedroom,.04,1.22),height:1.02,portraitFov:1.22},
    {label:"Bathroom",eye:hillLocal(bath,-.23,bath.length-.54),look:hillLocal(bath,.16,wc.tray[1]),height:1.12},
  ];
}
