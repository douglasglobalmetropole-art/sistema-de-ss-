'use strict';
// CGM_RELATORIO_GLOBAL_V73 — ponte exclusivamente de relatórios; não escreve no SISCOM/uMov.
function registrarCGMGlobal(app, deps){
 const {express, pool, normalizarCidade, siscomIndividual, siscomSameOrigin, gatewayCanWrite, siscomCreateJob, individualJobPayload, gatewayRest, retornoHistorico, getUmovXml, textoXml, normalizaCampo}=deps;
 const validTask=/^[1-9]\d{0,14}$/,validSlug=/^\d{2}-\d{2}-\d{6}-\d{2}$/,uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
 const allowed=new Set(['open','context','context-status','prepare','save','generate','generate-direct','reset','upload','photo','pdf-chunk']);
 const writes=new Set(['save','generate','reset','upload']);
 const keys=['retorno.servico_executado','retorno.materiais_bombeiro','retorno.pavimentacao'];
 const done=new Set(['concluido','concluído','completed','done','success']);
 const failed=new Set(['erro','error','failed','errored']);
 const cache=new Map();
 const err=(status,message)=>Object.assign(Error(message),{status});
 function str(x,max=30000){return typeof x==='string'?x.slice(0,max):'';}
 async function authorize(div,ss,tarefa){
  const key=div.codigo+'|'+ss+'|'+tarefa, now=Date.now();
  if((cache.get(key)||0)>now)return;
  // pool usa o contexto AsyncLocalStorage da divisão. Consultas por chave, sem join lento.
  const t=await pool.query({text:'SELECT loc_id,tss_id FROM u45468.task WHERE tsk_id=$1 LIMIT 1',values:[tarefa],query_timeout:6000});
  const task=t.rows[0];if(!task||Number(task.tss_id)!==50)throw err(404,'Tarefa concluída não encontrada.');
  const l=await pool.query({text:'SELECT loc_integrationid,loc_city FROM u45468.local WHERE loc_id=$1 LIMIT 1',values:[task.loc_id],query_timeout:6000});
  const x=l.rows[0];if(!x||String(x.loc_integrationid||'').trim()!==ss||!div.cidades.map(normalizarCidade).includes(normalizarCidade(x.loc_city||'')))throw err(403,'SS não pertence à divisão.');
  if(cache.size>=256)cache.delete(cache.keys().next().value);cache.set(key,now+60000);
 }
 async function proxy(div,slug,tarefa,action,body){
  const base=String(process.env.CGM_GATEWAY_URL||''),secret=String(process.env.CGM_GATEWAY_SECRET||'');
  if(!/^https:\/\/(?:[a-z0-9-]+\.ngrok-free\.dev|cgm\.tail03048b\.ts\.net:10000)\/?$/i.test(base)||!(/^[a-f0-9]{64}$/.test(secret)))throw err(503,'Gateway de relatórios não configurado.');
  const raw=action==='upload'?body:Buffer.from(JSON.stringify(body||{}));
  if(!Buffer.isBuffer(raw)||raw.length>(action==='upload'?4*1024*1024:2*1024*1024))throw err(413,'Arquivo ou requisição acima do limite.');
  const r=await fetch(base.replace(/\/$/,'')+'/v1/global/'+div+'/'+slug+'/'+tarefa+'/'+action,{method:'POST',headers:{Authorization:'Bearer '+secret,'ngrok-skip-browser-warning':'true','Content-Type':action==='upload'?'application/octet-stream':'application/json','Content-Length':String(raw.length)},body:raw,redirect:'error',signal:AbortSignal.timeout(105000)});
  const buf=Buffer.from(await r.arrayBuffer());if(buf.length>4*1024*1024)throw err(502,'Resposta acima do limite.');
  let value;try{value=JSON.parse(buf.toString('utf8'));}catch{throw err(502,'Resposta inválida do Gateway.');}
  return {status:r.status,value};
 }
 async function getJob(id,operation,user,ss){
  if(!uuid.test(String(id||'')))throw err(400,'Identificador de consulta inválido.');
  const q=new URLSearchParams({select:'id,operation,status,result,payload',id:'eq.'+id,limit:'1'});
  if(process.env.CGM_QUEUE_BACKEND==='local')q.set('wait_ms','0');
  const j=(await gatewayRest('siscom_gateway_jobs?'+q))[0];
  if(!j||j.operation!==operation||j.payload?.numero_ss!==ss||j.payload?.__siscom_identity?.sid!==user.sid)throw err(403,'Consulta oficial não corresponde à SS ou à sessão.');
  const status=String(j.status||'').toLowerCase();
  if(failed.has(status))throw err(502,'Consulta oficial SISCOM falhou. Confira o worker.');
  return {ready:done.has(status),result:j.result};
 }
 async function getContext(body,user,ss){
  const [cad,evt]=await Promise.all([getJob(body.cadastro,'consultar_ss',user,ss),getJob(body.eventos,'consultar_eventos_ss',user,ss)]);
  return {ready:cad.ready&&evt.ready,cad:cad.result,evt:evt.result};
 }
 async function manifest(tarefa,ctx){
  let c=ctx.cad?.data??ctx.cad?.result??ctx.cad;
  if(Array.isArray(c))c=c.length===1?c[0]:null;
  if(!c||typeof c!=='object'||ctx.cad?.ok===false||ctx.evt?.ok===false)throw err(502,'Cadastro oficial indisponível.');
  const eventos=ctx.evt?.eventos??ctx.evt?.data?.eventos;
  if(!Array.isArray(eventos))throw err(502,'Histórico oficial indisponível.');
  const abertura=eventos.find(x=>Number(x.codigo)===1);
  const data=str(c.dataHoraRegistro)||str(abertura?.data_hora);
  if(!data)throw err(502,'Data de abertura não retornada pelo SISCOM.');
  const cadastro={dataHoraRegistro:data,instrucaoExecutar:str(c.instrucaoExecutar),usuario_cadastro:str(abertura?.usuario)};
  const ret={...await retornoHistorico(tarefa)};
  // Mesma complementação oficial utilizada por /api/retorno-equipe/:tarefa.
  if(keys.some(k=>!ret[k.split('.')[1]])){
   try{const xml=await getUmovXml('schedule',tarefa);const bloco=(xml.match(/<customFields\b[^>]*>([\s\S]*?)<\/customFields>/i)||[])[1]||xml;const campos={};let m;const re=/<([A-Za-z][\w.-]*)\b[^>]*>([\s\S]*?)<\/\1>/g;while((m=re.exec(bloco))){const v=textoXml(m[2]);if(v)campos[normalizaCampo(m[1])]=v;}
    const obter=(...nomes)=>nomes.map(normalizaCampo).map(n=>campos[n]||Object.entries(campos).find(([k])=>k.includes(n))?.[1]).find(Boolean)||'';
    ret.servico_executado ||=obter('cp_servicoexecutado','servicoexecutado');ret.materiais_bombeiro ||=obter('cp_material','materialusado','materiais');ret.pavimentacao ||=obter('cp_pavimentacao','pavimentacao');
   }catch{/* Campos sem informação não são inventados. */}
  }
  return {cadastro,retorno:Object.fromEntries(keys.map(k=>k.split('.')[1]).map(k=>[k,str(ret[k])]))};
 }
 app.post('/api/relatorio-global/:slug/:task/:action',express.raw({type:'application/octet-stream',limit:'4mb'}),async(req,res)=>{
  res.set('Cache-Control','no-store');res.set('X-Content-Type-Options','nosniff');
  try{
   const user=siscomIndividual(req),div=req.divisaoSS;
   if(!user)return res.status(401).json({error:'Faça login individual no SISCOM.'});
   if(!siscomSameOrigin(req)||!div)return res.status(403).json({error:'Origem ou divisão não autorizada.'});
   const {slug,task,action}=req.params;
   if(!validSlug.test(slug)||!validTask.test(task)||!allowed.has(action))throw err(400,'Identificação ou operação inválida.');
   if(writes.has(action)&&!gatewayCanWrite(req))throw err(403,'Seu perfil não permite editar relatórios.');
   const ss=slug.slice(0,2)+'/'+slug.slice(3),tarefa=Number(task);
   await authorize(div,ss,tarefa);
   const body=req.body||{};
   if(action==='context'){
    const [cad,evt]=await Promise.all(['consultar_ss','consultar_eventos_ss'].map(op=>siscomCreateJob(op,individualJobPayload(req,op,{numero_ss:ss}))));
    return res.json({cadastro:cad.id,eventos:evt.id});
   }
   if(action==='context-status'||action==='prepare'){
    const ctx=await getContext(body,user,ss);
    if(action==='context-status')return res.json({ready:ctx.ready});
    if(!ctx.ready)throw err(409,'Consultas oficiais ainda em andamento.');
    const x=await proxy(div.codigo,slug,task,'prepare',await manifest(tarefa,ctx));return res.status(x.status).json(x.value);
   }
   if(action==='generate-direct'){
    const x=await proxy(div.codigo,slug,task,'open',{});if(x.status!==200)return res.status(x.status).json(x.value);
    const d=x.value;const payload={revision:d.revision,fields:Object.fromEntries(keys.map(k=>[k,d.fields[k]??''])),photos:d.photos.map(({id,caption,rotation})=>({id,caption,rotation}))};
    const out=await proxy(div.codigo,slug,task,'generate',payload);return res.status(out.status).json(out.value);
   }
   if(action==='save'||action==='generate'){if(!body.fields||typeof body.fields!=='object'||Array.isArray(body.fields)||Object.keys(body.fields).some(k=>!keys.includes(k)))throw err(403,'Somente os campos de retorno podem ser editados.');}
   if(action==='upload'&&!Buffer.isBuffer(body))throw err(400,'Envie a imagem como arquivo binário.');
   const x=await proxy(div.codigo,slug,task,action,body);return res.status(x.status).json(x.value);
  }catch(e){console.warn('[CGM_GLOBAL_V73]',e.status||503,e.name);return res.status(e.status||503).json({error:e.status?e.message:'Relatório Global indisponível. Confira a conexão com o Gateway.'});}
 });
}
module.exports={registrarCGMGlobal};
