import {arities,bounded,checkExpression,easings} from './expression.js';
import {motionInfo,validateMotion} from './motion.js';
import {validateRecipes} from './recipes.js';
import {physicsSpec} from './physics-spec.js';
import {artDirection} from './direction.js';
import {gradeFields,plates,viewFields} from './matte/spec.js';
import {actors as realmActors,checkRealm,gestures as realmGestures,moods as realmMoods,places as realmPlaces} from '../realm/spec.js';

export const graphLimit=131072;
const hash=/^[a-f0-9]{64}$/;
const color=/^#[0-9a-fA-F]{6}$/;
const native=['pi','u','t','i','n','rand','a','b','tone','seconds'];
const mesh='roughness metalness emissive unlit wireframe material';
const patterns=['weave','timber','fleck','checker','bark','pitted','mottled','brush','mineral','ripple','plasma','celHair','dermis','filament','oceanic','crater','strata','frost','brushed','png'];
const paint='stroke lineWidth gradient';
const mixes=['multiply','screen','overlay','soft-light','color','saturation'];
const shapes={
  nebula:'',rect:'w h corner '+paint, circle:'radius glow '+paint, text:'plate text size weight align family fit lines highlight accent reveal counter stroke lineWidth track gap',
  path:'points closed '+paint, particles:'count w h radius speed', image:'asset w h',
};
const solids={
  sphere:'radius',box:'w h d round',panel:'w h art pixels',cylinder:'height radius top',cone:'height radius foliage',
  annulus:'radius top',shard:'radius',torus:'radius tube',icosahedron:'radius',surface:'points columns grid terrain cel',
};

// Shared by validation, sampler and capability discovery. Adding a primitive is a
// trusted source change. Packs can register compositions of primitives as components.
export const registry={
  '2d':{group:'children',use:'component',...shapes},
  '3d':{group:'children bake',use:'component',
    ...Object.fromEntries(Object.entries(solids).map(([k,v])=>[k,v+' '+mesh])),
    rig:'bones skins',model:'asset material clipTime',line3:'points',ambient:'intensity ground',point:'intensity',directional:'intensity shadow softness'},
};
const shared='id type x y sx sy rz opacity color repeat';
export const numeric=new Set('counter reveal track gap x y z rx ry rz sx sy sz tx ty tz fov span roll w h d radius height top tube opacity intensity metalness roughness lineWidth corner size speed round softness'.split(' '));
numeric.add('clipTime');
const flags=['unlit','wireframe','glow','closed','shadow','foliage','terrain'];
const camera='type x y z tx ty tz fov span roll shutter';
export const graphCapabilities={version:1,primitives:registry,common:shared,world:'z rx ry sz',
  motion:motionInfo,materials:{textures:patterns,fields:['color','roughness','metalness','emissive','clearcoat','sheen','texture','bump']},
  rig:{bones:'ordered local name, parent, offset XYZ, optional rotation and shift expressions, children',
    skins:'chain of adjacent joint names, matching radii, optional flat, material and color'},
  camera,cameraTypes:['perspective','orthographic'],operators:arities,easings,bezierEase:['bezier','x1 0..1','y1 -2..3','x2 0..1','y2 -2..3'],variables:native.filter(k=>k!=='tone'),
  expressions:{time:'t in seconds including optional graph.startFrame offset, u in [0,1] local to shot',repeat:'i index, n count, rand seeded fraction',
    grid:'a column and b row in [0,1]',example:['*',5,['sin','t']],keys:{keys:[[0,0],[1,10]],ease:'smooth'}},
  controls:'graph.controls maps each numeric parameter name to [minimum,maximum,sliderStep]',
  boxRound:'optional radius for the edges of a box, in world units',
  panel:'a flat drawing in the world, facing +z. art is a list of 2D nodes on a sheet pixels wide with its origin at the top left, for faces, signs and patterns. At most 64',
  ambientGround:'optional colour of the light that comes back from the floor. color is then the sky',
  layerPixel:'optional integer 2..40 on a layer. Draws that layer as square blocks of this many plane units',
  layerBlur:'optional number or expression 0..40 on a layer. Softens that layer by this many plane units, for depth or a focus pull',
  layerShade:'optional {side -1|1, size, light, shadow, strength, hard}. Models the drawn silhouette with a lit rim and a soft shadow side',
  layerMix:'optional blend mode for a whole layer: '+mixes.join(', '),
  layerOverlay:'optional true on a 2D layer. Lettering that stays with the frame while a transition moves the camera',
  layerRelief:'optional {depth, side -1|1, key, rim, shadow, gloss, cast} on a 2D layer. Raises the drawing from its own outline, lights it and lets it cast a shadow',
  matte:{about:'space matte paints subjects per pixel. view moves the camera through depth, grade develops the picture. Fields take numbers or expressions',
    plates:Object.fromEntries(Object.entries(plates).map(([k,p])=>[k,p.about])),fields:Object.fromEntries(Object.entries(plates).map(([k,p])=>[k,Object.keys(p.fields).join(' ')])),
    view:Object.keys(viewFields),grade:Object.keys(gradeFields),kinds:plates.planet.kinds,limit:'16 plates in one matte layer, one matte layer in a scene'},
  realm:{about:'space realm shows human actors in a fantasy town. cast lists people with marks, gestures, looks and moods over time, camera lists cuts, words move lips. See docs/graph.md',
    places:realmPlaces,actors:realmActors,gestures:realmGestures,moods:Object.keys(realmMoods),limit:'3 actors, 6 cuts, one realm layer in a scene'},
  units:'2D pixels from top left, world Y up, XYZ radians, camera fov degrees',
  limits:{bytes:graphLimit,nodes:1600,assets:4,layers:10,lights:8,points:4096,repeat:256}};

