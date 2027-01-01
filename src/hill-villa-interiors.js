import { estateInteriorLayout } from "./ribbon-estate-plans.js";
import { architecturalModel } from "./architecture-kit.js";
import { ceramicSurface, wcBowl, wcSeat } from "./drop-pod-bath-mesh.js";
import {
  hillBathFixtures, hillDoorHeight, hillDoorWidth, hillLocal, hillPartitions,
  hillRoomFrame, hillRoomHeight, hillVillaPlans, hillWallThickness, hillWardrobe,
} from "./hill-villa-plans.js";
import { applyMaps, makePbr, setArchitecturalGlass } from "./render-materials.js";

const quad=[0,2,1,0,3,2];
const frameAt=(x,z,angle=0)=>({x,z,angle});

function roundedSlab(m,mat,place,w,d,r,lo,hi,steps){
  const ring=[];
  for(const [cx,cz,start] of [[w/2-r,d/2-r,0],[-w/2+r,d/2-r,Math.PI/2],
    [-w/2+r,-d/2+r,Math.PI],[w/2-r,-d/2+r,Math.PI*1.5]]){
    for(let i=0;i<=steps;i++){
      const angle=start+i*Math.PI/(steps*2);
      ring.push([cx+Math.cos(angle)*r,cz+Math.sin(angle)*r]);
    }
  }
  const n=ring.length, points=[...ring.map(([x,z])=>place(x,lo,z)),...ring.map(([x,z])=>place(x,hi,z))];
  const indices=[];
  for(let j=0;j<n;j++){
    const k=(j+1)%n;
    indices.push(j,j+n,k,k,j+n,k+n);
    if(j>0&&j<n-1)indices.push(0,j,j+1,n,n+j+1,n+j);
  }
  const mesh=m.face(mat,points,indices);
  mesh.setVerticesData("uv",ring.concat(ring).flatMap(([x,z])=>[x*.75,z*.75]));
}

