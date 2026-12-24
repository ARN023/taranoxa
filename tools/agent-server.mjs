import {createServer} from 'node:http';
import {timingSafeEqual} from 'node:crypto';
import {once} from 'node:events';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {mkdir} from 'node:fs/promises';
import {createSession,publicError} from '../src/graph/session.js';
import {parseJSON} from '../src/scene/files.js';
import {SceneLibrary} from '../src/scene/library.js';

const limit=160*1024;
export async function startLocal(session,token,port=0) {
  if (typeof token!=='string'||!/^[A-Za-z0-9_-]{32,128}$/.test(token)) throw new Error('Provide a random local token (32–128 base64url characters)');
  const expected=Buffer.from('Bearer '+token);
  let busy=false;
  const server=createServer({maxHeaderSize:8192,requestTimeout:10000,headersTimeout:8000},async(req,res)=>{
    function reply(code,body) {
      res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
      res.end(JSON.stringify(body));
    }
    const auth=Buffer.from(req.headers.authorization??'');
    if (req.headers.host!=='127.0.0.1:'+server.address().port||req.headers.origin!==undefined||
        auth.length!==expected.length||!timingSafeEqual(auth,expected)) return reply(403,{ok:false});
    if (req.url!=='/v1'||req.method!=='POST'||req.headers['content-type']!=='application/json') return reply(400,{ok:false});
    if (busy) return reply(429,{ok:false});
    busy=true;
    try {
      const chunks=[];
      let length=0;
      for await (const chunk of req) {
        length+=chunk.length;
        if(length>limit) return reply(413,{ok:false});
        chunks.push(chunk);
      }
      const result=await session.execute(parseJSON(Buffer.concat(chunks)));
      reply(200,{ok:true,...result});
    } catch(error) {reply(400,{ok:false,error:publicError(error)});}
    finally {busy=false;}
  });
  server.maxConnections=8;
  server.listen(port,'127.0.0.1');
  await once(server,'listening');
  return server;
}

export function mcpDispatcher(session,options={}) {
  let initialized=false,ready=false;
  return async message=>{
    const {method,id,params}=message??{};
    const reply={jsonrpc:'2.0',id:id??null};
    const fail=(code,message)=>({...reply,error:{code,message}});
    if (message?.jsonrpc!=='2.0'||typeof method!=='string'||
        (id!==undefined&&typeof id!=='string'&&!Number.isSafeInteger(id))) return fail(-32600,'Invalid Request');
    if (id===undefined) {
      if (method==='notifications/initialized'&&initialized&&!ready) {ready=true;options.onReady?.()}
      return;
    }
    if (method==='ping') return {...reply,result:{}};
    if (method==='initialize') {
      if (initialized||typeof params?.protocolVersion!=='string') return fail(-32602,'Invalid initialization');
      initialized=true;
      return {...reply,result:{protocolVersion:'2025-06-18',capabilities:{tools:{listChanged:false}},
        serverInfo:{name:'taranoxa-local',version:'0.4.0-alpha.10'}}};
    }
    if (!ready) return fail(-32002,'Not initialized');
    if (method==='tools/list') return {...reply,result:{tools:[{
      name:'taranoxa',description:options.description??'Local visual runtime. Start with version 1 and op schema. Use topic art for style, camera and compact draft/commit. See recipes for assembly, staging and refine. Use submit for rendering. Use op picture with a completed preview ticket to see the image.',
      inputSchema:{type:'object',required:['version','op'],properties:{version:{type:'integer',const:1},op:{type:'string'}},additionalProperties:true}
    }]}};
    if (method!=='tools/call') return fail(-32601,'Method not found');
    if (params?.name!=='taranoxa'||!params.arguments) return fail(-32602,'Invalid tool');
    const content=text=>[{type:'text',text}];
    try {
      const args=params.arguments;
      if (args.op==='picture'&&args.version===1) {
        const chunks=[];
        let offset=0;
        do {
          const page=await session.execute({version:1,op:'artifact',ticket:args.ticket,offset});
          if (!page.artifact.endsWith('.png')||page.size>4194304) throw new Error('Expected a preview ticket');
          chunks.push(Buffer.from(page.base64,'base64'));
          offset=page.next;
        } while (offset!==null);
        return {...reply,result:{content:[{type:'image',mimeType:'image/png',data:Buffer.concat(chunks).toString('base64')}]}};
      }
      const result=await session.execute(params.arguments);
      return {...reply,result:{content:content(JSON.stringify(result))}};
    } catch(error) {return {...reply,result:{isError:true,content:content(publicError(error))}};}
  };
}

export async function serveStdio(session,input=process.stdin,output=process.stdout,options={}) {
  const dispatch=mcpDispatcher(session,options);
  let line=Buffer.alloc(0);
  for await (const chunk of input) {
    let start=0;
    while (start<chunk.length) {
      const end=chunk.indexOf(10,start);
      const part=chunk.subarray(start,end<0?chunk.length:end);
      if (line.length+part.length>limit) throw new Error('MCP message limit');
      line=Buffer.concat([line,part]);
      if (end<0) break;
      let reply;
      try {reply=await dispatch(parseJSON(line));}
      catch {reply={jsonrpc:'2.0',id:null,error:{code:-32700,message:'Parse error'}};}
      if (reply&&!output.write(JSON.stringify(reply)+'\n')) await once(output,'drain');
      start=end+1;line=Buffer.alloc(0);
    }
  }
}

async function main([mode,project,...args]) {
  if (!project||!['http','mcp'].includes(mode)) throw new Error('agent-server http|mcp PROJECT [--pack ALIAS FILE] [--library ALIAS PROJECT]');
  const packs=new Map(),libraries=new Map();
  while(args.length) {
    const [flag,key,location]=args.splice(0,3);
    if (!location||!['--pack','--library'].includes(flag)||key==='local'||!/^[a-z][a-z0-9-]{0,47}$/.test(key)) throw new Error('Invalid grant');
    (flag==='--pack'?packs:libraries).set(key,location);
  }
  new SceneLibrary(project,{create:true}).close();
  const output=join(project,'artifacts');
  await mkdir(output,{recursive:true});
  const session=createSession({project,packs,libraries,output});
  let server;
  async function close() {
    server?.close();
    await session.close();
  }
  for (const name of ['SIGINT','SIGTERM']) process.once(name,()=>{process.stdin.destroy();void close();});
  try {
    if (mode==='mcp') await serveStdio(session);
    else {
      server=await startLocal(session,process.env.TARANOXA_LOCAL_TOKEN);
      console.log(JSON.stringify({url:'http://127.0.0.1:'+server.address().port+'/v1'}));
      await once(server,'close');
    }
  } finally {await close();}
}
if (process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch(e=>{console.error(publicError(e));process.exitCode=1;});
}
