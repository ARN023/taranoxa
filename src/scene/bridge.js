import {createHash} from 'node:crypto';
import {fields, parameterGuide, validateScene} from './spec.js';
import {numeric} from '../graph/schema.js';

export function fingerprint(input) {
  return createHash('sha256').update(JSON.stringify(validateScene(input))).digest('hex');
}

export function context(input) {
  const {kind, params,graph} = validateScene(input);
  if (graph) {
    const controls=graph.controls??{};
    const key=Object.keys(controls)[0]??'seconds';
    const [lo,hi]=controls[key]??[1,10];
    return {kind,params,editable:{integerRangesInclusive:{seconds:[1,10]},controls},
      ...(graph.recipes?{recipes:Object.fromEntries(Object.entries(graph.recipes).map(([k,v])=>[k,v.params??{}])),
        construction:'Use assembly.from with a promoted recipe for a new composition. Node patches affect only this instance.'}:{}),
      ...(graph.direction?{art:{look:graph.direction.look,quality:graph.direction.quality,
        subjects:graph.layers.flatMap(l=>(l.nodes??[]).map(n=>n.id).filter(Boolean)).slice(0,20)},
        revision:'Use nodes keyed by one listed subject for a targeted change to placement or opacity.'}:{}),
      task:graph.direction?'Return JSON with version, base and set or nodes. Preserve unrelated properties.':'Change only declared numeric controls or seconds. Return JSON with version, base and set.',
      example:{version:1,base:fingerprint(input),set:{[key]:params[key]===lo?hi:lo}}};
  }
  const editable = parameterGuide(kind);
  const guide = kind === 'image-card'
    ? 'zoom is the final centered scale in percent. The source PNG is fixed.'
    : kind === 'triangle-angles'
    ? 'apexX and apexY position vertex C in canvas pixels from the top left.'
    : 'Driver and follower are tooth counts. rpm is driver speed.';
  return {
    kind, params, editable,
    task: guide + ' Return only JSON as in example. Keep version and base. Set only changed parameters.',
    example: {version: 1, base: fingerprint(input), set: {tone: editable.tone.findLast(t => t !== params.tone)}},
  };
}

export function adapt(input, patch) {
  const source = validateScene(input);
  fields(patch, source.graph?['version','base','set','nodes']:['version', 'base', 'set'], 'patch');
  if (patch.version !== 1 || patch.base !== fingerprint(source)) throw new Error('Patch version or base mismatch');
  const set=source.graph && patch.set===undefined?{}:patch.set;
  fields(set, Object.keys(source.params), 'patch.set');
  if (source.graph && Object.hasOwn(patch,'nodes')) {
    const targets=new Map();
    function collect(nodes) {
      for (const node of nodes) {
        if (node.id) targets.set(node.id,node);
        if (node.children) collect(node.children);
        for (const bone of node.bones??[]) if (bone.children) collect(bone.children);
      }
    }
    for (const layer of source.graph.layers) collect(layer.nodes??[]);
    for (const nodes of Object.values(source.graph.components??{})) collect(nodes);
    fields(patch.nodes,[...targets.keys()],'patch.nodes');
    for (const [id,values] of Object.entries(patch.nodes)) {
      fields(values,[...numeric,'color','stroke','emissive','text','wireframe','unlit','material'],'node changes');
      Object.assign(targets.get(id),values);
    }
  }
  const next=validateScene({...source, params: {...source.params,...set}});
  if (fingerprint(next)===patch.base) throw new Error('No change');
  return validateScene({...next,parent:patch.base});
}
