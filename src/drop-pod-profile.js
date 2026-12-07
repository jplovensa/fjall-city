// Bézier sections follow the low spring line, rounded corners and offset crest.
const section = [
  [[-.31,.015],[-.08,0],[.25,0],[.34,.025]],
  [[.34,.025],[.53,.067],[.51,.21],[.443,.35]],
  [[.443,.35],[.37,.49],[.14,.79],[-.035,.96]],
  [[-.035,.96],[-.096,1.025],[-.15,1.01],[-.20,.93]],
  [[-.20,.93],[-.31,.77],[-.467,.46],[-.486,.30]],
  [[-.486,.30],[-.512,.14],[-.49,.036],[-.31,.015]],
];

export function podOutline(w, h, lip = 0, offset = 0) {
  return section.flatMap(([a,b,c,d]) => Array.from({ length: 16 }, (_, i) => {
    const t = i / 16, k = 1 - t;
    const coord = n => k**3*a[n] + 3*k*k*t*b[n] + 3*k*t*t*c[n] + t**3*d[n];
    return [coord(0)*(w + lip*2), offset + coord(1)*(h + lip)];
  }));
}

// Intersect the same section used for the liner at furniture or head height.
export function shellSpan(profile, height) {
  const crossings=[];
  for(let i=0;i<profile.length;i++) {
    const [x,y]=profile[i], [nextX,nextY]=profile[(i+1)%profile.length];
    if ((y>height)===(nextY>height)) continue;
    crossings.push(x+(nextX-x)*(height-y)/(nextY-y));
  }
  return [Math.min(...crossings),Math.max(...crossings)];
}
