import { ribbonPierView } from "./harbor-sites.js";
import { ribbonOverlooks } from "./ribbon-walk.js";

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
  {label:"West residence",eye:[-55.85,16.43,-38.5],target:[-57.91,15.47,-42.78],feet:[-55.85,14.75,-38.5],fov:.88},
  {label:"Cliff suites",eye:[32,5.82,-26],target:[24.24,5.17,-22.49],feet:[32,4.15,-26],fov:.85,
    description:"A reading lounge beside the limestone garden cut, with the stair open to the rooms beyond."},
  {label:"Main house",eye:[18,8.65,5],target:[21.95,8.00,12.9],feet:[18,7,5],fov:.91},
  {label:"Arrival wing",eye:[55.82,4.47,39.42],target:[60.40,3.94,36.92],feet:[55.82,2.8,39.42],fov:.87},
];

export const coastalViews = [...views.map(({eye,target,feet,...view})=>({
  ...view, eye:coastalPoint(eye), target:coastalPoint(target), feet:coastalPoint(feet),
})),ribbonPierView,...ribbonOverlooks.map(({deck,open,...view})=>view)];
