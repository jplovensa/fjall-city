export const ribbonPropIds = {
  sofa:"living-sofa", coffee:"living-table", lounge:"living-chair-a", cane:"dining-chair-0",
  plant:"living-plant", rug:"living-rug", pendant:"living-pendant", side:"terrace-table",
  bed:"guest-bed", console:"living-console",
};

// Dimensions and angles are in world metres. Each item faces local +Z before
// placement, so the same oriented footprint can be used by the walk mesh.
export function furnitureBlocks(items, origin=[0,0,0]) {
  return items.flatMap(([id,a,h,d,width,height,depth,angle=0])=>{
    if(id==="rug"||h>1.62)return [];
    const [x,y,z]=[origin[0]+a,origin[1]+h,origin[2]+d];
    const c=Math.abs(Math.cos(angle)),s=Math.abs(Math.sin(angle));
    const dx=(width*c+depth*s)/2, dz=(width*s+depth*c)/2;
    return [[x-dx,y,z-dz,x+dx,y+height,z+dz]];
  });
}

export function offsetFurniture(items, [x,y,z]) {
  return items.map(([id,a,h,d,...dimensions])=>[id,x+a,y+h,z+d,...dimensions]);
}
