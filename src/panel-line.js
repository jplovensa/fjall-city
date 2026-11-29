import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";

export const layupViews = [
  ["Prepare Kalsi facings", "A fibre-cement facing arrives at the layup table. The second Kalsi board will close the sandwich.", 4, [19.4,3.5,6.7], [14.5,1.05,3.68]],
  ["Apply PU adhesive", "The metering head passes across the lower facing. The amber traces make the polyurethane bond layer visible.", 5, [12.6,3.48,6.40], [14.8,1.03,3.68]],
  ["Lay fibreglass mesh", "The reinforcement unwinds onto the adhesive. A second mesh layer sits beneath the top facing.", 5, [13.02,3.58,6.34], [14.8,1.10,3.68]],
  ["Build the sandwich", "The EPS core is centred between the two reinforced faces. The top Kalsi board completes the layup.", 6, [13.28,3.35,6.60], [14.8,1.25,3.65]],
  ["Press and consolidate", "The platen closes over the finished stack. The showroom compresses the bonding and consolidation stage.", 5, [15.15,3.23,6.55], [17.36,1.55,3.67]],
  ["Inspect the GX-100 panel", "The finished panel travels out of the press. An exploded sample beside it reveals both Kalsi facings, PU bond layers, fibreglass reinforcement and the EPS core.", 6, [17.00,3.45,7.47], [19.33,1.44,3.69]],
];

const easing = x => {
  const p = Math.min(1, Math.max(0, x));
  return p * p * (3 - 2 * p);
};

