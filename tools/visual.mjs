import {createRuntime} from '../src/graph/runtime.js';
import {readBounded,parseJSON} from '../src/scene/files.js';
import {pngLimit,sha256} from '../src/scene/assets.js';

// Operator-controlled paths only. A single request file contains data, never flags.
async function main([project,request,...args]) {
  if (!project || !request) throw new Error('visual PROJECT REQUEST.json [--asset FILE] [--library ALIAS DIR] [--out DIR]');
  const libraries=new Map(),resources=new Map(),packs=new Map();
  let output=project;
  while (args.length) {
    const option=args.shift(),value=args.shift();
    if (!value) throw new Error('Expected option value');
    if (option==='--out') output=value;
    else if (option==='--pack'&&args.length&&/^[a-z][a-z0-9-]{0,47}$/.test(value)) packs.set(value,args.shift());
    else if (option==='--asset'&&resources.size<4) {
      const bytes=await readBounded(value,pngLimit);
      resources.set(sha256(bytes),bytes);
    } else if (option==='--library' && args.length && value!=='local' && /^[a-z][a-z0-9-]{0,47}$/.test(value)) {
      libraries.set(value,args.shift());
    } else throw new Error('Invalid host option or limit');
  }
  const run=createRuntime({project,output,libraries,resources,packs});
  const payload=request==='capabilities'?{version:1,op:request}:parseJSON(await readBounded(request,160*1024));
  return run(payload);
}

main(process.argv.slice(2)).then(result=>console.log(JSON.stringify({ok:true,...result})))
  .catch(error=>{console.error(JSON.stringify({ok:false,error:error.message}));process.exitCode=1;});
