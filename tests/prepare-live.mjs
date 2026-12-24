import {mkdirSync} from 'node:fs';
import {createRuntime} from '../src/graph/runtime.js';
const project=process.argv[2];
if (!project) throw new Error('Expected new directory');
mkdirSync(project);
const run=createRuntime({project});
for (const [id,shape,props,tags] of [
  ['prism','icosahedron',{radius:.83,metalness:.32,color:'#53dccc',roughness:.24},['crystal','aqua']],
  ['pearl','sphere',{radius:.46,color:'#ffaf52',roughness:.32},['amber','pearl']],
  ['arch','torus',{radius:1.3,tube:.08,metalness:.4,color:'#f5da85'},['ring','brass']],
]) {
  const {ref}=await run({version:1,op:'generate',id,intent:{seconds:1,subjects:[{id,kind:'shape',shape,props}]}});
  await run({version:1,op:'promote',ref,spec:{kind:'geometry',name:id,tags,select:{id},author:'synthetic fixture'}});
}
console.log('Prepared three isolated geometry components');
