const clamp = (value,min,max) => Math.max(min,Math.min(max,value));

// The contact normal points out of the obstacle. Project it into the car's frame.
export function addVehicleDent(dents, { localX,localZ,axle }, force) {
  const end=Math.abs(localZ)>.59 || Math.abs(axle)>.75;
  const side=Math.abs(localX)>.34 ? Math.sign(localX) : 0;
  const bumper=Math.abs(axle)>.75 ? Math.sign(axle) : Math.sign(localZ) || 1;
  const x=end ? side*.66 : Math.sign(localX)*.90;
  const z=end ? bumper*2.19 : clamp(axle,-1.12,1.12);
  const key=x+","+z;
  const depth=clamp((dents.get(key)?.depth??0)+(force-3.8)*.031,.045,.37);
  dents.set(key,{x,z,depth,end,bearing:end?bumper:Math.sign(localX)});
}

export function dentPoint(dents,x,y,z,result) {
  let dx=0,dy=0,dz=0;
  for (const dent of dents.values()) {
    const wide=dent.end ? (dent.x===0 ? 1.12 : .91) : .76;
    const length=dent.end ? .78 : 1.16;
    const r=((x-dent.x)/wide)**2+((z-dent.z)/length)**2;
    const weight=Math.max(0,1-r);
    const buckle=dent.depth*weight*(.66+.34*weight);
    if (dent.end) {
      dz-=dent.bearing*buckle;
      dx-=dent.x*buckle*.31;
      dy+=buckle*(y>.60?.24:-.17);
    } else {
      dx-=dent.bearing*buckle;
      dy+=buckle*.20;
    }
  }
  result[0]=x+clamp(dx,-.28,.28);
  result[1]=y+dy;
  result[2]=z+clamp(dz,-.41,.41);
  return result;
}
