import { ribbonPierView } from "./harbor-sites.js";
import { ribbonOverlooks } from "./ribbon-walk.js";
import { ribbonEstatePlans } from "./ribbon-estate-plans.js";

// The source model keeps its metre scale, authored coast and residence spacing.
export const coastalOrigin = [20,0,-410];
export const coastalPoint = ([x,y,z]) => [x+coastalOrigin[0],y+coastalOrigin[1],z+coastalOrigin[2]];
const [west,,north]=coastalPoint([-185,0,-119]);
const [east,,south]=coastalPoint([116,0,134]);
export const coastalBounds = [west,north,east,south];

const views = [
  {label:"Bay approach",desktopOffset:.10,eye:[140,12.4,139],target:[-4,15,-12],fov:.83,portraitFov:1.22,portraitDistance:1.28,feet:[60,2.82,56],
    description:"The white ribbon façades greet the ferry, with limestone terraces and villas stepping up the headland behind them."},
  {label:"Estate aerial",desktopOffset:.13,eye:[48,62,178],target:[7,12,-9],feet:[60,2.82,56]},
  {label:"Arrival court",eye:[46,8,61],target:[58,5,46],feet:[80,3.07,60]},
  {label:"Seafront elevation",eye:[107,35,-128],target:[8,11,-16],feet:[50,2.48,49]},
];

export const coastalViews = [
  ...views.map(({eye,target,feet,...view})=>({
    ...view, group:"waterfront",eye:coastalPoint(eye),target:coastalPoint(target),feet:coastalPoint(feet),
  })),
  {...ribbonPierView,group:"waterfront"},
  ...ribbonOverlooks.map(({deck,open,...view})=>({...view,group:"waterfront"})),
  ...ribbonEstatePlans.flatMap(({id,title,level,description,views})=>views.map(({label,eye,target})=>({
    group:id,title,interior:true,label,description,
    eye:[eye[0],level+1.63,eye[1]],target:[target[0],level+1.12,target[1]],feet:[eye[0],level,eye[1]],
    fov:.89,portraitFov:label==="Bathroom"||label==="Bedroom"?1.19:1.11,
  }))),
];
