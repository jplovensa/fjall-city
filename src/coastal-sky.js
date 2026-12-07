import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { CreateSphere } from "@babylonjs/core/Meshes/Builders/sphereBuilder.js";
import { ShaderMaterial } from "@babylonjs/core/Materials/shaderMaterial.js";

export function buildClearCoastalSky(scene) {
  const sky=CreateSphere("Clear coastal daylight",{diameter:7200,segments:24,sideOrientation:Mesh.BACKSIDE},scene);
  sky.infiniteDistance=true;
  sky.isPickable=false;
  sky.applyFog=false;
  const material=new ShaderMaterial("Coastal daylight gradient",scene,{
    vertexSource:`
      precision highp float;
      attribute vec3 position;
      uniform mat4 worldViewProjection;
      varying vec3 ray;
      void main(){
        ray=position*.0002777778;
        gl_Position=worldViewProjection*vec4(position,1.0);
      }`,
    fragmentSource:`
      precision mediump float;
      varying vec3 ray;
      uniform float postProcessed;
      void main(){
        vec3 d=normalize(ray);
        float y=clamp(d.y,0.,1.);
        vec3 horizon=vec3(.775,.849,.865);
        vec3 clear=vec3(.30,.60,.80);
        vec3 sky=mix(horizon,clear,pow(y,.42));
        vec3 sun=normalize(vec3(.53,.65,.55));
        float glow=pow(max(0.,dot(d,sun)),12.);
        sky=mix(sky,vec3(.96,.86,.68),glow*.38);
        float longitude=atan(d.z,d.x);
        float streak=sin(longitude*6.+y*36.+sin(longitude*7.)*2.)*.47
            +sin(longitude*17.-y*24.)*.21+cos(longitude*8.+y*61.)*.23;
        float cloud=smoothstep(.47,.88,streak)*smoothstep(.025,.095,y)*(1.-smoothstep(.19,.36,y));
        sky=mix(sky,vec3(.95,.94,.91),cloud*.31);
        // Keep the hand-graded sky in display space when no final ACES pass
        // runs. The HDR pipeline takes linear radiance.
        gl_FragColor=vec4(mix(sky,pow(sky,vec3(2.55))*.77,postProcessed),1.);
      }`,
  },{attributes:["position"],uniforms:["worldViewProjection","postProcessed"]});
  material.disableDepthWrite=true;
  sky.material=material;
  const config=scene.imageProcessingConfiguration;
  const sync=()=>material.setFloat("postProcessed",config.applyByPostProcess?1:0);
  const listener=config.onUpdateParameters.add(sync);
  material.onDisposeObservable.add(()=>config.onUpdateParameters.remove(listener));
  sync();
}
