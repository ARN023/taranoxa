import {directorAI} from './director-ai.mjs';
import {createServer} from 'node:http';
import {randomBytes,randomUUID,timingSafeEqual} from 'node:crypto';
import {open,readFile,lstat} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {homedir} from 'node:os';
import {once} from 'node:events';
import {spawn,spawnSync} from 'node:child_process';
import {join,basename} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {limit as archiveLimit} from './portable.mjs';
import {catalog,starters} from './catalog.mjs';
import {bundleCanvas} from '../tools/scene-bundle.mjs';
import {actors as realmActors,checkNeed} from '../src/realm/spec.js';
import {faces} from './wardrobe.mjs';
import {workshop} from '../src/realm/workshop.js';
import {browserPath} from '../tools/canvas-render.mjs';
import {parseJSON} from '../src/scene/files.js';
import {publicError} from '../src/graph/session.js';

function launch(target){
  const win=process.platform==='win32',browser=target.startsWith('http://127.0.0.1:');
  let cmd=process.platform==='darwin'?'open':'xdg-open',args=[target];
  if(win){
    cmd=join(process.env.SystemRoot,'explorer.exe');
    if(browser){
      // Some Windows protocol handlers return success without opening the page.
      const roots=[process.env.ProgramFiles,process.env['ProgramFiles(x86)']].filter(Boolean);
      const installed=roots.flatMap(d=>['Google/Chrome/Application/chrome.exe','Microsoft/Edge/Application/msedge.exe']
        .map(file=>join(d,file))).find(existsSync);
      let exe=installed;
      if(!exe)try{exe=browserPath()}catch{}
      if(exe){cmd=exe;args=['--new-window',target]}
    }
  }
  const child=spawn(cmd,args,{stdio:'ignore',detached:true});
  child.on('error',()=>console.error(browser?'Could not open the browser. Check Chrome or Edge and restart.':'Open Taranoxa Workbench in your home folder.'));
  child.unref();
}
import {hasNarrator} from './narrator.mjs';
function system(){
  const probe=(cmd,arg,needle)=>{const p=spawnSync(cmd,[arg],{timeout:7000,windowsHide:true,encoding:'utf8'});
    return p.status===0&&p.stdout.includes(needle)};
  let browser=false;
  try{browser=!!browserPath()}catch{}
  return {browser,narrator:hasNarrator(),ffmpeg:probe(process.env.TARANOXA_FFMPEG||'ffmpeg','-encoders','libx264'),
    ffprobe:probe(process.env.TARANOXA_FFPROBE||'ffprobe','-version','ffprobe'),node:process.version};
}
async function bytes(stream,limit){
  let size=0;
  const parts=[];
  for await(const chunk of stream){
    size+=chunk.length;
    if(size>limit)throw Error('File is too large.');
    parts.push(chunk);
  }
  return Buffer.concat(parts);
}
function assistant(){
  // The host selects one endpoint at launch. No credentials enter page state.
  const endpoint=process.env.TARANOXA_CHAT_URL||'http://127.0.0.1:11434/v1/chat/completions';
  const secret=process.env.TARANOXA_CHAT_KEY;
  delete process.env.TARANOXA_CHAT_KEY;
  const url=new URL(endpoint),local=url.hostname==='127.0.0.1';
  if(url.username||url.password||url.search||url.hash||(!local&&url.protocol!=='https:')||!['https:','http:'].includes(url.protocol))
    throw Error('Use HTTPS or a loopback chat endpoint.');
  return {provider:url.origin,async ask({model,prompt}){
    if(typeof model!=='string'||!/^[a-zA-Z0-9._:/-]{1,96}$/.test(model)||typeof prompt!=='string'||!prompt.trim()||prompt.length>12000)
      throw Error('Enter a model name and a prompt under 12,000 characters.');
    try{
      const r=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(120000),
        headers:{'content-type':'application/json',...secret?{authorization:'Bearer '+secret}:{}},
        body:JSON.stringify({model,stream:false,messages:[{role:'user',content:prompt}]})});
      if(r.ok){
        const text=parseJSON(await bytes(r.body,160*1024)).choices?.[0]?.message?.content;
        if(typeof text==='string')return {text};
      }
    }catch{}
    throw Error('No usable response. Check the model, endpoint and host authorization.');
  }};
}
export async function startWorkbench({root=join(homedir(),'Taranoxa Workbench'),openWindow=false,voiceRequest}={}){
  // Child processes must not inherit the key.
  const voiceKey=process.env.ELEVENLABS_API_KEY??'';
  delete process.env.ELEVENLABS_API_KEY;
  const director=directorAI(bytes),ai=assistant(),health=system(),artifacts=new Map();
  const secret=randomBytes(32).toString('base64url');
  const bearer=Buffer.from('Bearer '+secret);
  const staticFiles=new Map([['/player.js',['text/javascript',await bundleCanvas(false,true)]]]);
  for(const [path,type] of [['index.html','text/html'],['studio.css','text/css'],['studio.js','text/javascript'],['atelier.js','text/javascript'],['guide.js','text/javascript'],['guide.css','text/css'],['app.html','text/html'],['app.css','text/css'],['app.js','text/javascript'],['soundtrack.mjs','text/javascript'],['spots.mjs','text/javascript'],['acting.mjs','text/javascript'],['speech.mjs','text/javascript'],['dialogue.mjs','text/javascript'],['cast.mjs','text/javascript'],['delivery.mjs','text/javascript']]){
    staticFiles.set(path==='index.html'?'/':path==='app.html'?'/studio':'/'+path,[type,await readFile(new URL(path,import.meta.url))]);
  }
  // The cast list checks described people, in the page as well as here.
  for(const file of ['look.js','roster.js'])staticFiles.set('/src/realm/'+file,['text/javascript',await readFile(new URL('../src/realm/'+file,import.meta.url))]);
  for(const face of ['cormorant-garamond','caveat','ibm-plex-mono','source-sans-3','space-grotesk','plus-jakarta-sans']){
    const path='/press/'+face+'.woff2';
    staticFiles.set(path,['font/woff2',await readFile(new URL('.'+path,import.meta.url))]);
  }
  for(const name of ['style','kota','neon','imut',...faces.flatMap(f=>['kota-'+f,'imut-'+f,'kabut-'+f]),...Object.keys(realmActors)])staticFiles.set('/press/realm/'+name+'.jpg',['image/jpeg',await readFile(new URL('./press/realm/'+name+'.jpg',import.meta.url))]);
  const realm=workshop(join(root,'realm'));
  for(const file of ['paper','camera','valley','postmark']){
    const path='/press/'+file+'.svg';
    staticFiles.set(path,['image/svg+xml',await readFile(new URL('.'+path,import.meta.url))]);
  }
  for(const [file] of starters)staticFiles.set('/'+file+'.jpg',['image/jpeg',await readFile(new URL('../docs/gallery/'+file+'.jpg',import.meta.url))]);
  async function register(file){
    if(artifacts.size>=128)throw Error('Restart Workbench for more exports.');
    const ticket=randomUUID(),s=await lstat(file);
    if(!s.isFile()||s.nlink!==1)throw Error('Invalid output');
    artifacts.set(ticket,{file,s});
    return {ticket,name:basename(file),size:s.size};
  }
  const app=catalog(root,register,launch,dir=>({mcpServers:{taranoxa:{command:process.execPath,
    args:[fileURLToPath(new URL('./mcp.mjs',import.meta.url)),dir]}}}),{voiceKey,request:voiceRequest});
  let active=0,origin;
  const server=createServer({requestTimeout:20000,maxHeaderSize:8192},async(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('Content-Security-Policy',"default-src 'none'; font-src 'self'; connect-src 'self'; img-src 'self' data: blob:; media-src blob:; script-src 'self'; style-src 'self' 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'");
    function reply(code,data){res.writeHead(code,{'Content-Type':'application/json'});res.end(JSON.stringify(data))}
    if('http://'+req.headers.host!==origin||req.headers.origin&&req.headers.origin!==origin)return reply(403,{});
    if(req.method==='GET'&&staticFiles.has(req.url)){
      const [type,data]=staticFiles.get(req.url);
      res.writeHead(200,{'Content-Type':type+'; charset=utf-8'});return res.end(data);
    }
    const auth=Buffer.from(req.headers.authorization??'');
    if(req.method!=='POST'||req.headers.origin!==origin||auth.length!==bearer.length||!timingSafeEqual(auth,bearer))return reply(403,{});
    if(active>=4)return reply(429,{error:'Busy. Try again.'});
    active++;
    try{
      if(req.url==='/file'){
        const item=artifacts.get((await bytes(req,48)).toString());
        if(!item)throw Error('Unknown artifact');
        const handle=await open(item.file,'r');
        try{
          const s=await handle.stat();
          if(!['dev','ino','size','mtimeMs','nlink'].every(k=>s[k]===item.s[k]))throw Error('Output changed');
          // The page names the file itself. Download managers seize replies marked as attachments,
          // and the page would wait forever.
          res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':s.size});
          const {pipeline}=await import('node:stream/promises');
          await pipeline(handle.createReadStream(),res);
        }finally{await handle.close()}
        return;
      }
      if(req.url==='/realm'){
        const {prepare,need}=parseJSON(await bytes(req,400000));
        if(prepare){
          if(!Array.isArray(prepare)||prepare.length>200)throw Error('Terlalu banyak permintaan.');
          for(const item of prepare.map(checkNeed))realm.get(item).catch(()=>{});
          return reply(200,{});
        }
        const made=await realm.get(checkNeed(need));
        res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':made.length});
        return res.end(made);
      }
      if(req.url==='/voice')return reply(200,await app.action({op:'voice',pid:req.headers['x-project']},await bytes(req,11520044)));
      if(req.url==='/speech')return reply(200,await app.action({op:'takeKeep',draft:req.headers['x-draft']},await bytes(req,25000000)));
      if(req.url==='/take'){
        const sound=await app.action({op:'takeSound',id:(await bytes(req,48)).toString()});
        res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':sound.length});
        return res.end(sound);
      }
      if(req.url==='/restoreFilm')return reply(200,await app.action({op:'restoreFilm'},parseJSON(await bytes(req,archiveLimit))));
      if(req.url==='/pack'||req.url==='/png'){
        const upload=await bytes(req,req.url==='/png'?2097152:8585216);
        return reply(200,await app.action({op:'upload',pid:req.headers['x-project'],png:req.url==='/png'},upload));
      }
      if(req.url!=='/v1'||req.headers['content-type']!=='application/json')return reply(400,{error:'Expected JSON'});
      const q=parseJSON(await bytes(req,160*1024));
      if(['upload','restoreFilm','voice','takeKeep','takeSound'].includes(q.op))throw Error('Choose a file');
      if(q.op==='system')return reply(200,{...health,provider:ai.provider});
      if(['aiStatus','aiTest','aiClear','aiQuote','aiSend'].includes(q.op)){
        const prompt=['aiQuote','aiSend'].includes(q.op)?(await app.action({...q,op:'filmPrompt'})).prompt:undefined;
        return reply(200,await director(q,prompt));
      }
      if(q.op==='chat')return reply(200,await ai.ask(q));
      reply(200,await app.action(q));
    }catch(e){
      if(!res.headersSent)reply(400,{error:publicError(e)});else res.destroy();
    }finally{active--}
  });
  server.maxConnections=12;
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  origin='http://127.0.0.1:'+server.address().port;
  // The launcher opens the studio. The classic Workshop stays at the root.
  const url=origin+'/#'+secret,studio=origin+'/studio#'+secret;
  if(openWindow)launch(studio);
  return {url,studio,async close(){server.close();server.closeAllConnections();await app.close()}};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const app=await startWorkbench({openWindow:true});
  console.log('TARANOXA Workbench is running. Keep this window open. Press Ctrl+C to quit.');
  if(process.stdin.isTTY){
    console.log('Press Enter to reopen the browser.');
    process.stdin.setEncoding('utf8');
    process.stdin.on('data',chunk=>{if(chunk.includes('\n'))launch(app.studio)});
  }
  for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>{
    process.stdin.pause();
    app.close().catch(()=>{process.exitCode=1});
  });
}
