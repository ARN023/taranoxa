import {createSession} from '../src/graph/session.js';
import {serveStdio} from '../tools/agent-server.mjs';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';
import {statSync,openSync,futimesSync,closeSync,unlinkSync} from 'node:fs';
const project=resolve(process.argv[2]);
if(!statSync(project).isDirectory())throw Error('Unknown project');
const session=createSession({project,allow:['schema','capabilities','search','inspect','rank','components','validate','diagnose']});
// Presence is advisory. No request payloads or client names are recorded.
const marker=resolve(project,'..','.mcp-'+project.split(/[\\/]/).at(-1)+'-'+randomUUID());
let fd,timer;
function onReady(){
  try{fd=openSync(marker,'wx',0o600)}catch{return}
  timer=setInterval(()=>{
    const now=new Date();
    try{futimesSync(fd,now,now)}catch{clearInterval(timer)}
  },4000);
  timer.unref();
}
try{
  await serveStdio(session,process.stdin,process.stdout,{onReady,
    description:'Read-only TARANOXA project. Use version 1 with op schema, capabilities, search, inspect, rank, components, validate or diagnose.'});
}finally{
  clearInterval(timer);
  if(fd!==undefined){closeSync(fd);try{unlinkSync(marker)}catch{}}
  await session.close();
}
