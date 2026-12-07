// Same outward-facing right-hand winding for the exterior, rim and inside of a bowl.
export function ceramicSurface(profile, segments, closed = false) {
  const vertices=[], indices=[], uvs=[], rings=[];
  for(const [height,width,depth,offset=0] of profile) {
    const base=vertices.length;
    const pole=width===0 && depth===0;
    rings.push({base,pole});
    for(let i=0;i<(pole?1:segments);i++) {
      const angle=i/segments*Math.PI*2;
      vertices.push([offset+width*Math.cos(angle)/2,height,depth*Math.sin(angle)/2]);
      uvs.push(i/segments,height);
    }
  }
  for(let j=0;j<rings.length-Number(!closed);j++) {
    const low=rings[j],high=rings[(j+1)%rings.length];
    for(let i=0;i<segments;i++) {
      const next=(i+1)%segments;
      const a=low.base+(low.pole?0:i), b=high.base+(high.pole?0:i);
      if(!low.pole) indices.push(a,b,low.base+next);
      if(!high.pole) indices.push(low.pole?a:low.base+next,b,high.base+next);
    }
  }
  return {vertices,indices,uvs};
}

// [elevation, projection from the wall, width, centre offset towards the user]
export const wcBowl = [
  [.206,0,0,-.057], [.209,.261,.236,-.057], [.234,.386,.298,-.042],
  [.276,.476,.330,-.011], [.350,.541,.359,.011], [.431,.572,.382,.018],
  [.453,.557,.371,.019], [.456,.507,.322,.022], [.442,.488,.303,.023],
  [.400,.447,.271,.027], [.355,.353,.207,.032], [.323,.247,.149,.024],
  [.309,0,0,.015],
];

export const wcSeat = [
  [.456,.546,.365,.020],[.464,.554,.373,.021],[.480,.543,.364,.022],
  [.485,.522,.345,.022],[.484,.484,.307,.027],[.476,.469,.293,.028],
  [.461,.483,.309,.025],[.456,.504,.329,.022],
];