function expect(ok,message) {
  if (!ok) throw new Error('Graph: '+message);
}
function object(value,keys,label) {
  expect(value && Object.getPrototypeOf(value)===Object.prototype &&
    (!keys || Object.keys(value).every(k=>keys.includes(k))), 'invalid fields in '+label);
}
function integer(n,min,max) {
  expect(Number.isInteger(n)&&n>=min&&n<=max,'expected integer '+min+'..'+max);
}
function name(s) {
  expect(typeof s==='string' && /^[a-zA-Z][a-zA-Z0-9_]{0,39}$/.test(s) &&
    !Object.hasOwn(Object.prototype,s) && s!=='prototype','invalid name');
}
function clean(data,ids,depth=0) {
  expect(depth<=56,'nesting limit');
  if (Array.isArray(data)) return data.map(v=>clean(v,ids,depth+1));
  if (data!==null && typeof data==='object') {
    object(data,null,'object');
    const result={};
    for (const key of Object.keys(data).sort()) {
      name(key);
      result[key]=clean(data[key],depth===0&&key==='simulation'?null:ids,depth+1);
    }
    if (ids&&Object.hasOwn(result,'id')) {
      name(result.id);
      expect(!ids.has(result.id),'duplicate id');
      ids.add(result.id);
    }
    return result;
  }
  expect(['boolean','number','string'].includes(typeof data),'invalid value');
  return data;
}

