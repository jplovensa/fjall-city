export const missionSeconds = 145;
export const spawn = [183, -181];
export const steps = [
  { point: [120, -109], district: "Arrival Boulevard" },
  { point: [60, -54], district: "East Market" },
  { point: [38, -22], district: "Fjäll Hall", title: "Collect the commissioning kit", interact: true },
  { point: [56, 10], district: "Lagoon Park" },
  { point: [64, 48], district: "Lagoon Park" },
  { point: [42, 80], district: "Harbour Bend" },
  { point: [63, 105], district: "Harbour Bend" },
  { point: [120, 113], district: "Solara Tide" },
  { point: [178, 107], district: "Solara Tide" },
  { point: [206, 91], district: "Solara Tide", title: "Deliver the commissioning kit", interact: true },
];

export class SolarRun {
  reset(active) {
    this.active = active;
    this.index = 0;
    this.remaining = missionSeconds;
    this.status = "running";
  }

  get current() { return this.active && this.status === "running" ? steps[this.index] : null; }

  distance(x, z) {
    const p = this.current?.point;
    return p ? Math.hypot(x - p[0], z + p[1]) : Infinity;
  }

  update(dt, x, z, driving) {
    if (!this.current) return;
    this.remaining = Math.max(0, this.remaining - dt);
    if (!this.remaining) this.status = "failed";
    else if (driving && !this.current.interact && this.distance(x, z) < 8) this.index++;
  }

  interact(x, z, speed) {
    if (!this.current?.interact || Math.abs(speed) > 2 || this.distance(x, z) > 7) return false;
    this.index++;
    if (this.index === steps.length) this.status = "complete";
    return true;
  }
}
