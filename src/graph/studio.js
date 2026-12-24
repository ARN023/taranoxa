import {buildCharacter} from './character.js';
import {validateScene} from '../scene/spec.js';

// A neutral product stage for the compact CLI character request. Call
// buildCharacter directly to supply a custom environment or tracking camera.
export function characterScene(options) {
  const {rig,params,controls,bindings,materials,motion}=buildCharacter(options);
  const shadows=['L','R'].map(side=>({
    type:'sphere',x:side==='L'?.167:-.167,y:.004,z:['+',.05,'stepFoot'+side],sx:.168,sy:.012,sz:.25,
    color:'#281c25',opacity:['-',.42,['*',1.6,'stepLift'+side]],unlit:true,
  }));
  const graph={version:1,background:'#214669',seed:options.seed??7,controls,bindings,materials,motion,layers:[
    {space:'2d',nodes:[
      {type:'rect',w:1280,h:720,gradient:{line:[0,0,0,720],stops:[[0,'#132844'],[1,'#578a9f']]}},
      {type:'circle',x:640,y:350,radius:332,color:'#ffffff',opacity:.085},
      {type:'circle',x:640,y:350,radius:315,color:'none',stroke:'#ffffff',opacity:.24,lineWidth:1},
    ]},
    {space:'3d',camera:{type:'orthographic',span:3.85,y:3.03,z:9,ty:1.49},nodes:[
      {type:'ambient',color:'#ffe9df',intensity:1.35},
      {type:'directional',x:4,y:7,z:5,color:'#ffe4be',intensity:3.4,shadow:true},
      {type:'directional',x:-4,y:3,z:-4,color:'#daefff',intensity:4.2},
      {type:'directional',x:-3,y:1,z:3,color:'#bbddff',intensity:.91},
      {type:'cylinder',radius:1.68,height:.18,y:-.092,color:'#264766'},
      {type:'cylinder',radius:1.68,height:.012,y:-.12,color:'#ffc87f'},
      {type:'sphere',sx:.7,sy:.011,sz:.45,opacity:.3,color:'#142239',unlit:true},
      {type:'group',ry:'heading',children:shadows},rig,
    ]},
  ]};
  return validateScene({version:1,kind:'graph',params,graph});
}
