import { addVehicleDent } from "./vehicle-dents.js";
import { Matrix, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { assetRoot } from "./render-materials.js";
import { streetPlaces } from "./street-route.js";

const configured = import.meta.env.VITE_FJALL_ROOM_URL;
const local = ["127.0.0.1","localhost"].includes(location.hostname);
let endpoint;
async function roomEndpoint() {
  if (configured) return configured;
  if (import.meta.env.DEV && local) return "ws://"+location.hostname+":8787";
  endpoint ??= fetch(assetRoot+"street-rooms.json",{cache:"no-cache"}).then(async response=>
    response.ok ? (await response.json()).endpoint : "").catch(()=> "");
  return endpoint;
}
const ident = value => /^[A-Z0-9]{3,12}$/.test(value);
const wrap = angle => Math.atan2(Math.sin(angle),Math.cos(angle));
const rounded = value => Math.round(value*100)/100;

export function makeMultiplayer(ui, world, content, stopInput, street, cityAudio, stageArrival) {
  const peers = new Map();
  const dialog=ui["street-room"];
  const form=ui["street-room-form"];
  const code=ui["street-code"];
  const status=ui["street-room-status"];
  const layer=ui["street-peer-labels"];
  const identity=Matrix.Identity(), screen=new Vector3(), position=new Vector3();
  let socket, self, room, lastPose, localVehicle, last=0, interactionTime=0, retry=0, timeout=0, attempt=0, follow, reconnect=false;

  function connected() { return socket?.readyState===WebSocket.OPEN && Boolean(self); }

  function forget(id) {
    const driver=peers.get(id);
    driver?.car?.dispose();
    driver?.label?.remove();
    peers.delete(id);
  }

  function renderStatus(text) {
    status.textContent=text;
    const active=connected();
    ui["street-join"].hidden=active;
    ui["street-join"].disabled=Boolean(socket) && !active;
    ui["street-new-room"].hidden=Boolean(socket);
    ui["street-invite"].hidden=!active;
    ui["street-leave"].hidden=!socket && !reconnect;
    ui["street-name"].disabled=Boolean(socket) || reconnect;
    code.disabled=Boolean(socket) || reconnect;
    ui["street-interactions"].hidden=!active;
    ui["street-online"].textContent=active?"Room "+room:"Multiplayer";
  }

  function playerCount() {
    const count=peers.size+1;
    const value=count+" "+(count===1?"driver":"drivers")+" · "+room;
    if (ui["street-player-count"].textContent!==value) ui["street-player-count"].textContent=value;
  }

  function receivePlayers(players) {
    const present=new Set();
    for (const state of players) {
      if (state.id===self) continue;
      present.add(state.id);
      const driver=peers.get(state.id);
      if (driver) {
        if (driver.dents && (state.vehicle!==driver.state.vehicle ||
            Math.hypot(state.x-driver.state.x,state.z-driver.state.z)>13)) {
          driver.dents.clear();
          driver.car?.vehicleBody?.apply(driver.dents);
        }
        driver.state=state;
      }
      else peers.set(state.id,{state});
    }
    for (const id of peers.keys()) if (!present.has(id)) forget(id);
    playerCount();
  }

  function promptInteraction(message) {
    const peer=peers.get(message.id);
    const distance=peer?.near ?? Infinity;
    if (message.action==="horn" && distance>58) return;
    if (message.action==="horn") {
      const camera = world.camera;
      const right = camera.getDirection(Vector3.Right());
      const state = peer.state;
      const dx = state.x - camera.position.x, dz = state.z - camera.position.z;
      const pan = (dx * right.x + dz * right.z) / Math.max(1, distance);
      cityAudio.cue(state.vehicle, { volume: .7 * (1 - distance / 64), pan });
    }
    if (peer) {
      peer.reaction = message.action === "horn" ? "Honk" : message.action === "wave" ? "Wave" : "Convoy";
      peer.reactionUntil = performance.now() + 1800;
    }
    if (message.action==="convoy") {
      const place=streetPlaces.find(place=>place.id===message.destination);
      if (!place) return;
      follow=place.id;
      ui["street-event"].textContent=message.name+" is heading to "+place.name+".";
      ui["street-follow"].hidden=false;
    } else {
      ui["street-event"].textContent=message.name+(message.action==="wave"?" waved.":" honked nearby.");
    }
  }

  function stop(message="") {
    clearTimeout(retry);
    clearTimeout(timeout);
    reconnect=false;
    attempt++;
    const previous=socket;
    socket=undefined;
    self=undefined;
    previous?.close();
    for (const id of peers.keys()) forget(id);
    ui["street-event"].textContent="";
    ui["street-follow"].hidden=true;
    ui["street-invite-link"].hidden=true;
    follow=undefined;
    renderStatus(message);
  }

  function connect(nickname, key, origin) {
    if (!origin) {
      renderStatus("Shared rooms are waiting for the multiplayer server.");
      return;
    }
    let url;
    try {
      url=new URL("/room/"+key,origin);
      if (url.protocol!=="wss:" && !(url.protocol==="ws:" && local && ["127.0.0.1","localhost"].includes(url.hostname))) throw Error("Invalid server");
    } catch {
      renderStatus("The multiplayer server address is unavailable.");
      return;
    }
    const current=++attempt;
    room=key;
    reconnect=true;
    let ws;
    try { ws=new WebSocket(url); }
    catch {stop("Couldn’t open the room.");return;}
    socket=ws;
    renderStatus("Joining "+key+"…");
    timeout=setTimeout(()=>{ if (current===attempt&&!self) ws.close(); },12000);
    ws.addEventListener("open",()=>{
      if (current===attempt) ws.send(JSON.stringify({type:"join",name:nickname}));
    });
    ws.addEventListener("message",event=>{
      if (current!==attempt) return;
      let message;
      try {message=JSON.parse(event.data);}catch{return;}
      if (message.type==="welcome") {
        clearTimeout(timeout);
        self=message.id;
        lastPose=undefined;
        stageArrival(message.players);
        receivePlayers(message.players);
        renderStatus("Connected to "+room+".");
        if (dialog.open) dialog.close();
      } else if (message.type==="players" && self) receivePlayers(message.players);
      else if (message.type==="left") { forget(message.id); playerCount(); }
      else if (message.type==="interaction" && message.id!==self) promptInteraction(message);
    });
    ws.addEventListener("close",()=>{
      if (current!==attempt) return;
      const wasInRoom=Boolean(self);
      clearTimeout(timeout);
      for (const id of peers.keys()) forget(id);
      socket=undefined;
      self=undefined;
      if (wasInRoom && reconnect) {
        renderStatus("Connection lost. Rejoining…");
        retry=setTimeout(()=>connect(nickname,key,origin),1800);
      } else stop("Couldn’t connect. The room may be full or temporarily unavailable.");
    });
  }

  function open(roomCode) {
    if (roomCode && ident(roomCode)) code.value=roomCode;
    if (dialog.open) return;
    if (!connected()) roomEndpoint().then(url=>{
      if (!url && dialog.open) renderStatus("Shared rooms are waiting for the multiplayer server.");
    });
    stopInput();
    dialog.showModal();
  }

  function action(action, localSound=true) {
    if (!connected()) return;
    const now=performance.now();
    if (now-interactionTime<1750 && interactionTime) return;
    const destination=action==="convoy"?street.destination:undefined;
    if (action==="convoy" && !destination) return;
    interactionTime=now;
    socket.send(JSON.stringify({type:"interaction",action,destination}));
    if (action==="horn" && localSound) cityAudio.cue(localVehicle ?? "gt");
    ui["street-event"].textContent=action==="horn"?"You honked.":action==="wave"?"You waved.":"Route shared with the room.";
  }

  form.addEventListener("submit",async event=>{
    event.preventDefault();
    if (socket || reconnect || ui["street-join"].disabled) return;
    const roomCode=code.value.trim().toUpperCase();
    if (!ident(roomCode)) return;
    cityAudio.unlock();
    ui["street-join"].disabled=true;
    const current=attempt;
    const origin=await roomEndpoint();
    if (current!==attempt) return;
    connect(ui["street-name"].value,roomCode,origin);
  });
  ui["street-room-close"].addEventListener("click",()=>dialog.close());
  ui["street-new-room"].addEventListener("click",()=>{
    code.value=crypto.randomUUID().slice(0,8).toUpperCase();
  });
  ui["street-leave"].addEventListener("click",()=>stop("You left the room."));
  ui["street-invite"].addEventListener("click",async()=>{
    const link=new URL(location.pathname,location.origin);
    link.search=new URLSearchParams({drive:"street",room});
    try {
      await navigator.clipboard.writeText(link.href);
      renderStatus("Invite link copied.");
    } catch {
      const input=ui["street-invite-link"];
      input.value=link.href;
      input.hidden=false;
      input.select();
    }
  });
  ui["street-horn"].addEventListener("click",()=>action("horn"));
  ui["street-wave"].addEventListener("click",()=>action("wave"));
  ui["street-convoy"].addEventListener("click",()=>action("convoy"));
  ui["street-follow"].addEventListener("click",()=>{
    if (follow) street.follow(follow);
    ui["street-follow"].hidden=true;
  });

  return {
    open,
    stop() {
      stop();
      if (dialog.open) dialog.close();
    },
    horn() { action("horn", false); },
    collide(car, navigation) {
      for (const peer of peers.values()) {
        const rendered=peer.car;
        const state=peer.state;
        const position=rendered?.isEnabled() ? rendered.position : state;
        if (Math.abs(car.x-position.x)>4.6 || Math.abs(car.z-position.z)>4.6) continue;
        const pose=rendered?.isEnabled()
          ? {x:position.x,y:position.y-.08,z:position.z,yaw:rendered.rotation.y,speed:state.speed} : state;
        car.collide(pose,navigation,(hit,force)=>{
          const now=performance.now();
          if (force<=4.2 || now-(peer.lastDent??-Infinity)<500) return;
          peer.lastDent=now;
          peer.dents??=new Map();
          addVehicleDent(peer.dents,hit,force);
          rendered?.vehicleBody?.apply(peer.dents);
        });
      }
    },
    clearAt(x,z) {
      return [...peers.values()].every(({state})=>Math.hypot(x-state.x,z-state.z)>5.4);
    },
    get isOpen() { return dialog.open; },
    get connected() { return connected(); },
    frame(dt, car, vehicle) {
      if (!connected()) return;
      localVehicle=vehicle;
      const now=performance.now();
      if (now-last>=105 && socket.bufferedAmount<4096) {
        last=now;
        const {x,y,z,yaw,speed,steer}=car;
        const pose=JSON.stringify({type:"pose",vehicle,x:rounded(x),y:rounded(y),z:rounded(z),
          yaw:rounded(yaw),speed:rounded(speed),steer:rounded(steer)});
        if (pose!==lastPose) {
          socket.send(pose);
          lastPose=pose;
        }
      }
      ui["street-convoy"].hidden=!street.destination;
      const width=world.engine.getRenderWidth(),height=world.engine.getRenderHeight();
      const viewport=world.camera.viewport.toGlobal(width,height);
      const blend=1-Math.exp(-dt*9);
      const nearest=[...peers.values()].sort((a,b)=>
        Math.hypot(a.state.x-car.x,a.state.z-car.z)-Math.hypot(b.state.x-car.x,b.state.z-car.z));
      for (const [index,driver] of nearest.entries()) {
        const state=driver.state;
        driver.near=Math.hypot(state.x-car.x,state.z-car.z);
        const visible=driver.near<128 && index<(world.lowDetail?4:8);
        if (!visible) {
          driver.car?.setEnabled(false);
          if (driver.label) driver.label.hidden=true;
          continue;
        }
        if (!driver.car || driver.kind!==state.vehicle) {
          driver.car?.dispose();
          driver.car=content.makePeerCar(state.vehicle);
          if (driver.dents?.size) driver.car.vehicleBody?.apply(driver.dents);
          driver.car.position.set(state.x,state.y+.08,state.z);
          driver.car.rotation.y=state.yaw;
          driver.kind=state.vehicle;
          if (!driver.label) {
            driver.label=document.createElement("span");
            driver.label.textContent=state.name;
            layer.append(driver.label);
          }
        }
        driver.car.setEnabled(true);
        position.set(state.x,state.y+.08,state.z);
        const gap=Vector3.Distance(driver.car.position,position);
        Vector3.LerpToRef(driver.car.position,position,gap>18?1:blend,driver.car.position);
        driver.car.rotation.y+=wrap(state.yaw-driver.car.rotation.y)*blend;
        position.set(driver.car.position.x,driver.car.position.y+1.78,driver.car.position.z);
        Vector3.ProjectToRef(position,identity,world.scene.getTransformMatrix(),viewport,screen);
        driver.label.hidden=driver.near>66 || screen.z<=0 || screen.z>=1 || screen.x<0 || screen.x>width || screen.y<0 || screen.y>height;
        const reaction = now < driver.reactionUntil ? driver.reaction : "";
        if ((driver.label.dataset.reaction ?? "") !== reaction) driver.label.dataset.reaction = reaction;
        if (!driver.label.hidden) driver.label.style.transform=
          "translate("+screen.x/width*layer.clientWidth+"px,"+screen.y/height*layer.clientHeight+"px) translate(-50%,-100%)";
      }
    },
  };
}
