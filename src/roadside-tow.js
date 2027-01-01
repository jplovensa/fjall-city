import { architecturalModel } from "./architecture-kit.js";
import { makePbr } from "./render-materials.js";

export function makeTowTruck(scene) {
  const truck=architecturalModel(scene,null,"Fjäll roadside flatbed");
  const colour=(name,rgb,rough,metal=0)=>makePbr(scene,name,rgb,rough,metal);
  const body=colour("Roadside ochre paint",[.93,.48,.13],.31,.34);
  const black=colour("Flatbed and tyres",[.046,.056,.055],.68);
  const window=colour("Tow cabin glazing",[.075,.17,.184],.21,.49);
  const alloy=colour("Tow truck alloy",[.32,.38,.37],.35,.68);
  const lamps=colour("Flatbed amber beacon",[1,.42,.07],.42);
  const faces=colour("Truck headlamps",[.93,.94,.75],.39);
  truck.box(black,0,.63,-.12,1.87,.39,5.42);
  truck.box(alloy,0,.85,-1.30,2.01,.16,3.61);
  truck.box(black,0,.83,-3.05,1.93,.12,.29);
  for(const side of [-1,1]) {
    truck.box(body,side*.975,.91,-1.37,.09,.156,3.52);
    const z=side*.61;
    truck.box(faces,z,.76,2.67,.28,.17,.035);
    for(const axle of [-1.93,1.62]) {
      const wheel=truck.cylinder(black,side*.99,.42,axle,.42,.42,.24,truck.root);
      wheel.rotation.z=Math.PI/2;
      const hub=truck.cylinder(alloy,side*1.12,.42,axle,.21,.21,.026,truck.root);
      hub.rotation.z=Math.PI/2;
    }
  }
  truck.box(body,0,1.04,1.76,1.95,1.0,1.83);
  truck.box(body,0,1.96,1.36,1.91,1.00,1.29);
  truck.box(window,0,2.05,2.015,1.63,.53,.052);
  for(const side of [-1,1]) truck.box(window,side*.969,2.06,1.34,.046,.55,1.01);
  truck.box(alloy,0,1.04,2.682,1.02,.30,.035);
  truck.box(black,0,.53,2.70,2.02,.17,.14);
  truck.box(lamps,0,2.51,1.34,1.21,.09,.17);
  truck.finish();
  truck.root.setEnabled(false);
  return {
    show(x,y,z,yaw,time){
      truck.root.position.set(x,y,z);
      truck.root.rotation.y=yaw;
      truck.root.setEnabled(true);
      const intensity=Math.sin(time*14)>0?1:.09;
      lamps.emissiveColor.set(intensity,intensity*.28,intensity*.035);
    },
    hide(){truck.root.setEnabled(false);},
  };
}
