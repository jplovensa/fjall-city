import { visitStarts } from "./visit-starts.js";

const mark = (name, action, view, extra = {}) => ({ name, action, view, ...extra });
const option = (label, result, points, next) => ({ label, result, points, next });

export const buildingJobs = [
  {
    id: "opening-call", site: "hall", title: "Before the Doors Open", place: "Fjäll Hall", target: 70,
    brief: "The first design tour is about to arrive. Check the solar courtyard and arrange a clear route for the group.",
    start: 0,
    steps: [
      mark("Courtyard entrance", "Collect the opening checklist", 1),
      mark("Under the solar canopy", "Check the shaded meeting area", 1, { feet: [-12, 6.42, -2] }),
      mark("Guest arrival", "Send the first tour group", 0, { question: "The courtyard is filling up. Where should the group wait before they enter?", options: [
        option("Meet them under the canopy", "The courtyard host confirms a shaded area clear of the main aisle.", 20),
        option("Hold the group at the entrance", "The tour can still start, but the host will need to stagger arrivals.", 5),
      ] }),
    ],
  },
  {
    id: "snag-list", site: "shelter", title: "The Last Snag", place: "Shelter of Sky", target: 95,
    brief: "The owner is early. Walk the villa and decide how to handle a finish sample that arrived in the wrong shade.",
    start: 0,
    steps: [
      mark("Living and dining", "Log the lighting check", 1),
      mark("Kitchen", "Compare the finish sample", 2, { feet: [-26.35, 8.22, 60.82], question: "The sample is close, but it differs from the approved finish. The owner is already on the way.", options: [
        option("Flag it and show the approved sample", "The handover stays on schedule. The finish goes on the snag list with a clear owner.", 20, 3),
        option("Request a fresh sample before sign-off", "The owner accepts the delay. Bring the corrected brief to the bedroom checkpoint.", 12, 2),
      ] }),
      mark("Bedroom approach", "Attach the corrected brief", 3),
      mark("Terrace", "Send the snag list to the host", 0),
    ],
  },
  {
    id: "after-the-glass", site: "veil", title: "A Room With a Veil", place: "Veil of Light", target: 65,
    brief: "A client wants daylight and privacy during dinner. Walk the approach and test a screen setting from inside the villa.",
    start: 0,
    steps: [
      mark("Entry screen", "Check the view in from the approach", 1, { feet: [18.18, 7.24, 71.45] }),
      mark("Living room", "Review the privacy settings", 2, { question: "What setting meets the brief while the room is lit from inside?", options: [
        option("Close the street-facing screen and keep the courtyard side open", "The street-facing view is screened while the room still faces the courtyard.", 20),
        option("Open both screens", "The room has a good outlook. The client asks for another privacy check.", 5),
      ] }),
      mark("Dining side", "Log the evening setting", 3, { feet: [18.17, 7.256, 67.02] }),
    ],
  },
  {
    id: "forest-arrivals", site: "forest", title: "The Guests Are Early", place: "Forest Sanctuary", target: 110,
    brief: "A guest party is ahead of schedule. Check the woodland route, courtyard and lodge before you announce where the group should wait.",
    start: 0,
    steps: [
      mark("Pool courtyard", "Check the dry route around the pool", 1),
      mark("Lodge", "Confirm the lounge is ready", 2),
      mark("Kitchen pavilion", "Check with the host", 3, { question: "One suite is still being prepared. Where should the host receive the group?", options: [
        option("Receive everyone in the lodge", "The group has somewhere to sit while the suite is prepared.", 20),
        option("Ask them to wait on the walkway", "The host can do it, but the decks and circulation will be busier.", 5),
      ] }),
      mark("Woodland arrival", "Send the guest route", 0),
    ],
  },
  {
    id: "estate-handover", site: "solara", zone: "estate", title: "One More Walkthrough", place: "Solara Tide · Family estate", target: 85,
    brief: "The family arrives at the coast before the dinner setup is finished. Walk the reception level and get the estate ready to hand over.",
    start: 4,
    steps: [
      mark("Great room", "Collect the host’s checklist", 1),
      mark("Estate kitchen", "Confirm the dinner setup", 2, { question: "The terrace is being set for dinner. Where should the arrival briefing happen?", options: [
        option("Brief the family in the great room", "The family can settle in and the terrace team can finish the setup.", 20),
        option("Take everyone straight to the terrace", "The family gets the view first, but some of the setup has to wait.", 5),
      ] }),
      mark("Pool terrace", "Close the family handover", 4),
    ],
  },
  {
    id: "waterfront-check-in", site: "solara", zone: "waterfront", title: "Late Check-In", place: "Solara Tide · One bedroom", target: 75, deadline: 145,
    brief: "The last guests arrive after dark. Prepare the one-bedroom villa so they can find their way in and settle quickly.",
    start: 5,
    steps: [
      mark("Living room", "Check the guest arrival lighting", 6),
      mark("Bedroom", "Check the bedside controls", 7, { question: "The guests asked for a dark bedroom. What do you leave on for the arrival?", options: [
        option("Keep the entry lights on and leave the bedroom dimmed", "The guests can find the room and keep the sleep area quiet.", 20),
        option("Leave every room fully lit", "The villa is easy to navigate, but the bedroom setting needs another adjustment.", 5),
      ] }),
      mark("Villa entry", "Release the late check-in", 5),
    ],
  },
  {
    id: "two-keys", site: "solara", zone: "suites", title: "Two Keys, One Deadline", place: "Solara Tide · Two bedrooms", target: 110, deadline: 195,
    brief: "Two guests arrive separately. Collect the suite assignments and verify both rooms before sending the access instructions.",
    start: 8,
    steps: [
      mark("Living room", "Collect the guest assignments", 9),
      mark("First suite", "Check the first room and tag its key", 10),
      mark("Second suite", "Check the second room and tag its key", 11, { question: "The first guest arrives before the second. What access do you send?", options: [
        option("Send each guest their own suite details", "Both guests can check in independently without mixing up the rooms.", 20),
        option("Send the same room instructions to both", "The host has to intervene to correct the key assignments.", 5),
      ] }),
      mark("Villa entry", "Release the guest instructions", 8),
    ],
  },
  {
    id: "first-panel", site: "factory", title: "The First GX-100", place: "Fjäll Group EPS Factory", target: 135,
    brief: "A sample panel is due for a client. Review the production line and the assembly joint before releasing the demonstration batch.",
    start: 0,
    steps: [
      mark("Production floor", "Run the production simulation", 1, { demo: "production" }),
      mark("Material bench", "Read the GX-100 cutaway", 2, { question: "What goes on either side of the EPS core in the demonstration layup?", options: [
        option("Fibreglass reinforcement and Kalci board facings bonded with PU adhesive", "The build-up matches the GX-100 exhibit.", 20),
        option("A second EPS board and a surface coating", "The material host flags the missing reinforcement and facings.", 5),
      ] }),
      mark("Assembly bay", "Run the assembly demonstration", 3, { demo: "assembly" }),
      mark("Dispatch point", "Release the demonstration batch", 0),
    ],
  },
  {
    id: "coordination", site: "studio", title: "Revision Before Release", place: "GreenShift Studio", target: 65,
    brief: "Two model revisions are about to go to production. Find the design brief, compare it with the prototype and issue one coordinated revision.",
    start: 0,
    steps: [
      mark("Digital workstation", "Collect the latest design brief", 1),
      mark("Prototype gallery", "Compare the model with the prototype", 2, { question: "The prototype and export show different panel openings. Which file goes to production?", options: [
        option("Hold both and issue one coordinated revision", "The studio publishes a single checked revision before the factory starts.", 20),
        option("Send the most recent export immediately", "Production is queued, but the opening discrepancy still needs a correction.", 5),
      ] }),
      mark("Studio entry", "Send the revision notice", 0),
    ],
  },
  {
    id: "shift-change", site: "workers", title: "Between Shifts", place: "Workers’ Shelter", target: 60,
    brief: "The line crew is about to change shifts. Check the shelter and hand the incoming lead a short readiness report.",
    start: 0,
    steps: [
      mark("Break area", "Check the seating and circulation", 1),
      mark("Water and lockers", "Check the water point and locker access", 2, { question: "A delivery is occupying the way to the water point. What should the shift lead do first?", options: [
        option("Clear and reopen the access route", "The incoming crew can reach the water point and lockers.", 20),
        option("Ask the crew to wait for a later delivery window", "The delivery can continue, but the incoming shift loses access during the break.", 5),
      ] }),
      mark("Shelter entry", "Hand over to the next shift", 0),
    ],
  },
  {
    id: "the-handover", site: "office", title: "The Handover", place: "Fjäll Group Office", target: 95,
    brief: "The client is already at reception and one panel delivery has slipped. Gather the facts and agree what the team can hand over today.",
    start: 1,
    steps: [
      mark("Open office", "Get the updated delivery status", 6),
      mark("Materials studio", "Check the available sample", 3),
      mark("Meeting room", "Give the client a handover plan", 5, { question: "The finished panels are a day late. The client still needs to inspect the completed rooms today.", options: [
        option("Hand over the ready rooms and agree a written delivery update", "The client can inspect today. The deferred items and next update are documented.", 20, 4),
        option("Reschedule the full handover with the client’s agreement", "The team avoids a split handover. The client loses today’s inspection slot. Confirm the replacement date before notifying reception.", 12, 3),
      ] }),
      mark("Director’s room", "Confirm a replacement handover date", 4),
      mark("Reception", "Send the agreed handover record", 1),
    ],
  },
].map(job => ({
  ...job,
  spawn: visitStarts[job.site][job.start],
  steps: job.steps.map(step => {
    const start = visitStarts[job.site][step.view];
    return { ...step, feet: step.feet ?? start.feet, zone: start.zone };
  }),
}));