export function validateGraph(input) {
  object(input,['kind','version','params','graph','parent'],'scene');
  expect(input.kind==='graph' && input.version===1,'unsupported scene version');
  if (Object.hasOwn(input,'parent')) expect(typeof input.parent==='string'&&hash.test(input.parent),'parent');
  object(input.graph,['version','layers','controls','background','seed','components','bindings','motion','materials','credits','startFrame','direction','recipes','simulation'],'graph');
  const graph=clean(input.graph,new Set());
  if (graph.startFrame!==undefined) integer(graph.startFrame,0,1799);
  if(graph.simulation!==undefined)physicsSpec(graph.simulation,graph.materials);
  if (graph.recipes!==undefined) validateRecipes(graph.recipes);
  if (graph.direction!==undefined) graph.direction=artDirection(graph.direction);
  if (graph.credits!==undefined) {
    expect(Array.isArray(graph.credits)&&graph.credits.length<=32,'component provenance limit');
    for (const item of graph.credits) {
      object(item,['origin','digest','author','license','kind'],'component credit');
      expect(['origin','digest'].every(k=>typeof item[k]==='string'&&hash.test(item[k])) &&
        ['author','license','kind'].every(k=>typeof item[k]==='string'&&/^[^\x00-\x1f]{1,96}$/.test(item[k])),'component provenance');
    }
  }
  expect(graph.version===1,'unsupported graph version');
  expect(typeof graph.background==='string' && color.test(graph.background),'expected background #rrggbb');
  integer(graph.seed,0,4294967295);
  const controls=graph.controls??{};
  object(controls,null,'controls');
  expect(Object.keys(controls).length<=24,'too many controls');
  object(input.params,['seconds','tone',...Object.keys(controls)],'params');
  const params={seconds:input.params.seconds,tone:input.params.tone??'custom'};
  integer(params.seconds,1,10);
  expect(params.tone==='custom'&&input.params.tone!==null,'expected custom tone');
  const globals=new Set(['t','u','pi','seconds']);
  for (const [key,range] of Object.entries(controls)) {
    expect(!native.includes(key) && Array.isArray(range)&&range.length===3,'invalid control '+key);
    const [lo,hi,step]=range.map(bounded);
    const value=bounded(input.params[key]);
    expect(lo<hi && step>0 && step<=hi-lo && value>=lo && value<=hi,'control range '+key);
    globals.add(key);
    params[key]=value;
  }
  validateMotion(graph.motion??[],globals,name);
  const bindings=graph.bindings??[];
  expect(Array.isArray(bindings) && bindings.length<=32,'invalid bindings');
  for (const pair of bindings) {
    expect(Array.isArray(pair)&&pair.length===2,'binding pair');
    const [key,value]=pair;
    name(key);
    expect(!globals.has(key)&&!native.includes(key),'reserved binding');
    checkExpression(value,globals);
    globals.add(key);
  }
  const variables=new Set([...globals,'i','n','rand']);
  const gridVars=new Set([...variables,'a','b']);
  const components=graph.components??{};
  object(components,null,'components');
  const used=new Set();
  const materials=graph.materials??{},finishes=new Set();
  object(materials,null,'materials');
  expect(Object.keys(materials).length<=32,'material budget');
  let atlases=0;
  for (const spec of Object.values(materials)) {
    object(spec,graphCapabilities.materials.fields,'material');
    for (const [key,value] of Object.entries(spec)) {
      if (key==='texture') {
        object(value,value.type==='png'?['type','asset','tile']:['type','accent','seed','tile'],'texture');
        expect(patterns.includes(value.type),'unsupported texture');
        if(['oceanic','crater'].includes(value.type))expect(++atlases<=2,'atlas budget');
        if (value.type==='png') expect(typeof value.asset==='string'&&hash.test(value.asset),'texture digest');
        if (value.seed!==undefined) integer(value.seed,0,65535);
        if (value.accent!==undefined) expect(typeof value.accent==='string'&&color.test(value.accent),'texture tint');
        if (value.tile!==undefined) expect(Array.isArray(value.tile)&&value.tile.length===2&&
          value.tile.every(t=>bounded(t)>0&&t<=64),'texture repeat');
      } else if (key==='color'||key==='emissive') expect(typeof value==='string'&&color.test(value),'material color');
      else expect(bounded(value)>=0 && value<=1,'material value');
    }
    expect(!spec.bump||spec.texture,'bump requires a texture');
  }
  function finish(key) {
    name(key);
    expect(Object.hasOwn(materials,key),'unknown material');
    finishes.add(key);
  }
  let joints=0,segments=0,rigs=0,shadows=0;
  let panels=0,texels=0;
  let portraits=0,skies=0,nodes=0,lights=0,points=0,particles=0,cost=0,textBytes=0;
  function expr(value,k=1,scope=variables) {
    cost+=k*checkExpression(value,scope);
    expect(cost<=400000,'expanded expression budget');
  }
  function visit(list,space,weight=1,depth=0) {
    expect(depth<=12 && Array.isArray(list)&&list.length,'missing nodes or excessive component depth');
    for (const node of list) {
      object(node,null,'node');
      const {type}=node;
      expect(typeof type==='string' && Object.hasOwn(registry[space],type),'unsupported '+space+' primitive '+type);
      object(node,(shared+' '+(space==='3d'?'z rx ry sz ':'')+registry[space][type]).split(' '),type);
      const repeat=node.repeat??1;
      integer(repeat,1,256);
      const k=weight*repeat;
      nodes+=k;
      expect(nodes<=1600,'expanded node budget');
      for (const [key,value] of Object.entries(node)) {
        if (numeric.has(key)) expr(value,k);
        if (flags.includes(key)) expect(typeof value==='boolean','boolean '+key);
        if (['stroke','emissive','color','ground'].includes(key)) expect(typeof value==='string' &&
          (color.test(value)||(space==='2d'&&key==='color'&&value==='none')),'expected #rrggbb');
      }
      if(node.cel!==undefined){
        object(node.cel,['eyes','ink','lid','look','brow','smile','open','speech'],'cel face');
        expect(node.cel.speech===undefined||typeof node.cel.speech==='boolean','cel speech');
        expect((portraits+=k)<=2&&node.points&&!node.terrain&&node.color,'cel face limit or surface');
        for(const key of ['eyes','ink'])expect(typeof node.cel[key]==='string'&&color.test(node.cel[key]),'cel color');
        for(const key of ['lid','look','brow','smile','open'])expr(node.cel[key],k);
      }
      if(type==='nebula')expect(k===1&&++skies<=1&&node.color!=='none','one sky per scene');
      if(node.bake!==undefined){
        expect(k===1&&Array.isArray(node.bake)&&node.bake.length>0&&node.bake.length<=601&&
          !['x','y','z','rx','ry','rz'].some(key=>Object.hasOwn(node,key)),'exclusive physical transform');
        let prev=-1;
        for(const row of node.bake){
          expect(Array.isArray(row)&&row.length===8&&row.every(Number.isSafeInteger)&&row[0]>prev&&
            (prev>=0||row[0]===0)&&row[0]<=600&&row.slice(1).every(v=>Math.abs(v)<=2000000)&&
            Math.abs(Math.hypot(...row.slice(4))-10000)<3,'invalid baked transform');
          prev=row[0];
        }
      }
      if (type==='group') visit(node.children,space,k,depth+1);
      if (type==='panel') {
        integer(node.pixels??256,16,1024);
        texels+=k*(node.pixels??256)**2;
        expect((panels+=k)<=64&&texels<=2**24,'drawings on surfaces');
        expect(depth<12,'drawing depth');
        visit(node.art,'2d',k,depth+1);
      }
      if (node.material!==undefined) finish(node.material);
      if (type==='rig') {
        const {bones,skins}=node;
        expect(Array.isArray(bones)&&bones.length>0&&bones.length<=48&&
          Array.isArray(skins)&&skins.length<=24,'rig structure');
        rigs+=k;joints+=k*bones.length;
        expect(rigs<=8&&joints<=192,'rig budget');
        const parents=new Map(),rest=new Map();
        for (const bone of bones) {
          object(bone,['name','parent','offset','rotation','shift','children'],'bone');
          name(bone.name);
          expect(!parents.has(bone.name)&&(parents.size?parents.has(bone.parent):bone.parent===undefined),
            'expected a single ordered bone tree');
          parents.set(bone.name,bone.parent);
          expect(Array.isArray(bone.offset)&&bone.offset.length===3&&bone.offset.every(x=>Math.abs(bounded(x))<=100),'bind position');
          rest.set(bone.name,bone.offset);
          for (const triple of [bone.rotation,bone.shift]) if (triple!==undefined) {
            expect(Array.isArray(triple)&&triple.length===3,'bone transform');
            for (const x of triple) expr(x,k);
          }
          if (bone.children!==undefined) visit(bone.children,space,k,depth+1);
        }
        for (const skin of skins) {
          object(skin,['chain','radii','flat','material','color'],'skin');
          const {chain,radii}=skin;
          expect(Array.isArray(chain)&&chain.length>=2&&chain.length<=24&&Array.isArray(radii)&&
            radii.length===chain.length&&radii.every(r=>bounded(r)>0&&r<=20),'skin profile');
          segments+=(chain.length-1)*k;
          expect(segments<=192,'skin budget');
          if (skin.material!==undefined) finish(skin.material);
          if (skin.flat!==undefined) expect(bounded(skin.flat)>=.02&&skin.flat<=5,'skin aspect');
          if (skin.color!==undefined) expect(typeof skin.color==='string'&&color.test(skin.color),'skin color');
          for (const [j,key] of chain.entries()) {
            expect(parents.has(key)&&(!j||(parents.get(key)===chain[j-1]&&Math.hypot(...rest.get(key))>.0001)),'skin chain');
            if (j>=2) {
              const a=rest.get(chain[j-1]),b=rest.get(key);
              expect(a.reduce((sum,x,i)=>sum+x*b[i],0)>-.99*Math.hypot(...a)*Math.hypot(...b),'reversed skin segment');
            }
          }
        }
      }
      if (node.gradient!==undefined) {
        const {line,stops}=node.gradient;
        object(node.gradient,['line','stops'],'gradient');
        expect(Array.isArray(line)&&line.length===4&&Array.isArray(stops)&&stops.length>=2&&stops.length<=12,'linear gradient');
        line.forEach(bounded);
        for (const stop of stops) {
          expect(Array.isArray(stop)&&stop.length===2&&bounded(stop[0])>=0&&stop[0]<=1&&
            typeof stop[1]==='string'&&/^#[a-f\d]{6}(?:[a-f\d]{2})?$/i.test(stop[1]),'invalid gradient stop');
        }
      }
      if (type==='use') {
        name(node.component);
        expect(Object.hasOwn(components,node.component),'unknown component');
        used.add(node.component);
        visit(components[node.component],space,k,depth+1);
      }
      if (type==='text') {
        expect(typeof node.text==='string' && node.text.length<=240,'invalid label');
        for (const [,key] of node.text.matchAll(/\{(\w+)\}/g)) expect(variables.has(key),'unknown text variable '+key);
        if (node.align!==undefined) expect(['left','center','right'].includes(node.align),'align');
        if(node.family!==undefined)expect(['sans','serif','mono','grotesk','plex','fable'].includes(node.family),'font family');
        if(node.fit!==undefined)integer(node.fit,12,2560);
        if(node.lines!==undefined)integer(node.lines,1,6);
        if(node.highlight!==undefined)expect(typeof node.highlight==='string'&&node.highlight.length<=60,'keyword');
        if(node.plate!==undefined)expect(typeof node.plate==='string'&&color.test(node.plate)&&node.align==='center'&&
          node.fit!==undefined&&node.text.length<=100&&!node.highlight&&node.reveal===undefined&&node.counter===undefined,'centered subtitle');
        if(node.accent!==undefined)expect(typeof node.accent==='string'&&color.test(node.accent),'accent');
        if (node.weight!==undefined) integer(node.weight,100,900);
        textBytes+=node.text.length*k;
        expect(textBytes<=24000,'text budget');
      }
      if (type==='image'||type==='model') expect(typeof node.asset==='string'&&hash.test(node.asset),'asset digest');
      if (['ambient','directional','point'].includes(type)) lights+=k;
      if (node.shadow) {
        shadows+=k;
        expect(shadows<=1,'at most one shadow light');
      }
      if (type==='particles') {
        integer(node.count,1,3000);
        particles+=k*node.count;
      }
      if (type==='surface'||type==='line3'||type==='path') {
        if (node.grid) {
          const {rows,columns,point}=node.grid;
          object(node.grid,['rows','columns','point'],'grid');
          expect(node.points===undefined && node.columns===undefined && Array.isArray(point)&&point.length===3,'surface grid');
          integer(rows,2,64); integer(columns,2,64);
          points+=rows*columns*k;
          for (const v of point) expr(v,k*rows*columns,gridVars);
        } else {
          expect(Array.isArray(node.points)&&node.points.length>=2,'points');
          if (type==='surface') {
            integer(node.columns,2,256);
            expect(node.points.length%node.columns===0 && node.points.length>=2*node.columns,'surface dimensions');
          }
          points+=node.points.length*k;
          for (const [j,point] of node.points.entries()) {
            expect(Array.isArray(point) && (type==='path'?(point.length===2||(j>0&&point.length===6)):point.length===3),'point dimensions');
            for (const v of point) expr(v,k);
          }
        }
      }
      expect(lights<=8 && points<=4096 && particles<=5000 && cost<=400000,'resource budget exceeded');
    }
  }
  expect(Array.isArray(graph.layers)&&graph.layers.length>=1&&graph.layers.length<=10,'layers');
  let mattes=0,realms=0;
  for (const layer of graph.layers) {
    if (layer.space==='realm') {
      expect(++realms<=1,'one realm layer');
      expect(!layer.mix||mixes.includes(layer.mix),'blend mode');
      checkRealm(layer);
      continue;
    }
    if (layer.space==='matte') {
      object(layer,['space','view','grade','nodes','mix'],'layer');
      expect(++mattes<=1,'one matte layer');
      if (layer.mix!==undefined) expect(mixes.includes(layer.mix),'blend mode');
      const numbers=(given,fields,label)=>{
        object(given,Object.keys(fields),label);
        for (const [key,value] of Object.entries(given)) {
          if (typeof value==='number') expect(value>=fields[key].lo&&value<=fields[key].hi,label+' '+key+' range');
          expr(value,1,globals);
        }
      };
      numbers(layer.view??{},viewFields,'view');numbers(layer.grade??{},gradeFields,'grade');
      expect(Array.isArray(layer.nodes)&&layer.nodes.length>=1&&layer.nodes.length<=16,'1 to 16 plates');
      for (const node of layer.nodes) {
        object(node,null,'plate');
        const {type,id,kind,color:a,accent,warm,glow,...fields}=node;
        expect(typeof type==='string'&&Object.hasOwn(plates,type),'unsupported plate '+type);
        const spec=plates[type];
        expect(kind===undefined||spec.kinds?.includes(kind),'plate kind');
        for (const [key,tint] of Object.entries({color:a,accent,warm,glow})) if (tint!==undefined) expect(Object.hasOwn(spec.colors,key)&&typeof tint==='string'&&color.test(tint),'plate colour '+key);
        numbers(fields,spec.fields,type);
        nodes++;
      }
      expect(nodes<=1600,'expanded node budget');
      continue;
    }
    object(layer,layer.space==='3d'?['space','camera','nodes','pixel','blur','shade','mix']:['space','nodes','pixel','blur','shade','mix','relief','overlay'],'layer');
    if (layer.overlay!==undefined) expect(layer.space==='2d'&&layer.overlay===true,'overlay');
    expect(['2d','3d'].includes(layer.space),'coordinate space');
    if (layer.relief!==undefined) {
      const {relief}=layer;
      object(relief,['depth','side','key','rim','shadow','gloss','cast'],'relief');
      expect(bounded(relief.depth)>0&&relief.depth<=80&&[-1,1].includes(relief.side)&&[relief.key,relief.rim,relief.shadow].every(c=>typeof c==='string'&&color.test(c))&&
        [relief.gloss,relief.cast].every(v=>v===undefined||bounded(v)>=0&&v<=1)&&!layer.pixel&&!layer.shade,'relief');
    }
    if (layer.pixel!==undefined) integer(layer.pixel,2,40);
    if (layer.blur!==undefined) {expr(layer.blur,1,globals);expect(!layer.pixel,'choose pixel or blur');}
    if (layer.mix!==undefined) expect(mixes.includes(layer.mix),'blend mode');
    if (layer.shade!==undefined) {
      const {shade}=layer;
      object(shade,['side','size','light','shadow','strength','hard'],'shade');
      expect([-1,1].includes(shade.side)&&bounded(shade.size)>0&&shade.size<=80&&bounded(shade.strength)>=0&&shade.strength<=1&&
        [undefined,true,false].includes(shade.hard)&&[shade.light,shade.shadow].every(c=>typeof c==='string'&&color.test(c)),'shade');
    }
    if (layer.space==='3d') {
      object(layer.camera,camera.split(' '),'camera');
      expect(['perspective','orthographic'].includes(layer.camera.type),'camera type');
      for (const [key,value] of Object.entries(layer.camera)) if(key==='shutter')integer(value,0,180);
        else if(key!=='type')expr(value,1,globals);
    }
    visit(layer.nodes,layer.space);
  }
  expect(used.size===Object.keys(components).length,'unused component');
  expect(finishes.size===Object.keys(materials).length,'unused material');
  const scene={version:1,kind:'graph',params,graph,...(input.parent?{parent:input.parent}:{})};
  expect(new TextEncoder().encode(JSON.stringify(scene)+'\n').length<=graphLimit,'size limit');
  expect(dependencies(scene).length<=4,'asset count');
  return scene;
}

// Walk only validated graphs. Counts include instance multiplicity.
export function describeGraph(scene) {
  const caps=new Set([scene.kind]), assets=new Map();
  if (scene.graph?.startFrame!==undefined) caps.add('clock');
  if (scene.graph?.recipes) caps.add('recipe');
  if (scene.graph?.simulation) caps.add('simulation');
  if (scene.graph?.direction) caps.add('direction');
  if (scene.graph?.direction?.lens) caps.add('lens');
  if (scene.graph?.direction?.world) {caps.add('world');caps.add(scene.graph.direction.world.biome)}
  const world=scene.graph?.direction?.world;
  if (world?.channels||world?.bend!==undefined) caps.add('watercourse');
  if (scene.graph?.motion?.some(m=>m.orbit)) caps.add('orbit-gait');
  if (scene.graph?.motion?.some(m=>m.proportions!==undefined)) caps.add('proportional-gait');
  if (scene.graph?.motion?.some(m=>m.journey)) caps.add('journey');
  if (scene.graph?.credits?.length) caps.add('credits');
  if (scene.asset) assets.set(scene.asset,{hash:scene.asset,kind:'image',instances:1});
  for (const track of scene.graph?.motion??[]) {caps.add('motion');caps.add(track.type);}
  for (const material of Object.values(scene.graph?.materials??{})) {
    caps.add('pbr');
    if (material.texture) {
      if(['frost','strata','brushed'].includes(material.texture.type))caps.add('studio-mesh');
      if(['celHair','dermis','filament','oceanic','crater'].includes(material.texture.type))caps.add('surface-light');
      caps.add('texture');caps.add(material.texture.type);
      const digest=material.texture.asset;
      if (digest) {
        const entry=assets.get(digest)??{hash:digest,kind:'image',instances:0};
        entry.instances++;assets.set(digest,entry);
      }
    }
  }
  function walk(nodes,k) {
    for (const node of nodes) {
      caps.add(node.type);
      if(node.type==='text'&&node.stroke)caps.add('text-outline');
      if(['grotesk','plex','fable'].includes(node.family))caps.add('typeface');
      if(['annulus','shard'].includes(node.type))caps.add('studio-mesh');
      if(node.bake)caps.add('baked-motion');
      if(node.gradient?.stops.some(stop=>stop[1].length===9))caps.add('gradient-alpha');
      const count=k*(node.repeat??1);
      if (node.repeat) caps.add('repeat');
      if (node.clipTime!==undefined) caps.add('clip');
      if (node.shadow) caps.add('shadow');
      if (node.asset) {
        const entry=assets.get(node.asset)??{hash:node.asset,kind:node.type,instances:0};
        expect(entry.kind===node.type,'incompatible asset roles');
        entry.instances+=count;
        assets.set(node.asset,entry);
      }
      if (node.children) walk(node.children,count);
      if (node.bones) {
        caps.add('skeletal');
        if (node.skins.length) caps.add('skinning');
        for (const bone of node.bones) if (bone.children) walk(bone.children,count);
      }
      if (node.component) walk(scene.graph.components[node.component],count);
    }
  }
  for (const layer of scene.graph?.layers??[]) {
    caps.add(layer.space);
    if (layer.space==='realm') {caps.add('realm');if(typeof layer.place==='object'||layer.cast.some(a=>a.person)) caps.add('typeface');continue}
    if (layer.space==='matte') {for (const node of layer.nodes) caps.add('plate-'+node.type);continue}
    if (layer.relief) caps.add('relief');
    if (layer.overlay) caps.add('overlay');
    if (layer.pixel) caps.add('pixel');
    if (layer.blur) caps.add('blur');
    if (layer.shade||layer.mix) caps.add('grading');
    if (layer.camera) caps.add(layer.camera.type);
    if(layer.camera?.shutter)caps.add('motion-blur');
    walk(layer.nodes,1);
  }
  return {capabilities:[...caps].sort(),assets:[...assets.values()].sort((a,b)=>a.hash<b.hash?-1:1),
    components:Object.keys(scene.graph?.components??{})};
}

export const dependencies=scene=>describeGraph(scene).assets;
