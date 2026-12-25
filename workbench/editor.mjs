import {gradeFields,plates,viewFields} from '../src/graph/matte/spec.js';
import {parameterGuide,validateScene} from '../src/scene/spec.js';
import {sampleGraph} from '../src/graph/sample.js';

// Only the server generates editable field paths. Clients submit indices and
// scalar values. Recompute the same list on the pinned source revision.
export function editor(scene){
  const fields=[],g=scene.graph;
  function add(group,label,obj,key,min,max,step=.01,initial,type='number'){
    const value=obj[key]??initial;
    if(type==='number'&&!Number.isFinite(value)||type==='color'&&!/^#[\da-f]{6}$/i.test(value))return;
    fields.push({group,label,value,min,max,step,type,apply:v=>{
      if(type==='number'&&(!Number.isFinite(v)||v<min||v>max||step===1&&!Number.isInteger(v))||
        type==='color'&&(typeof v!=='string'||!/^#[\da-f]{6}$/i.test(v))||
        type==='text'&&(typeof v!=='string'||v.length>240))throw Error('Check '+label);
      obj[key]=v;
    }});
  }
  if(!g){
    for(const [k,[a,b]] of Object.entries(parameterGuide(scene.kind).integerRangesInclusive))
      add('Scene',k,scene.params,k,a,b,1);
    return fields;
  }
  add('Scene','Duration (s)',scene.params,'seconds',1,10,1);
  for(const [k,[min,max,step]] of Object.entries(g.controls??{}))add('Scene',k,scene.params,k,min,max,step);
  const color=(section,label,obj,k='color')=>add(section,label,obj,k,0,0,0,undefined,'color');
  color('Scene','Background',g,'background');
  if(g.direction)add('Atmosphere','Haze',g.direction,'haze',0,1);
  const materials=(name,o)=>{
    color(name,'Color',o);
    color(name,'Glow',o,'emissive');
    for(const k of ['roughness','metalness'])add(name,k,o,k,0,1,.01,.45*(k==='roughness'));
  };
  for(const [key,m] of Object.entries(g.materials??{}))materials('Material · '+key,m);
  let index=0;
  function walk(nodes,world,depth=0){
    for(const n of nodes){
      if(fields.length>900)return;
      const group=(n.id||n.type)+' · '+(++index);
      if(['directional','ambient','point'].includes(n.type)){
        add('Lights',group,n,'intensity',0,100,.05,1);
        color('Lights',group+' color',n);
        continue;
      }
      if(n.type==='text'){
        add(group,n.family==='plex'||n.family==='grotesk'&&n.reveal===undefined?'Label':'Text',n,'text',0,0,0,undefined,'text');
        add(group,'Size',n,'size',1,240,1,24);
      }
      if(depth<1||n.id||n.type==='text'){
        for(const k of world?['x','y','z','rx','ry','rz','sx','sy','sz']:['x','y','rz','sx','sy'])
          add(group,k.toUpperCase(),n,k,k[0]==='s'?.01:-2000,2000,world?.05:.1,k[0]==='s'?1:0);
        add(group,'Opacity',n,'opacity',0,1,.01,1);
      }
      if(world&&['box','sphere','cone','torus','cylinder','icosahedron','surface'].includes(n.type)&&!n.material)materials(group,n);
      else color(group,'Color',n);
      if(n.children)walk(n.children,world,depth+1);
    }
  }
  for(const layer of g.layers){
    if(layer.camera&&layer.space!=='realm')for(const k of ['x','y','z','tx','ty','tz','fov','span'])
      add('Camera',k.toUpperCase(),layer.camera,k,['fov','span'].includes(k)?.1:-1000,k==='fov'?150:1000,.1);
  }
  for(const layer of g.layers){
    if(layer.space==='realm'){
      for(const [i,cut] of layer.camera.entries()){const kind=layer.camera.length>1?'Kamera '+(i+1):'Kamera';add(kind,'fov',cut,'fov',10,80,.5,30);if(typeof cut.soft==='number')add(kind,'soft',cut,'soft',0,1.5,.05,.5)}
      continue;
    }
    if(layer.space!=='matte'){walk(layer.nodes,layer.space==='3d');continue}
    for(const [kind,target,spec] of [['Kamera',layer.view,viewFields],['Warna film',layer.grade,gradeFields],...layer.nodes.map(n=>[n.type,n,plates[n.type].fields])])
      for(const key in target)if(spec[key]&&typeof target[key]==='number')add(kind,key,target,key,spec[key].lo,spec[key].hi,.01,spec[key].value);
    for(const n of layer.nodes)for(const key of Object.keys(plates[n.type].colors))if(n[key])color(n.type,key,n,key);
  }
  return fields;
}

export function change(item,edits){
  const scene=structuredClone(item.scene),fields=editor(scene);
  if(!Array.isArray(edits)||!edits.length||edits.length>64)throw Error('Change 1 to 64 settings at a time.');
  for(const [i,value] of edits){
    if(!Number.isInteger(i)||!fields[i])throw Error('Unknown setting');
    fields[i].apply(value);
  }
  scene.parent=item.revision;
  const next=validateScene(scene);
  if(next.graph)for(let i=0;i<next.params.seconds*30;i++)sampleGraph(next,i);
  return next;
}
