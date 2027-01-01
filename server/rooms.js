import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { WebSocket, WebSocketServer } from "ws";

const port = Number(process.env.PORT || 8787);
const origins = new Set((process.env.ALLOWED_ORIGINS ||
  "https://jplovensa.github.io,http://localhost:5173,http://127.0.0.1:5173").split(",").map(s=>s.trim()));
const rooms = new Map();
const wss = new WebSocketServer({noServer:true,maxPayload:768,perMessageDeflate:false});
const actions = new Set(["horn","wave","convoy"]);
const destinations = new Set(["hall","factory","harbor","solara","forest","veil"]);

const http = createServer((request,response) => {
  response.writeHead(request.url==="/health" ? 200 : 404,{"Content-Type":"text/plain; charset=utf-8"});
  response.end(request.url==="/health" ? "Fjäll City rooms online" : "Not found");
});

function reject(socket,code) {
  socket.end("HTTP/1.1 "+code+"\r\nConnection: close\r\nContent-Length: 0\r\n\r\n");
}

http.on("upgrade",(request,socket,head)=>{
  const path = (request.url || "").split("?")[0];
  const match = /^\/room\/([A-Z0-9]{3,12})$/.exec(path);
  if (!match || !origins.has(request.headers.origin)) return reject(socket,"403 Forbidden");
  const name = match[1];
  if (!rooms.has(name) && rooms.size>=128) return reject(socket,"503 Service Unavailable");
  if (rooms.get(name)?.size>=12) return reject(socket,"503 Service Unavailable");
  wss.handleUpgrade(request,socket,head,ws=>wss.emit("connection",ws,name));
});

function send(ws,message) {
  if (ws.readyState===WebSocket.OPEN && ws.bufferedAmount<32768) ws.send(message);
}

function broadcast(room,payload) {
  const message=JSON.stringify(payload);
  for (const [ws,driver] of room) if (driver.name) send(ws,message);
}

function snapshot(room) {
  return [...room.values()].filter(driver=>driver.name && driver.pose).map(({id,name,pose})=>({id,name,...pose}));
}

function validPose(msg) {
  return (msg.vehicle==="gt" || msg.vehicle==="touring")
    && Number.isFinite(msg.x) && Math.abs(msg.x)<280
    && Number.isFinite(msg.z) && Math.abs(msg.z)<260
    && Number.isFinite(msg.y) && msg.y>-5 && msg.y<50
    && Number.isFinite(msg.yaw) && Math.abs(msg.yaw)<3.2
    && Number.isFinite(msg.speed) && Math.abs(msg.speed)<35
    && Number.isFinite(msg.steer) && Math.abs(msg.steer)<=1.01;
}

wss.on("connection",(ws,name)=>{
  const room=rooms.get(name) ?? new Map();
  rooms.set(name,room);
  const driver={id:randomUUID(),alive:true,lastPose:0,lastAction:0};
  room.set(ws,driver);
  const timeout=setTimeout(()=>{if(!driver.name)ws.close(1008,"Join the room first");},6000);
  ws.on("pong",()=>{driver.alive=true;});
  ws.on("error",()=>ws.terminate());
  ws.on("close",()=>{
    clearTimeout(timeout);
    room.delete(ws);
    if (!room.size) rooms.delete(name);
    else if (driver.name) broadcast(room,{type:"left",id:driver.id});
  });
  ws.on("message",(data,binary)=>{
    if (binary) return;
    let msg;
    try { msg=JSON.parse(data.toString()); } catch { return; }
    if (!msg || typeof msg!=="object") return;
    const now=Date.now();
    if (!driver.name) {
      if (msg.type!=="join") return;
      const nickname=typeof msg.name==="string" ? msg.name.trim().replace(/[^\p{L}\p{N} _-]/gu,"").slice(0,20) : "";
      driver.name=nickname || "Driver "+driver.id.slice(0,4).toUpperCase();
      clearTimeout(timeout);
      send(ws,JSON.stringify({type:"welcome",id:driver.id,room:name,players:snapshot(room)}));
      return;
    }
    if (msg.type==="pose") {
      if (now-driver.lastPose<66 || !validPose(msg)) return;
      const {x,y,z,yaw,speed,steer,vehicle}=msg;
      driver.pose={x,y,z,yaw,speed,steer,vehicle};
      driver.lastPose=now;
    } else if (msg.type==="interaction" && driver.pose && actions.has(msg.action) && now-driver.lastAction>1700) {
      if (msg.action==="convoy" && !destinations.has(msg.destination)) return;
      driver.lastAction=now;
      broadcast(room,{type:"interaction",id:driver.id,name:driver.name,action:msg.action,destination:msg.action==="convoy"?msg.destination:undefined});
    }
  });
});

setInterval(()=>{
  for (const room of rooms.values()) broadcast(room,{type:"players",players:snapshot(room)});
},110).unref();

setInterval(()=>{
  for (const room of rooms.values()) for (const [ws,driver] of room) {
    if (!driver.alive) ws.terminate();
    else {
      driver.alive=false;
      ws.ping();
    }
  }
},20000).unref();

http.listen(port,"0.0.0.0",()=>console.log("Fjäll City rooms listening on "+port));
