import { materialLab } from "./materials-lab-site.js";

const labPoint = point => point.map((value,index)=>value+materialLab.origin[index]);

const person = (id, name, role, model, point, yaw, look, topics, exhibit) => ({
  id, name, role, model, point: labPoint(point), yaw, look, topics, exhibit,
});

export const labHosts = [
  person("roof-guide", "Nara", "Roofing guide", "maya", [-7.65,0,-2.02], .58, 2, [
    ["What am I looking at?", "The roof cutaway leaves the woven fibreglass visible at the edge of the liquid-rubber membrane. The shingle display shows a separate RoR finish option."],
    ["What should I bring to a design review?", "Bring the roof shape you want and any references for its finished appearance. We can discuss the roof form, visible edges and where drainage needs to be coordinated."],
  ], "ror"),
  person("composite-guide", "Arman", "Materials guide", "jordan", [7.65,0,-2.08], -.58, 0, [
    ["How is BEMMELS made?", "Continuous basalt fibre is braided on a jig and consolidated into an open composite profile. The next exhibit stage shows the finished profile beside an illustrative panel interface."],
    ["Where could it fit in my build?", "We can look at the interfaces your project needs first. The selected profile and its connections depend on the design for that particular build."],
  ], "bemmels"),
  person("customer-host", "Sari", "Project host", "harper", [-2.62,0,-4.54], .58, 2, [
    ["How do I start a visit?", "Begin at the RoR bench on your left or cross the aisle to the BEMMELS bench. The guides can open the close-up exhibits for you."],
    ["How do I share a material with my team?", "Open the material exhibit and use Copy exhibit link. The link takes your team directly to that exhibit."],
  ]),
  person("visiting-designer", "Leo", "Visiting designer", "sam", [7.52,0,3.75], -.86, 1, [
    ["What are you looking at?", "I’m comparing how an open structural profile reads beside a closed wall panel. The cutaway makes both edges easier to see."],
  ], "bemmels"),
];

export const labWalkers = [
  { model: "jordan", point: labPoint([-3.28,0,-4.85]), to: labPoint([7.0,0,-4.85]), look: 1 },
  { model: "maya", point: labPoint([-7.8,0,3.80]), to: labPoint([3.1,0,3.80]), look: 0 },
];