function buildInterior(model,materials,lowDetail,layout){
  const [x,y,z]=layout.origin;
  const {paint,tile,timber,floor,stone,porcelain,steel,dark,glass,mirror,brass,light}=materials;
  const place=(frame,u,h,v)=>{
    const [a,b]=hillLocal(frame,u,v);
    return [x+a,y+h,z+b];
  };
  const box=(mat,frame,u,h,v,w,height,d)=>{
    const mesh=model.box(mat,...place(frame,u,h,v),w,height,d);
    mesh.rotation.y=frame.angle;
    return mesh;
  };
  const pane=(mat,frame,points)=>model.face(mat,points.map(p=>place(frame,...p)),quad);
  const pipe=(mat,frame,points,r)=>model.tube(mat,points.map(p=>place(frame,...p)),r);
  const basin=(mat,frame,u,h,v,profile,closed=false)=>{
    const {vertices,indices,uvs}=ceramicSurface(profile,lowDetail?16:24,closed);
    const mesh=model.face(mat,vertices.map(([a,b,c])=>place(frame,u+a,h+b,v+c)),indices);
    mesh.setVerticesData("uv",uvs);
  };
  const disk=(mat,frame,u,h,v,rx,rz,thick)=>{
    const mesh=model.cylinder(mat,...place(frame,u,h,v),rx,rz,thick);
    mesh.rotation.y=frame.angle;
    return mesh;
  };
  const area=(bounds,frameMat,h)=>{
    const [a,b,c,d]=bounds;
    pane(frameMat,frameAt(0,0),[[a,h,b],[c,h,b],[c,h,d],[a,h,d]]);
  };

  if(layout.floor)area(layout.floor,floor,.011);
  if(layout.bathFloor)area(layout.bathFloor,tile,.017);
  const {walls,doors}=layout.partitions;
  const partition=(mat,axis,at,from,to,bottom,top,thickness)=>{
    const center=(from+to)/2, length=to-from, h=(bottom+top)/2;
    const frame=axis==="x"?frameAt(at,center):frameAt(center,at);
    box(mat,frame,0,h,0,axis==="x"?thickness:length,top-bottom,axis==="x"?length:thickness);
  };
  for(const {axis,at,from,to} of walls){
    partition(paint,axis,at,from,to,0,hillRoomHeight,hillWallThickness);
    partition(timber,axis,at,from,to,.014,.083,hillWallThickness+.016);
  }
  for(const {axis,at,center} of doors){
    const a=center-hillDoorWidth/2,b=center+hillDoorWidth/2;
    partition(paint,axis,at,a,b,hillDoorHeight,hillRoomHeight,hillWallThickness);
    for(const side of [a,b]){
      const offset=side===a?-.016:.016;
      partition(timber,axis,at,side+offset-.016,side+offset+.016,.014,hillDoorHeight,hillWallThickness+.04);
    }
    partition(timber,axis,at,a-.032,b+.032,hillDoorHeight,hillDoorHeight+.055,hillWallThickness+.044);
  }
  // Keep the private ceilings below the curved outer roof and leave the
  // original profile visible over the living room and terrace.
  for(const bounds of layout.ceilings)area(bounds,paint,hillRoomHeight-.02);

  for(const work of layout.kitchen){
    const {width,depth,units}=work;
    if(work.island){
      roundedSlab(model,timber,(...p)=>place(work,...p),width-.09,depth-.08,.15,.06,.90,lowDetail?3:5);
      roundedSlab(model,stone,(...p)=>place(work,...p),width,depth,.20,.90,.963,lowDetail?3:5);
      box(dark,work,0,.043,0,width-.29,.086,depth-.24);
      box(brass,work,0,.79,depth/2-.028,width*.56,.025,.041);
      continue;
    }
    const unit=width/units.length;
    for(const [index,kind] of units.entries()){
      const u=-width/2+(index+.5)*unit;
      if(kind==="fridge"){
        box(steel,work,u,1.08,0,unit-.026,2.13,depth-.013);
        box(dark,work,u,.61,depth/2-.004,unit-.04,.016,.013);
        box(brass,work,u+unit*.33,1.32,depth/2+.008,.024,.52,.041);
        box(brass,work,u+unit*.33,.42,depth/2+.008,.024,.23,.041);
        continue;
      }
      const cabinetDepth=depth-.012;
      box(timber,work,u,.46,0,unit-.013,.83,cabinetDepth);
      box(dark,work,u,.042,0,unit-.013,.081,depth-.131);
      box(tile,work,u,1.212,-depth/2+.030,unit-.009,.505,.053);
      box(light,work,u,1.486,-depth/2+.055,unit*.86,.032,.033);
      if(kind==="sink"){
        const opening=Math.min(unit*.60,.61),half=opening/2;
        const ledge=(unit-opening)/2;
        for(const side of [-1,1])
          box(stone,work,u+side*(half+ledge/2),.914,0,ledge,.063,depth+.017);
        for(const side of [-1,1])box(stone,work,u,.914,side*(depth/2-.056),opening,.063,.12);
        box(steel,work,u,.808,-.01,opening,.184,.43);
        box(dark,work,u,.905,-.01,opening-.073,.004,.337);
        disk(steel,work,u,.908,-.035,.039,.039,.007);
        pipe(brass,work,[[u,.946,-.244],[u,1.142,-.244],[u,1.202,-.209],
          [u,1.225,-.113],[u,1.190,-.033]],.015);
        box(brass,work,u,.791,depth/2+.009,unit*.48,.022,.036);
      }else{
        box(stone,work,u,.914,0,unit-.005,.063,depth+.017);
        if(kind==="cook"){
          box(dark,work,u,.948,-.016,Math.min(.63,unit*.76),.017,.48);
          for(const a of [-.143,.143])for(const b of [-.12,.12])
            disk(steel,work,u+a,.959,b,.089,.089,.005);
          box(dark,work,u,.521,depth/2+.011,unit*.76,.54,.027);
          box(glass,work,u,.488,depth/2+.026,unit*.63,.338,.021);
          box(brass,work,u,.727,depth/2+.047,unit*.58,.024,.041);
        } else {
          for(const h of [.32,.58,.789])box(brass,work,u,h,depth/2+.008,unit*.51,.019,.034);
        }
      }
    }
  }

  if(layout.bedroom){
    const {frame:bedroom,closet}=layout.bedroom;
    box(timber,bedroom,0,1.00,.149,2.43,1.85,.153);
    box(light,bedroom,0,1.921,.214,2.34,.019,.047);
    for(const side of [-1,1]){
      box(timber,bedroom,side*1.29,.34,.68,.47,.52,.50);
      box(brass,bedroom,side*1.29,.494,.947,.23,.023,.035);
      disk(dark,bedroom,side*1.29,.646,.68,.083,.083,.027);
      disk(brass,bedroom,side*1.29,.785,.68,.014,.014,.25);
      disk(light,bedroom,side*1.29,.943,.68,.13,.13,.151);
    }
    const [wardX,wardZ]=hillLocal(bedroom,closet.u,closet.v);
    const wardrobe=frameAt(wardX,wardZ,bedroom.angle+closet.yaw);
    box(timber,wardrobe,0,1.16,0,closet.width,2.32,closet.depth-.036);
    for(const side of [-1,1]){
      const u=side*closet.width/4;
      box(paint,wardrobe,u,1.196,closet.depth/2-.012,closet.width/2-.017,2.20,.022);
      box(brass,wardrobe,u-side*.275,1.13,closet.depth/2+.005,.019,.34,.026);
    }
  }

  const {frame,tray,screen,toilet,vanity}=layout.bathroom;
  if(!layout.bathFloor){
    const a=-frame.width/2+.075,b=frame.width/2-.075,d=frame.length-.075;
    pane(tile,frame,[[a,.026,.075],[b,.026,.075],[b,.026,d],[a,.026,d]]);
  }
  for(const a of [-frame.width/2+.085,frame.width/2-.085])
    box(tile,frame,a,1.16,frame.length/2,.023,2.21,frame.length-.18);
  box(tile,frame,0,1.16,.088,frame.width-.15,2.21,.023);
  box(stone,frame,tray[0],.042,tray[1],1.28,.054,1.43);
  box(steel,frame,tray[0],.071,.28,.57,.007,.044);
  for(const v of [.18,1.32])box(brass,frame,screen[0],1.08,v,.032,2.13,.034);
  pane(glass,frame,[[screen[0],.10,.18],[screen[0],.10,1.32],[screen[0],2.14,1.32],[screen[0],2.14,.18]]);
  box(brass,frame,screen[0],2.137,.75,.028,.029,1.17);
  pipe(brass,frame,[[tray[0],1.08,.137],[tray[0],2.19,.137],[tray[0],2.285,.205],[tray[0],2.285,.53]],.014);
  disk(steel,frame,tray[0],2.269,.55,.14,.14,.027);
  box(brass,frame,tray[0],1.14,.159,.17,.10,.043);
  box(tile,frame,toilet[0],.506,.116,.448,1.01,.112);
  box(brass,frame,toilet[0],.877,.185,.207,.104,.017);
  box(porcelain,frame,toilet[0],.313,.224,.298,.173,.20);
  const [wcX,wcZ]=hillLocal(frame,toilet[0],toilet[1]-.05);
  const toiletFrame=frameAt(wcX,wcZ,frame.angle-Math.PI/2);
  basin(porcelain,toiletFrame,0,.018,0,wcBowl);
  basin(porcelain,toiletFrame,0,.018,0,wcSeat,true);

  const [vx,vz]=hillLocal(frame,...vanity);
  const cabinet=frameAt(vx,vz,frame.angle-Math.PI/2);
  box(timber,cabinet,0,.548,0,1.16,.51,.55);
  roundedSlab(model,stone,(...p)=>place(cabinet,...p),1.21,.588,.11,.784,.855,lowDetail?3:5);
  basin(porcelain,cabinet,0,.854,-.012,[
    [0,0,0],[.01,.35,.251],[.043,.435,.331],[.104,.478,.365],
    [.114,.467,.355],[.112,.417,.313],[.054,.329,.229],[.02,0,0],
  ]);
  pipe(brass,cabinet,[[.31,.858,-.14],[.31,1.078,-.14],[.245,1.115,-.092],[.145,1.115,-.035]],.013);
  box(brass,cabinet,0,.656,.292,.60,.023,.037);
  box(brass,cabinet,0,1.58,-.263,1.00,1.12,.044);
  box(mirror,cabinet,0,1.58,-.238,.957,1.073,.012);
  box(light,cabinet,0,2.182,-.231,.93,.027,.056);
}