export function buildLayup(scene, root, { box, cylinder, finish, panel, steel, lid }) {
  const station = new TransformNode("GX-100 production station", scene);
  station.position.copyFrom(root.position);
  const group = new TransformNode("GX-100 composite layup", scene);
  group.parent = station;
  const bedX = 14.8, bedZ = 3.68, pressX = 17.43;
  const stone = finish("Kalsi fibre-cement board", [.66,.69,.65], .83);
  const adhesive = finish("PU adhesive visualization", [.68,.34,.071], .42);
  const fibre = finish("Fibreglass reinforcement", [.84,.77,.54], .71);
  const teal = finish("Layup machine enamel", [.047,.23,.22], .34, .40);
  const base = new TransformNode("GX-100 cross-section", scene);
  base.parent = group;
  group.setEnabled(false);
  const part = (name, mat, x, y, z, w, h, d, parent = station) => {
    const node = box(name, mat, x, y, z, w, h, d);
    node.parent = parent;
    return node;
  };

  for (const x of [12.10,bedX,pressX,19.92]) {
    const output=x>pressX;
    part("Roller table chassis", teal, output ? x-.11 : x,.62,bedZ,output ? 2.15 : 2.59,.18,1.74);
    for (const dx of output ? [-.83,.77] : [-1.02,1.02]) for (const dz of [-.68,.68]) {
      part("Conveyor foot", lid,x+dx,.28,bedZ+dz,.12,.56,.14);
    }
    for (let dx=output ? -.96 : -1.14;dx<=(output ? .83 : 1.18);dx+=.245) {
      const roller=cylinder("Stainless layup roller",steel,x+dx,.79,bedZ,.045,1.55);
      roller.parent = station;
      roller.rotation.x = Math.PI / 2;
    }
  }
  for (const dx of [-1.16,1.16]) for (const dz of [-.78,.78]) {
    part("Press upright",teal,pressX+dx,1.60,bedZ+dz,.14,2.65,.13);
  }
  part("Press crown",teal,pressX,2.91,bedZ,2.47,.24,1.72);
  const platen=part("Moving compression platen",steel,pressX,2.55,bedZ,2.19,.12,1.40);
  const rams=[-.69,.69].map(dx=>{
    const ram=cylinder("Press cylinder",steel,pressX+dx,2.49,bedZ,.074,.7);
    ram.parent=station;
    return ram;
  });
  const trolley = new TransformNode("Adhesive dispensing bridge", scene);
  trolley.parent = group;
  trolley.position.z = bedZ;
  for (const z of [-.80,.80]) part("Metering bridge upright",lid,0,1.36,z,.09,1.15,.09,trolley);
  part("Metering bridge",teal,0,1.92,0,.14,.19,1.70,trolley);
  for (let i=0;i<11;i++) part("Metering tip",steel,0,1.11,(i-5)*.102,.025,.32,.031,trolley);
  const roll = cylinder("Fibreglass spool",fibre,bedX,1.13,bedZ,.127,1.24);
  roll.rotation.x = Math.PI / 2;
  roll.parent = group;

  const lower=part("Lower Kalsi facing",stone,0,0,0,2.07,.044,1.22,base);
  const upper=part("Upper Kalsi facing",stone,0,0,0,2.07,.044,1.22,base);
  const core=part("EPS panel core",panel,0,0,0,2.03,.17,1.18,base);
  const bond=Array.from({length:11},(_,i) =>
    part("Metered PU bead",adhesive,0,0,(i-5)*.102,2,.012,.014,base));
  const skin=part("Upper PU bond layer",adhesive,0,0,0,2.02,.012,1.17,base);
  const mesh = [0,1].map(i => {
    const layer = new TransformNode("Woven fibreglass facing " + (i+1), scene);
    layer.parent = base;
    for (let a = -1; a <= 1.001; a += .0833) part("Cross-weft",fibre,a,0,0,.013,.009,1.18,layer);
    for (let a = -.58; a <= .581; a += .073) part("Longitudinal strand",fibre,0,.003,a,2.025,.009,.012,layer);
    return layer;
  });

  return (index, t) => {
    group.setEnabled(index >= 0);
    if (index < 0) {
      platen.position.y=2.55;
      for (const ram of rams) {
        ram.scaling.y=.35;
        ram.position.y=2.64;
      }
      return;
    }
    const assembled = index >= 3;
    const s = easing(t);
    const reveal = index === 5 ? easing((t-.31)/.51) : 0;
    const shift = index === 4 ? easing(t/.34) : index > 4 ? 1 : 0;
    base.position.set(index === 0 ? 12.55 + 2.25*s : bedX + (pressX-bedX)*shift + (index===5 ? 2.18*s : 0), .85, bedZ);
    base.rotation.y = index === 5 ? -reveal*.46 : 0;
    lower.position.y=0;
    lower.setEnabled(true);
    trolley.setEnabled(index===1);
    trolley.position.x=bedX-1+2*s;
    roll.setEnabled(index===2);
    const spread = index === 2 ? Math.max(.014,s) : 1;
    roll.position.x=bedX-1+2*spread;
    roll.rotation.z=-t*10;
    for(const trace of bond) {
      trace.setEnabled(index>=1);
      trace.scaling.x=index===1 ? Math.max(.01,s) : 1;
      trace.position.x=index===1 ? -1+s : 0;
      trace.position.y=.028+reveal*.09;
    }
    mesh[0].setEnabled(index>=2);
    mesh[0].scaling.x=spread;
    mesh[0].position.set(-1+spread,.040+reveal*.21,0);
    core.setEnabled(assembled);
    core.position.y = .130 + (index===3 ? .86*(1-easing(t/.48)) : reveal*.40);
    skin.setEnabled(assembled);
    skin.position.y = .222 + (index===3 ? .45*(1-easing((t-.24)/.41)) : reveal*.57);
    mesh[1].setEnabled(assembled);
    mesh[1].position.y=.231+(index===3 ? .54*(1-easing((t-.33)/.40)) : reveal*.74);
    upper.setEnabled(assembled);
    upper.position.y=.260+(index===3 ? .92*(1-easing((t-.48)/.46)) : reveal*.93);
    const pressure = index===4 ? easing((t-.34)/.22)*(1-easing((t-.78)/.21)) : 0;
    platen.position.y=2.55-1.328*pressure;
    for (const ram of rams) {
      ram.position.y=2.72-(2.72-platen.position.y)/2;
      ram.scaling.y=(2.72-platen.position.y+.08)/.70;
    }
  };
}
