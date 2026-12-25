import {registry} from './schema.js';
import {validateScene} from '../scene/spec.js';
import {lowerIntent,enforceBudget} from './intent.js';

// Host extensions lower new primitives to portable, built-in data once. Consumers
// never install the author's code, and an extension cannot shadow a built-in.
export function createCompiler(extensions=new Map()) {
  const macros=new Map(extensions);
  for (const [key,expand] of macros) {
    if (typeof key!=='string'||!/^[a-z][a-z0-9-]{0,39}$/.test(key)||typeof expand!=='function'||
        Object.values(registry).some(items=>Object.hasOwn(items,key))) throw new Error('Invalid primitive registration');
  }
  function compile(input) {
    if (!macros.size) return validateScene(input);
    const scene=structuredClone(input);
    let remaining=1000;
    function lower(nodes,depth=0) {
      if (!Array.isArray(nodes)||depth>12) throw new Error('Invalid primitive expansion');
      return nodes.map(node=>{
        if (--remaining<0) throw new Error('Primitive expansion limit');
        if (macros.has(node.type)) {
          const built=macros.get(node.type)(node);
          if (macros.has(built?.type)) throw new Error('Expected a built-in node');
          node=built;
        }
        if (node.children) node.children=lower(node.children,depth+1);
        for (const bone of node.bones??[]) if (bone.children) bone.children=lower(bone.children,depth+1);
        return node;
      });
    }
    for (const layer of scene.graph.layers) if(layer.nodes)layer.nodes=lower(layer.nodes);
    for (const [key,nodes] of Object.entries(scene.graph.components??{})) scene.graph.components[key]=lower(nodes);
    return validateScene(scene);
  };
  compile.intent=(input,imports,base)=>{
    const scene=compile(lowerIntent(input,imports,base));
    return {scene,usage:enforceBudget(scene,input.budget)};
  };
  return compile;
}
