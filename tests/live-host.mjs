// Optional integration fixture. Start only with a new local evaluation directory.
// Captures this fixture's own structured requests and responses. No account data.
import {appendFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createSession,publicError} from '../src/graph/session.js';
import {serveStdio} from '../tools/agent-server.mjs';

const project=resolve(process.argv[2]);
const output=join(project,'artifacts');
mkdirSync(output,{recursive:true});
const session=createSession({project,output,allow:['schema','components','search','rank','generate','compose','plan','direct',
  'draft','commit','diagnose','cut','revise','submit','job','cancel','artifact','promote','export','validate','adapt','inspect']});
const log=(request,response)=>appendFileSync(join(project,'calls.jsonl'),JSON.stringify({request,response})+'\n');
try {
  await serveStdio({async execute(request){
    try {
      const response=await session.execute(request);
      log(request,request.op==='artifact'?{size:response.size,next:response.next,artifact:response.artifact}:response);
      return response;
    } catch(e) {log(request,{error:publicError(e)});throw e;}
  }});
} finally {await session.close();}
