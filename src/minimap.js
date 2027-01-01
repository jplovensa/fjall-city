import { factoryPaving } from "./factory-site.js";

export class Minimap {
  constructor(canvas, roads, route) {
    this.route = route;
    this.canvas = canvas;
    this.context = canvas.getContext("2d");
    this.background = document.createElement("canvas");
    this.background.width = canvas.width;
    this.background.height = canvas.height;
    const ctx = this.background.getContext("2d");
    ctx.fillStyle = "#1b3029";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#33453c";
    for (let i = 0; i < canvas.width; i += 24) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, canvas.height);
      ctx.stroke();
    }
    for (let i = 0; i < canvas.height; i += 24) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(canvas.width, i);
      ctx.stroke();
    }
    const shore = [[-257, 148], [-180, 148], [-94, 154], [-10, 171], [86, 179], [148, 164], [240, 143], [260, 215], [-257, 215]];
    ctx.beginPath();
    shore.forEach(([x, y]) => ctx.lineTo(...this.project(x, y)));
    ctx.fillStyle = "#203e45";
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(...this.project(2, 82), 19, 35, -.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#718479";
    for (const road of Object.values(roads)) {
      for (let i = 0; i < road.length; i += 3) {
        ctx.beginPath();
        for (let j = i; j < i + 3; j++) ctx.lineTo(...this.project(...road[j]));
        ctx.fill();
      }
    }
    for (const area of factoryPaving) {
      ctx.beginPath();
      for (const [x, , z] of area.corners) ctx.lineTo(...this.project(x, -z));
      ctx.fill();
    }
    ctx.font = "9px system-ui";
    ctx.fillStyle = "#d9e2d2";
    for (const [x, y, name] of [[-17, 0, "City Hall"], [-24, 157, "Fjäll Harbor"], [10, 62, "Hybrid Bridge"], [151, 78, "Solara Tide"], [63, -174, "EPS factory"], [75, -202, "Materials Lab"], [-212, -91, "Forest"], [-204, 39, "Civic Quarter"]]) {
      ctx.fillText(name, ...this.project(x, y));
    }
  }

  project(x, y) {
    return [this.canvas.width * (x + 252) / 484, this.canvas.height * (177 - y) / 402];
  }

  draw(x, z, yaw, quest, street, places = []) {
    const ctx = this.context;
    ctx.drawImage(this.background, 0, 0);
    if (quest.current) {
      ctx.strokeStyle = "#d0ec9e70";
      ctx.lineWidth = 1.1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      const points = this.route.slice(quest.index).flat();
      ctx.moveTo(...this.project(...points[0]));
      for (const point of points) ctx.lineTo(...this.project(...point));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#d0ec9e";
      ctx.beginPath();
      ctx.arc(...this.project(...quest.current.point), 4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (street?.route.length) {
      ctx.beginPath();
      for (const point of street.route) ctx.lineTo(...this.project(...point));
      ctx.strokeStyle = "#101c18";
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.strokeStyle = "#e0c685";
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    for (const {point} of places) {
      ctx.fillStyle = "#dce8d7";
      ctx.beginPath();
      ctx.arc(...this.project(...point), 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    if (street?.destination) {
      ctx.fillStyle = "#e0c685";
      ctx.beginPath();
      ctx.arc(...this.project(...street.destination), 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.save();
    ctx.translate(...this.project(x, -z));
    ctx.rotate(Math.PI - yaw);
    ctx.fillStyle = "#fffaf1";
    ctx.strokeStyle = "#152520";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 5);
    ctx.lineTo(0, 2.8);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
