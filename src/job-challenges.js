// A job can run an action at a checkpoint or carry an item between checkpoints.
export const jobChallenges = {
  "opening-call": {
    1: { type: "aim", title: "Frame the solar canopy", subjects: [[-6, 9.9, -5], [2, 10.4, -3]], hold: .65 },
  },
  "snag-list": {
    0: { type: "pickup", label: "Finish sample" },
  },
  "after-the-glass": {
    0: { type: "aim", title: "Check two sightlines", subjects: [[18.05, 8.65, 70.3], [17.38, 8.56, 71.06]], hold: .66 },
  },
  "forest-arrivals": {
    1: { type: "pickup", label: "Welcome tray" },
  },
  "estate-handover": {
    1: { type: "align", title: "Align the demonstration panel", target: 37, tolerance: 4 },
  },
  "waterfront-check-in": {
    1: { type: "aim", title: "Check the bedside sightline", hold: .8 },
  },
  "two-keys": {
    0: { type: "issue", title: "Collect the guest keycards" },
    1: { type: "card", title: "Test the first suite’s lock", suite: 0 },
    2: { type: "card", title: "Test the second suite’s lock", suite: 1 },
  },
  "first-panel": {
    0: { type: "pulse", title: "Calibrate the virtual production station", hits: 3, period: 1.65, window: [.53, .72] },
    2: { type: "align", title: "Seat the GX-100 sample in its jig", target: 62, tolerance: 3 },
  },
  "coordination": {
    1: { type: "align", title: "Match the prototype to its reference", target: 72, tolerance: 4 },
  },
  "shift-change": {
    1: { type: "pickup", label: "Crew supply case" },
  },
  "the-handover": {
    1: { type: "pickup", label: "Client sample case" },
  },
};
