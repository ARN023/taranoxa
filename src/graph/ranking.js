import {construct} from './recipes.js';
import {existsSync} from 'node:fs';
import {join} from 'node:path';
import {SceneLibrary} from '../scene/library.js';
import {fields} from '../scene/spec.js';
import {pieceKinds,selectPiece} from './pieces.js';

export const criteria=['kind','query','space','requires','values','style','licenses','maxAssets','avoid','limit','budget'];
function words(value) {
  return new Set(value.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean));
}
function tokens(list) {
  if (!Array.isArray(list)||list.length>16||!list.every(x=>typeof x==='string'&&x.length<=96)) throw new Error('Expected up to 16 terms');
  return list;
}

// Only actual selected nodes count. Tags can improve relevance, never grant
// a missing capability or override a rejection, range or license constraint.
function features(data,kind) {
  const caps=new Set([data.space,kind]);
  let cost=0;
  function walk(nodes,count) {
    for (const n of nodes) {
      const k=count*(n.repeat??1);
      cost+=k;
      caps.add(n.type);
      if (n.skins?.length) caps.add('skinning');
      if (n.clipTime!==undefined) caps.add('clip');
      if (n.children||n.component) walk(n.children??data.components[n.component],k);
      for (const b of n.bones??[]) if (b.children) walk(b.children,k);
    }
  }
  if (Array.isArray(data.value)) walk(data.value,1);
  if (kind==='recipe') walk(construct(data.value).nodes,1);
  if(kind==='simulation'){
    for(const b of data.value.bodies){caps.add(b.radius?'sphere':'box');cost+=2+(b.stripe?1:0)}
    for(const j of data.value.joints??[])caps.add(j.kind);
  }
  if(kind==='direction'&&data.value.world){caps.add('world');caps.add(data.value.world.biome)}
  if (kind==='camera') caps.add(data.value.type);
  for (const m of [...Object.values(data.materials),data.value]) {
    if (m.texture) {caps.add('texture');caps.add(m.texture.type);}
  }
  for (const track of data.motion) caps.add(track.type);
  return {caps,cost};
}

export function rankPieces(path,filter) {
  fields(filter,criteria,'selection criteria');
  const {kind,query='',requires=[],values={},space,style=[],licenses=[],avoid=[],limit=3,budget=2400,maxAssets=4}=filter;
  if (!pieceKinds.includes(kind)||typeof query!=='string'||query.length>96||
      space!==undefined&&!['2d','3d'].includes(space)||!Number.isInteger(limit)||limit<1||limit>8||
      !Number.isInteger(budget)||budget<256||budget>8192||!Number.isInteger(maxAssets)||maxAssets<0||maxAssets>4)
    throw new Error('Invalid selection constraints');
  for (const list of [requires,style,licenses,avoid]) tokens(list);
  fields(values,Object.keys(values),'desired parameters');
  const terms=words(query);
  const eligible=[],seen=new Set();
  if (!existsSync(join(path,'.taranoxa.sqlite'))) return {decision:'generate',scanned:0,results:[]};
  const library=new SceneLibrary(path);
  let scanned=0;
  try {
    for (let offset=0;offset<60;offset+=20) {
      const page=library.pieces({kind,offset});
      scanned+=page.length;
      for (const p of page) {
        if (avoid.includes(p.digest)||space&&p.space!==space&&p.space!=='any'||p.assets.length>maxAssets||
            licenses.length&&!licenses.includes(p.license)) continue;
        const termsHere=words([p.name,...p.tags].join(' '));
        const matches=[...terms].filter(k=>termsHere.has(k)).length;
        if (terms.size&&!matches) continue;
        const item=library.get(p.ref);
        const data=selectPiece(item.scene,p.kind,p.select);
        const {caps,cost}=features(data,kind);
        if (!requires.every(c=>caps.has(c))) continue;
        let recipe;
        if (kind==='recipe') {
          try {recipe=construct(data.value,values);} catch {continue;}
        } else if (!Object.entries(values).every(([name,v])=>Number.isFinite(v)&&data.controls.some(([key,[a,b]])=>key===name&&v>=a&&v<=b))) continue;
        const styleHits=style.filter(s=>p.tags.includes(s)).length;
        const score=matches*100+styleHits*25+(item.review==='approved'?8:0)-p.assets.length*2-Math.min(5,cost/200);
        eligible.push({score,origin:p.ref,content:p.content,result:{name:p.name,digest:p.digest,license:p.license,
          controls:p.controls,...recipe?{params:data.value.params??{}}:{},matched:matches,styleHits,nodes:recipe?.count??cost,assets:p.assets.length}});
      }
      if (page.length<20) break;
    }
  } finally {library.close();}
  const results=[],origins=new Set();
  const response={decision:'generate',scanned,results};
  while (eligible.length&&results.length<limit) {
    const priority=c=>c.score-(origins.has(c.origin)?12:0);
    eligible.sort((a,b)=>priority(b)-priority(a)||a.result.digest.localeCompare(b.result.digest));
    const {content,origin,result}=eligible.shift();
    if (seen.has(content)) continue;
    results.push(result);
    if (Buffer.byteLength(JSON.stringify(response))>budget) {
      results.pop();
      if (!results.length) throw new Error('Selection exceeds context budget');
      break;
    }
    seen.add(content);
    origins.add(origin);
    response.decision='reuse';
  }
  return response;
}
