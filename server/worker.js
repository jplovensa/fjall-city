import { DurableObject } from "cloudflare:workers";
import { actions, destinations, driverName, validPose } from "./room-protocol.js";

const roomPath = /^\/room\/([A-Z0-9]{3,12})$/;
const maxDrivers = 12;
const joinTimeout = 6000;
const maxMessageBytes = 768;
const encoder = new TextEncoder();

export default {
  fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === "/health") return new Response("Fjäll City rooms online");
    const room = roomPath.exec(pathname)?.[1];
    if (!room) return new Response("Not found", { status: 404 });
    if (!env.ALLOWED_ORIGINS.split(",").includes(request.headers.get("Origin"))) {
      return new Response("Forbidden", { status: 403 });
    }
    if (request.headers.get("Upgrade")?.toLowerCase() !== "websocket") {
      return new Response("WebSocket required", { status: 426 });
    }
    return env.ROOMS.getByName(room).fetch(request);
  },
};

export class StreetRoom extends DurableObject {
  fetch(request) {
    const now = Date.now();
    const sockets = this.ctx.getWebSockets().filter(socket => {
      const driver = socket.deserializeAttachment();
      if (socket.readyState !== WebSocket.OPEN) return false;
      if (driver.name || now <= driver.joinBy) return true;
      socket.close(1008, "Join the room first");
      return false;
    });
    if (sockets.length >= maxDrivers) return new Response("Room is full", { status: 503 });

    const { 0: client, 1: server } = new WebSocketPair();
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({
      id: crypto.randomUUID(),
      room: roomPath.exec(new URL(request.url).pathname)[1],
      joinBy: now + joinTimeout,
      lastPose: 0,
      lastAction: 0,
    });
    return new Response(null, { status: 101, webSocket: client });
  }

  webSocketMessage(socket, data) {
    if (typeof data !== "string") return;
    if (data.length > maxMessageBytes || encoder.encode(data).length > maxMessageBytes) {
      socket.close(1009, "Message too large");
      return;
    }
    let message;
    try { message = JSON.parse(data); } catch { return; }
    if (!message || typeof message !== "object") return;

    const driver = socket.deserializeAttachment();
    const now = Date.now();
    if (!driver.name) {
      if (now > driver.joinBy) {
        socket.close(1008, "Join the room first");
        return;
      }
      if (message.type !== "join") return;
      driver.name = driverName(message.name, driver.id);
      socket.serializeAttachment(driver);
      socket.send(JSON.stringify({
        type: "welcome", id: driver.id, room: driver.room, players: this.players(),
      }));
      return;
    }

    if (message.type === "pose") {
      if (now - driver.lastPose < 100 || !validPose(message)) return;
      const { x, y, z, yaw, speed, steer, vehicle } = message;
      driver.pose = { x, y, z, yaw, speed, steer, vehicle };
      driver.lastPose = now;
      socket.serializeAttachment(driver);
      this.broadcast({ type: "players", players: this.players() }, socket);
    } else if (message.type === "interaction" && driver.pose && actions.has(message.action)
        && now - driver.lastAction > 1700) {
      if (message.action === "convoy" && !destinations.has(message.destination)) return;
      driver.lastAction = now;
      socket.serializeAttachment(driver);
      this.broadcast({
        type: "interaction", id: driver.id, name: driver.name, action: message.action,
        destination: message.action === "convoy" ? message.destination : undefined,
      }, socket);
    }
  }

  webSocketClose(socket) {
    const driver = socket.deserializeAttachment();
    if (driver?.name) this.broadcast({ type: "left", id: driver.id }, socket);
  }

  webSocketError(socket) {
    socket.close(1011, "Connection lost");
  }

  players() {
    return this.ctx.getWebSockets()
      .filter(socket => socket.readyState === WebSocket.OPEN)
      .map(socket => socket.deserializeAttachment())
      .filter(driver => driver.name && driver.pose)
      .map(({ id, name, pose }) => ({ id, name, ...pose }));
  }

  broadcast(payload, sender) {
    const message = JSON.stringify(payload);
    for (const socket of this.ctx.getWebSockets()) {
      if (socket !== sender && socket.readyState === WebSocket.OPEN
          && socket.deserializeAttachment().name) socket.send(message);
    }
  }
}
