import {createHash} from 'node:crypto';
// Credentials live in the launcher process only. No arbitrary credential destinations.
const adapters={
  Vikey:{base:'https://api.vikey.ai/v1',rates:{
    'openai/gpt-6-luna':[720,3600,144],
    'anthropic/haiku-5.5':[4500,18000,720],
    'openai/gpt-5.6-luna':[1080,9000,180]}},
  Ollama:{base:'http://127.0.0.1:11434/v1'}
};
const integer=(value,min,max)=>Number.isSafeInteger(value)&&value>=min&&value<=max;
const count=v=>integer(v,0,10000000)?v:null;
export function directorAI(read,request=fetch){
  let key='',busy=false,ready=false;
  let conf={provider:'Vikey',model:Object.keys(adapters.Vikey.rates)[0],budget:0,requests:1,output:4096,timeout:90};
  const history=[];
  const spent=()=>history.reduce((t,r)=>t+r.reserve,0);
  const status=()=>({adapters,conf,ready,configured:!!key,history,spent:spent()});
  async function remote(path,body){
    const url=adapters[conf.provider].base+path;
    let response;
    try{
      response=await request(url,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',
        ...(key?{Authorization:'Bearer '+key}:{})},body:body?JSON.stringify(body):undefined,
        redirect:'error',signal:AbortSignal.timeout(conf.timeout*1000)});
      if(response.ok){
        const out=JSON.parse((await read(response.body,body?256000:1048576)).toString('utf8'));
        if(key&&JSON.stringify(out).includes(key))throw Error();
        return out;
      }
      await response.body?.cancel();
    }catch(e){
      if(e.name==='TimeoutError')throw Error('Waktu tunggu AI habis. Perpendek bagian film atau tambah waktu tunggu.');
      if(e.cause?.code==='ECONNREFUSED'&&conf.provider==='Ollama')throw Error('Ollama belum berjalan. Buka Ollama dan periksa model lokal Anda.');
      throw Error('Jawaban layanan tidak terbaca. Periksa koneksi dan dukungan format layanan.')
    }
    if([401,403].includes(response.status)){ready=false;key='';throw Error('Akses AI ditolak. Periksa kunci dan izin akun (HTTP '+response.status+').')}
    if(response.status===429)throw Error('Kuota atau batas laju AI tercapai. Periksa akun sebelum mencoba kembali.');
    if(response.status===404)throw Error('Layanan atau model tidak ditemukan. Uji daftar model kembali.');
    throw Error('AI menolak permintaan (HTTP '+response.status+'). Periksa akses atau kuota.');
  }
  function price(prompt){
    if(!ready||typeof prompt!=='string')throw Error('Uji koneksi model lebih dahulu.');
    const bytes=Buffer.byteLength(prompt);
    if(!bytes||bytes>64000)throw Error('Gunakan bab yang lebih pendek.');
    const [input,output]=adapters[conf.provider].rates?.[conf.model]??[0,0];
    const reserve=Math.ceil(((bytes+1024)*input+conf.output*output)/1e6);
    if(history.length>=conf.requests)throw Error('Batas sesi tercapai. Periksa jumlah permintaan di Pengaturan AI.');
    if(reserve&&spent()+reserve>conf.budget)throw Error('Batas sesi belum cukup. Cadangan Rp'+reserve+' untuk satu permintaan. Periksa Pengaturan AI.');
    return {model:conf.model,reserve,bytes,digest:createHash('sha256').update(JSON.stringify([conf,prompt])).digest('hex')};
  }
  return async function action(q,prompt){
    if(q.op==='aiStatus')return status();
    if(busy)throw Error('Tunggu permintaan AI yang aktif.');
    if(q.op==='aiClear'){key='';ready=false;return status()}
    if(q.op==='aiTest'){
      const {provider,model,budget,requests,output,timeout}=q;
      if(!['Vikey','Ollama'].includes(provider)||typeof model!=='string'||!integer(budget,0,1000000)||
        !integer(requests,1,24)||!integer(output,2048,12288)||!integer(timeout,10,240))throw Error('Periksa batas AI.');
      if(provider==='Vikey'){
        if(!Object.hasOwn(adapters.Vikey.rates,model)||typeof q.key!=='string'||!(/^[!-~]{8,512}$/.test(q.key)||!q.key&&key))throw Error('Pilih model dan masukkan kunci Vikey.');
      }else if(!/^[a-zA-Z0-9_./:-]{1,90}$/.test(model))throw Error('Isi nama model lokal.');
      key=provider==='Vikey'?q.key||key:'';
      conf={provider,model,budget,requests,output,timeout};
      ready=false;busy=true;
      try{
        const result=await remote('/models');
        if(!Array.isArray(result?.data)||!result.data.some(v=>v?.id===model))throw Error('Model tidak tercantum dalam akun atau server ini.');
        ready=true;
        return status();
      }finally{busy=false;if(!ready)key=''}
    }
    if(q.op==='aiQuote')return price(prompt);
    if(q.op!=='aiSend')throw Error('Unknown AI action');
    const quote=price(prompt);
    if(q.approve!==true||q.digest!==quote.digest||q.model!==quote.model||q.reserve!==quote.reserve)throw Error('Periksa biaya dan setujui satu permintaan.');
    busy=true;
    const record={...quote,when:Date.now(),state:'failed'};
    // Keep the entire reservation, including for network failures. Never retry invisibly.
    history.push(record);
    try{
      const data=await remote('/chat/completions',{model:conf.model,max_tokens:conf.output,
        messages:[{role:'user',content:prompt}],stream:false});
      if(data?.choices?.[0]?.finish_reason==='length')throw Error('Jawaban terpotong. Minta bagian lebih pendek atau naikkan batas keluaran setelah memeriksa biaya.');
      const result=data?.choices?.[0]?.message?.content;
      record.input=count(data?.usage?.prompt_tokens);
      record.cached=count(data?.usage?.prompt_tokens_details?.cached_tokens);
      record.output=count(data?.usage?.completion_tokens);
      if(typeof result!=='string'||!result.trim()||Buffer.byteLength(result)>48000)throw Error('Jawaban kosong atau lebih dari 48 KB. Bagi film menjadi bab.');
      record.state='received';
      return {result,record};
    }finally{record.ms=Date.now()-record.when;busy=false}
  };
}
