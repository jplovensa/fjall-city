import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";

// The shot's azimuth and elevation stay fixed while the subject is fitted into the
// visible portion of the canvas. Off-axis framing is done by translating the camera.
export function fitPodAssembly(camera, subject, target, direction, frame, viewport) {
  const back=direction.normalize();
  const right=Vector3.Cross(Vector3.Up(),back).normalize();
  const up=Vector3.Cross(back,right);
  const vertical=Math.tan(camera.fov/2);
  const horizontal=vertical*viewport.width/viewport.height;
  const left=(2*frame.left/viewport.width-1)*horizontal;
  const rightEdge=(2*frame.right/viewport.width-1)*horizontal;
  const top=(1-2*frame.top/viewport.height)*vertical;
  const bottom=(1-2*frame.bottom/viewport.height)*vertical;
  const points=subject.map(point=>{
    const offset=point.subtract(target);
    return [Vector3.Dot(offset,right),Vector3.Dot(offset,up),Vector3.Dot(offset,back)];
  });
  const interval=distance=>{
    let x0=-Infinity,x1=Infinity,y0=-Infinity,y1=Infinity;
    for(const [x,y,z] of points){
      const depth=distance-z;
      x0=Math.max(x0,x-rightEdge*depth);
      x1=Math.min(x1,x-left*depth);
      y0=Math.max(y0,y-top*depth);
      y1=Math.min(y1,y-bottom*depth);
    }
    return {x0,x1,y0,y1};
  };
  let near=Math.max(...points.map(point=>point[2]))+camera.minZ,far=near+40;
  while (true) {
    const {x0,x1,y0,y1}=interval(far);
    if(x0<=x1 && y0<=y1) break;
    far*=2;
  }
  for(let i=0;i<24;i++){
    const mid=(near+far)/2;
    const {x0,x1,y0,y1}=interval(mid);
    if(x0<=x1 && y0<=y1) far=mid;
    else near=mid;
  }
  const {x0,x1,y0,y1}=interval(far+.20);
  const aim=target.add(right.scale((x0+x1)/2)).addInPlace(up.scale((y0+y1)/2));
  camera.position.copyFrom(aim.add(back.scale(far+.20)));
  camera.setTarget(aim);
}
