export const actions = new Set(["horn","wave","convoy"]);
export const destinations = new Set(["hall","factory","harbor","solara","forest","veil"]);

export function driverName(value,id) {
  const nickname=typeof value==="string" ? value.trim().replace(/[^\p{L}\p{N} _-]/gu,"").slice(0,20) : "";
  return nickname || "Driver "+id.slice(0,4).toUpperCase();
}

export function validPose(msg) {
  return (msg.vehicle==="gt" || msg.vehicle==="touring")
    && Number.isFinite(msg.x) && Math.abs(msg.x)<280
    && Number.isFinite(msg.z) && Math.abs(msg.z)<260
    && Number.isFinite(msg.y) && msg.y>-5 && msg.y<50
    && Number.isFinite(msg.yaw) && Math.abs(msg.yaw)<3.2
    && Number.isFinite(msg.speed) && Math.abs(msg.speed)<35
    && Number.isFinite(msg.steer) && Math.abs(msg.steer)<=1.01;
}
