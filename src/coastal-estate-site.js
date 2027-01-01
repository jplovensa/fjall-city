import { ribbonPierView } from "./harbor-sites.js";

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
  {label:"West residence",eye:[-55.85,16.43,-38.5],target:[-58,15.46,-43],feet:[-55.85,14.75,-38.5]},
  {label:"Cliff suites",eye:[32,5.82,-26],target:[25,5.6,-31],feet:[32,4.15,-26]},
  {label:"Main house",eye:[18,8.65,5],target:[26,8.5,1],feet:[18,7,5]},
  {label:"Arrival wing",eye:[49,4.47,39],target:[55,4.38,32],feet:[49,2.8,39]},
];

export const coastalViews = [...views.map(({eye,target,feet,...view})=>({
  ...view, eye:coastalPoint(eye), target:coastalPoint(target), feet:coastalPoint(feet),
})),ribbonPierView];
