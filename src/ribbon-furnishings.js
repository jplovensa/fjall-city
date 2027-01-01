import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import "@babylonjs/core/Meshes/thinInstanceMesh.js";
import { applyMaps } from "./render-materials.js";
import { ribbonPropIds } from "./ribbon-furniture-layout.js";

const fronts={"living-sofa":-Math.PI/2,"living-chair-a":Math.PI/2,"guest-bed":Math.PI/2};

export function placeRibbonFurniture(world,library,rooms) {
  const byId=new Map(Object.entries(ribbonPropIds).map(([alias,id])=>[id,alias]));
  const anchors=[...library.transformNodes,...library.meshes].filter(node=>byId.has(node.metadata?.gltf?.extras?.itemId));
  const finishes=new Map();
  const {shadows,lowDetail}=world;
  for(const node of anchors){
    const id=node.metadata.gltf.extras.itemId;
    const alias=byId.get(id);
    const rotation=Matrix.RotationY(-(fronts[id]??0));
    const parts=[node,...node.getChildMeshes()].filter(mesh=>mesh.getTotalVertices?.());
    const min=new Vector3(Infinity,Infinity,Infinity),max=new Vector3(-Infinity,-Infinity,-Infinity);
    const point=new Vector3();
    const posed=parts.map(source=>{
      const pose=source.computeWorldMatrix(true).multiply(rotation);
      const vertices=source.getVerticesData("position");
      for(let i=0;i<vertices.length;i+=3){
        point.fromArray(vertices,i);
        Vector3.TransformCoordinatesToRef(point,pose,point);
        min.minimizeInPlace(point);
        max.maximizeInPlace(point);
      }
      return {source,pose};
    });
    const size=max.subtract(min);
    const pivot=Matrix.Translation(-(min.x+max.x)/2,-min.y,-(min.z+max.z)/2);
    for(const {source,pose} of posed){
      const mesh=source.clone("Ribbon kit / "+source.name,null,true);
      // A Babylon clone inherits its source parent when passed null. The
      // baked vertices already include the imported hierarchy transform.
      mesh.parent=null;
      mesh.makeGeometryUnique();
      mesh.bakeTransformIntoVertices(pose.multiply(pivot));
      mesh.position.setAll(0);
      mesh.scaling.setAll(1);
      mesh.rotationQuaternion=Quaternion.Identity();
      const mat=source.material;
      if(!finishes.has(mat)){
        const finish=mat.clone("Ribbon furnishings / "+mat.name);
        const timber=/\bteak(?:dark)?\b/i.test(mat.name);
        const fabric=/\b(linen|cane|olive|rug|boucle)\b/i.test(mat.name);
        if(timber){
          applyMaps(finish,"oak",{maps:"dn",repeat:1.5,normal:.22});
          finish.albedoColor.set(.65,.48,.32);
          finish.roughness=.66;
        }else if(fabric){
          // Use the shared mineral microtexture on mobile and cloth weave
          // where close-up rendering has a higher texture budget.
          applyMaps(finish,lowDetail?"campus-mineral":"lab-weave",{maps:"n",repeat:3,normal:.20});
          finish.roughness=.91;
          if(/olive/i.test(mat.name))finish.albedoColor.set(.30,.37,.27);
        }
        finishes.set(mat,finish);
      }
      mesh.material=finishes.get(mat);
      mesh.isPickable=false;
      mesh.setEnabled(false);
      for(const {name,items} of rooms){
        const matrices=[];
        for(const entry of items){
          const [kind,x,y,z,w,h,d,angle=0]=entry;
          if(kind!==alias)continue;
          const scale=new Vector3(w/Math.max(.008,size.x),h/Math.max(.008,size.y),d/Math.max(.008,size.z));
          const transform=Matrix.Compose(scale,Quaternion.RotationYawPitchRoll(angle,0,0),new Vector3(x,y,z));
          matrices.push(...transform.m);
        }
        if(!matrices.length)continue;
        const group=mesh.clone(name+" / "+alias,null,true);
        group.makeGeometryUnique();
        group.thinInstanceSetBuffer("matrix",Float32Array.from(matrices),16,true);
        group.receiveShadows=Boolean(shadows);
        group.setEnabled(true);
        if(!lowDetail&&alias!=="rug")shadows?.addShadowCaster(group);
      }
      mesh.dispose();
    }
  }
}
