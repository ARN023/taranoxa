import {surface} from './weave.js';

// A change of clothes for Naya's fitted mesh. The print, neck band and seams
// use undeformed coordinates so they stay attached when the spine turns.
export function apron(outfit){
  const cloth=outfit.clone();
  surface(cloth);
  const weave=cloth.onBeforeCompile;
  cloth.customProgramCacheKey=()=> 'ara-vendor';
  cloth.onBeforeCompile=s=>{
    weave(s);
    s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
      float y=bindPoint.y, x=abs(bindPoint.x);
      vec2 grid=vec2(x,y)*63.;
      float a=sin(grid.x*3.14), b=cos(grid.y*3.14);
      vec3 red=vec3(.38,.043,.012);
      vec3 cotton=mix(red,vec3(1.,.5,.21),.18+.10*a+.08*b+.04*b*a);
      float width=.117+max(0.,1.2-y)*.19;
      float cover=step(x,width)*step(y,1.321)*step(.53,y)*step(-.018,bindPoint.z);
      float strap=step(abs(x-(.087-.12*(y-1.32))),.014)*step(1.3,y);
      float hem=step(abs(y-1.309),.004)+step(abs(y-.98),.022)+step(abs(width-x-.011),.004);
      vec3 canvas=mix(vec3(.83,.59,.30),red*.77,clamp(hem,0.,1.));
      diffuseColor.rgb=mix(cotton,canvas,max(cover,strap))*(.88+.22*thread.r);
      #include <roughnessmap_fragment>`);
  };
  return cloth;
}
