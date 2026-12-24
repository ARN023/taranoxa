import * as T from 'three';

// A single low-resolution reflection target per cached river. Use world-space
// projective lookup so this works for vertical films and orthographic views.
export function mirror(style,uniforms,own){
  const size=style.finish==='cinematic'?512:320;
  const plane=style.world.level+.205;
  const sky=new T.Color(style.horizon);
  const target=style.finish?own(new T.WebGLRenderTarget(size,size,{depthBuffer:true})):null;
  const project=new T.Matrix4();
  Object.assign(uniforms,{
    reflected:{value:target?.texture??null},
    reflectVP:{value:project},reflectionGain:{value:0},
    skyReflect:{value:sky}
  });
  const clip=new T.Plane(new T.Vector3(0,1,0),-plane+.018);
  return (renderer,scene,camera,surface)=>{
    uniforms.reflectionGain.value=0;
    if(!target||camera.position.y<=plane+.04)return;
    const reflected=camera.clone();
    reflected.position.y=2*plane-camera.position.y;
    const forward=camera.getWorldDirection(new T.Vector3());
    forward.y*=-1;
    const up=camera.up.clone().applyQuaternion(camera.quaternion);
    up.y*=-1;
    reflected.up.copy(up);
    reflected.lookAt(forward.add(reflected.position));
    reflected.updateMatrixWorld();
    project.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse);
    const last=renderer.getRenderTarget(),background=scene.background;
    const planes=renderer.clippingPlanes,shadow=renderer.shadowMap.enabled;
    const visible=surface.visible;
    try{
      surface.visible=false;
      renderer.shadowMap.enabled=false;
      scene.background=sky;
      renderer.clippingPlanes=[clip];
      renderer.setRenderTarget(target);
      renderer.render(scene,reflected);
      uniforms.reflectionGain.value=1;
    }finally{
      renderer.setRenderTarget(last);
      renderer.clippingPlanes=planes;
      scene.background=background;
      renderer.shadowMap.enabled=shadow;
      surface.visible=visible;
    }
  };
}
