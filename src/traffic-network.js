// The road map is an ordered strip of triangulated quads. Shared edges recover
// the actual cross sections regardless of how Blender split each quad.
export function readRoadSections(points) {
  const quads=[];
  for (let i=0;i+5<points.length;i+=6) quads.push([...new Map(points.slice(i,i+6).map(p=>[p.join(","),p])).values()]);
  if (quads.length<2) return [];
  const shared=(a,b)=>a.filter(p=>b.some(q=>p[0]===q[0]&&p[1]===q[1]));
  const edges=quads.map((quad,i)=>i+1<quads.length ? shared(quad,quads[i+1])
    : quad.filter(p=>!shared(quad,quads[i-1]).includes(p)));
  edges.unshift(quads[0].filter(p=>!edges[0].includes(p)));
  return edges.filter(pair=>pair.length===2).map(([a,b])=>({
    centre:[(a[0]+b[0])/2,(a[1]+b[1])/2],edges:[a,b],width:Math.hypot(a[0]-b[0],a[1]-b[1]),
  }));
}

const mix=(a,b,t)=>a+(b-a)*t;
export const limit=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));

function corridor(id,sections) {
  const pts=sections.map(({centre:[x,n],width})=>({x,z:-n,width,along:0}));
  for (let i=1;i<pts.length;i++) pts[i].along=pts[i-1].along+Math.hypot(pts[i].x-pts[i-1].x,pts[i].z-pts[i-1].z);
  for (let i=0;i<pts.length;i++) {
    const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)];
    const length=Math.hypot(b.x-a.x,b.z-a.z);
    pts[i].dx=(b.x-a.x)/length;
    pts[i].dz=(b.z-a.z)/length;
  }
  const bends=[];
  for (let i=1;i+1<pts.length;i++) {
    const [a,b,c]=pts.slice(i-1,i+2);
    const dot=((b.x-a.x)*(c.x-b.x)+(b.z-a.z)*(c.z-b.z))/((b.along-a.along)*(c.along-b.along));
    if (dot<.78) bends.push(b.along);
  }
  return {id,pts,length:pts.at(-1).along,narrow:sections[0].width<4.5,stops:[],bends};
}

function centreAt(road,along) {
  const {pts}=road;
  along=limit(along,0,road.length);
  let i=1,j=pts.length-1;
  while(i<j) {
    const middle=(i+j)>>1;
    if(pts[middle].along<along) i=middle+1;
    else j=middle;
  }
  const a=pts[i-1],b=pts[i],t=(along-a.along)/(b.along-a.along);
  const dx=mix(a.dx,b.dx,t),dz=mix(a.dz,b.dz,t);
  const length=Math.hypot(dx,dz);
  return {x:mix(a.x,b.x,t),z:mix(a.z,b.z,t),along,dx:dx/length,dz:dz/length,width:mix(a.width,b.width,t)};
}

export function laneAt(road,along,direction,offset=0) {
  const {x,z,dx,dz,width,along:position}=centreAt(road,along);
  const bendDistance=road.bends.reduce((nearest,bend)=>Math.min(nearest,Math.abs(position-bend)),9);
  const bendScale=limit((bendDistance-.90)/5.8,0,1);
  const lane=road.narrow ? 0 : width*.236*bendScale;
  const side=-lane*direction+offset;
  return {x:x+dz*side,z:z-dx*side,centreX:x,centreZ:z,along:position,offset,
    yaw:Math.atan2(dx*direction,dz*direction),lane,dx,dz,width};
}

function matchCrossing(a,b) {
  let best=null;
  for(let i=1;i<a.pts.length;i++) {
    const p=a.pts[i-1],q=a.pts[i],ux=q.x-p.x,uz=q.z-p.z;
    for(let j=1;j<b.pts.length;j++) {
      const r=b.pts[j-1],s=b.pts[j],vx=s.x-r.x,vz=s.z-r.z;
      const area=ux*vz-uz*vx;
      if(Math.abs(area)<.002) continue;
      const wx=r.x-p.x,wz=r.z-p.z,t=(wx*vz-wz*vx)/area,u=(wx*uz-wz*ux)/area;
      if(t<-.001||t>1.001||u<-.001||u>1.001) continue;
      const hit={x:p.x+ux*t,z:p.z+uz*t,positions:[mix(p.along,q.along,t),mix(r.along,s.along,u)]};
      if(!best || Math.abs(area)>best.area) best={...hit,area:Math.abs(area)};
    }
  }
  return best;
}

export function makeTrafficNetwork(raw) {
  const read=id=>readRoadSections(raw[id]??[]);
  const arrival=read("Arrival boulevard"),waterfront=read("Waterfront district road");
  const roads=[
    corridor("main",[...arrival,...waterfront.slice(1)]),
    corridor("inland",read("Inland loop road")),
    corridor("forest",read("Forest approach")),
    corridor("villa",read("Signature villa lane")),
    corridor("ribbon",read("Ribbon access road")),
  ];
  const junctions=[];
  for (const [a,b] of [[roads[0],roads[1]],[roads[0],roads[3]],[roads[1],roads[2]]]) {
    const crossing=matchCrossing(a,b);
    if (!crossing) continue;
    const junction={x:crossing.x,z:crossing.z,owner:null,approaches:[]};
    for (const [index,road] of [a,b].entries()) {
      const at=crossing.positions[index];
      for (const direction of [-1,1]) {
        const line=at-direction*(road.narrow?4.5:5.6);
        if (line<.7 || line>road.length-.7) continue;
        const stop={junction,at,line,direction,road};
        road.stops.push(stop);
        junction.approaches.push(stop);
      }
    }
    junctions.push(junction);
  }
  // The sharp Fjäll Hall bend joins two authored road strips with a
  // single narrow paved connection. Give one direction at a time access.
  for (const at of roads[0].bends) {
    const road=roads[0],point=centreAt(road,at);
    const junction={x:point.x,z:point.z,owner:null,approaches:[]};
    for (const direction of [-1,1]) {
      const stop={junction,at,line:at-direction*6.8,direction,road};
      road.stops.push(stop);
      junction.approaches.push(stop);
    }
    junctions.push(junction);
  }
  return {roads,junctions};
}
