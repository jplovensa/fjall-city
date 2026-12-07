import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { MaterialPluginBase } from "@babylonjs/core/Materials/materialPluginBase.js";
import { PBRMaterial } from "@babylonjs/core/Materials/PBR/pbrMaterial.js";
import { RawTexture } from "@babylonjs/core/Materials/Textures/rawTexture.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { islandCliffEdge } from "./harbor-sites.js";

const bounds={left:-227, right:211, south:-560, north:-125};
const segments=(points,grade)=>points.slice(1).map(([x,z],i)=>{
  const [a,b]=points[i];
  const dx=x-a,dz=z-b;
  return {x:a,z:b,dx,dz,grade,inverseLength:1/(dx*dx+dz*dz)};
});

// Small, static depth estimate for the authored shoreline. The shallower
// berth and beach grades yield a longer transition into the deep fjord.
function makeBathymetry(scene){
  const westToEast=islandCliffEdge.filter((_,i)=>i%3===0||i===islandCliffEdge.length-1)
    .map(([x,y])=>[x,-276+Math.min(6.6,1.8+y*.12)+(x< -30?2.4:0)]);
  const coasts=[
    ...segments([[-180,-313],[-166,-275],...westToEast.slice(0,-8)],.66),
    ...segments(westToEast.slice(-9).concat([[144,-301],[128,-324],[112,-347],[112,-378],[89,-425],[55,-459]]),.32),
    ...segments([[-222,-157],[-137,-170],[-71,-175],[-17,-176],[22,-176],[83,-171],[125,-164],[197,-150]],.35),
  ];
  const width=128,height=128;
  const values=new Uint8Array(width*height*4);
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const x=bounds.left+(bounds.right-bounds.left)*(i+.5)/width;
    const z=bounds.south+(bounds.north-bounds.south)*(j+.5)/height;
    let depth=14;
    for(const p of coasts){
      const t=Math.max(0,Math.min(1,((x-p.x)*p.dx+(z-p.z)*p.dz)*p.inverseLength));
      const distance=Math.hypot(x-p.x-t*p.dx,z-p.z-t*p.dz);
      depth=Math.min(depth,.20+distance*p.grade);
    }
    values[(j*width+i)*4]=Math.round(depth/14*255);
  }
  const map=RawTexture.CreateRGBATexture(values,width,height,scene,false,false,Texture.BILINEAR_SAMPLINGMODE);
  map.wrapU=map.wrapV=Texture.CLAMP_ADDRESSMODE;
  return map;
}

class FjordAbsorption extends MaterialPluginBase {
  constructor(material, bathymetry){
    super(material,"Fjord absorption",190,{},true,true);
    this.bathymetry=bathymetry;
  }
  getSamplers(samplers){samplers.push("fjordDepthSampler");}
  bindForSubMesh(uniforms){uniforms.setTexture("fjordDepthSampler",this.bathymetry);}
  getCustomCode(shaderType){
    if(shaderType!=="fragment")return null;
    return {
      CUSTOM_FRAGMENT_DEFINITIONS:"uniform sampler2D fjordDepthSampler;",
      CUSTOM_FRAGMENT_BEFORE_LIGHTS:`
        vec2 fjordUV=(vPositionW.xz-vec2(${bounds.left}.0,${bounds.south}.0))/vec2(${bounds.right-bounds.left}.0,${bounds.north-bounds.south}.0);
        float fjordInMap=step(0.,fjordUV.x)*step(fjordUV.x,1.)*step(0.,fjordUV.y)*step(fjordUV.y,1.);
        float fjordDepth=mix(14.,14.*texture2D(fjordDepthSampler,fjordUV).r,fjordInMap);
        vec3 fjordTransmittance=exp(-vec3(.62,.29,.18)*fjordDepth);
        surfaceAlbedo=mix(surfaceAlbedo,vec3(.118,.328,.271),fjordTransmittance*.92);
      `,
    };
  }
}

export function createWaterMaterials(scene, assetRoot){
  const ripple=new Texture(assetRoot+"water-normal.png",scene);
  ripple.gammaSpace=false;
  ripple.level=.24;
  ripple.anisotropicFilteringLevel=4;
  let bathymetry;
  return {
    assign(mesh,kind){
      const ocean=kind==="fjord", pool=kind==="pool";
      const material=new PBRMaterial(mesh.name+" reflections",scene);
      material.albedoColor=new Color3(...(ocean?[.018,.101,.154]:pool?[.034,.22,.23]:[.038,.19,.19]));
      material.roughness=ocean?.30:pool?.21:.27;
      material.metallic=0;
      // Dielectric specular uses the PBR shader's Schlick Fresnel at this IOR.
      material.indexOfRefraction=1.333;
      material.environmentIntensity=ocean?.92:.85;
      material.directIntensity=.58;
      material.backFaceCulling=false;
      if(ocean){
        bathymetry??=makeBathymetry(scene);
        new FjordAbsorption(material,bathymetry);
      }
      const positions=mesh.getVerticesData("position");
      const uv=new Float32Array(positions.length/3*2);
      const transform=mesh.computeWorldMatrix(true);
      const point=new Vector3();
      const scale=pool?.95:ocean?9.8:11.8;
      for(let i=0;i<positions.length;i+=3){
        point.set(positions[i],positions[i+1],positions[i+2]);
        Vector3.TransformCoordinatesToRef(point,transform,point);
        uv[i/3*2]=(point.x+point.z*.32)/scale;
        uv[i/3*2+1]=(point.z-point.x*.32)/scale;
      }
      mesh.setVerticesData("uv",uv, false, 2);
      material.bumpTexture=ripple;
      material.invertNormalMapX=true;
      material.invertNormalMapY=true;
      material.transparencyMode=PBRMaterial.PBRMATERIAL_OPAQUE;
      mesh.material=material;
    },
    frame(elapsed){
      ripple.uOffset=(elapsed*.008)%1;
      ripple.vOffset=(elapsed*.005)%1;
    },
  };
}
