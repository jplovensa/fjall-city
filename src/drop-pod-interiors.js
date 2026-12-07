import { Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { applyMaps } from "./render-materials.js";

const upholstery = {
  m: { olive:[.22,.29,.18], linen:[.82,.75,.62] },
  p: { olive:[.17,.27,.23], linen:[.83,.79,.69] },
  s: { olive:[.49,.22,.12], linen:[.84,.75,.63] },
  studio: { olive:[.13,.18,.20], linen:[.86,.84,.76] },
  v: { olive:[.12,.23,.18], linen:[.79,.73,.61] },
};

export function makePodProps(scene, shadows, veil) {
  const anchors = new Map();
  const finishes = new Map();
  for (const node of [...veil.transformNodes,...veil.meshes]) {
    const id=node.metadata?.gltf?.extras?.itemId;
    if (!id) continue;
    const meshes=[node,...node.getChildMeshes()].filter(mesh=>mesh.getTotalVertices?.());
    if (!meshes.length) continue;
    const bounds=node.getHierarchyBoundingVectors(true);
    const pivot=new Vector3((bounds.min.x+bounds.max.x)/2,bounds.min.y,(bounds.min.z+bounds.max.z)/2);
    anchors.set(id,{meshes,pivot});
  }
  return (pod, id, position, angle, scale, parent = null) => {
    const asset=anchors.get(id);
    if (!asset) throw new Error("Missing Drop Pod prop: "+id);
    const prop=new TransformNode(pod.id+" / "+id,scene);
    prop.parent=parent;
    prop.position.copyFrom(position);
    prop.rotation.y=angle;
    prop.scaling.copyFrom(Array.isArray(scale) ? Vector3.FromArray(scale) : new Vector3(scale,scale,scale));
    for (const source of asset.meshes) {
      const copy=source.clone(prop.name,prop,true);
      copy.unfreezeWorldMatrix();
      copy.rotationQuaternion ??= Quaternion.Identity();
      source.computeWorldMatrix(true).decompose(copy.scaling,copy.rotationQuaternion,copy.position);
      copy.position.subtractInPlace(asset.pivot);
      copy.isPickable=false;
      copy.receiveShadows=Boolean(shadows);
      const kind=source.material?.name.match(/\b(olive|linen|boucle|rug|cane|teakDark|teak)\b/i)?.[1];
      if (kind) {
        const key=pod.id+source.material.uniqueId;
        if (!finishes.has(key)) {
          const mat=source.material.clone("Drop Pod / "+pod.id+" "+kind);
          const shade=upholstery[pod.id][kind];
          if (shade) mat.albedoColor.set(...shade);
          const wood=/teak/i.test(kind);
          mat.roughness=wood?.58:.88;
          if (!mat.bumpTexture) applyMaps(mat,wood?"oak":"lab-weave",{maps:"n",repeat:wood?1.8:3.4,normal:wood?.23:.19});
          finishes.set(key,mat);
        }
        copy.material=finishes.get(key);
      }
      if (!copy.material?.needAlphaBlending()) shadows?.addShadowCaster(copy);
    }
    return prop;
  };
}