export function buildCoastInteriors(world,hills,estatePlans){
  const {scene,shadows,lowDetail}=world;
  const p=(name,colour,rough,metal=0)=>makePbr(scene,"Hillside "+name,colour,rough,metal);
  const materials={
    paint:applyMaps(p("warm limewash",[.88,.85,.78],.85),"campus-mineral",{maps:"n",normal:.18}),
    floor:applyMaps(p("oiled oak floor",[.67,.54,.41],.78),"oak",{maps:"dn",normal:.22}),
    tile:applyMaps(p("honed limestone wet room",[.78,.76,.68],.77),"campus-mineral",{maps:"dn",normal:.19}),
    timber:applyMaps(p("reeded oak cabinetry",[.68,.52,.40],.69),"oak",{maps:"dn",normal:.23,repeat:1.55}),
    stone:p("sintered counter",[.64,.62,.55],.58),
    porcelain:p("glazed ceramic",[.91,.90,.86],.28),
    steel:p("satin steel",[.45,.48,.46],.37,.72),
    brass:p("brushed bronze",[.58,.40,.24],.34,.72),
    dark:p("induction glass and toe kicks",[.045,.056,.055],.38,.21),
    mirror:p("polished vanity glass",[.66,.72,.71],.12,.94),
    glass:p("clear shower glass",[.65,.76,.74],.18),
    light:p("warm integrated lighting",[.96,.82,.59],.35),
  };
  setArchitecturalGlass(materials.glass,[.65,.76,.74],.22);
  materials.glass.backFaceCulling=false;
  materials.light.emissiveColor.set(.87,.62,.36);
  materials.light.emissiveIntensity=.85;
  materials.paint.backFaceCulling=false;
  const batches=[architecturalModel(scene,shadows,"Hillside ridge interiors"),
    architecturalModel(scene,shadows,"Hillside lagoon interiors")];
  for(const {x,y,z,style} of hills){
    const plan=hillVillaPlans[style],bedroom=hillRoomFrame(plan.bed);
    buildInterior(batches[x<-65?0:1],materials,lowDetail,{
      origin:[x,y,z],floor:[-6.095,-5.585,5.935,5.565],bathFloor:plan.bath.bounds,
      partitions:hillPartitions(plan),ceilings:[plan.bed.bounds,plan.bath.bounds],kitchen:plan.kitchen,
      bedroom:{frame:bedroom,closet:hillWardrobe(plan,bedroom)},bathroom:hillBathFixtures(plan),
    });
  }
  for(const model of batches)model.finish();
  for(const plan of estatePlans){
    const model=architecturalModel(scene,shadows,plan.title+" fit-out");
    buildInterior(model,materials,lowDetail,estateInteriorLayout(plan));
    model.finish();
  }
}
