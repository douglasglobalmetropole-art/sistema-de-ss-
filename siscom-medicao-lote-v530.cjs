'use strict';
const crypto=require('node:crypto');
const CONTRACTS=Object.freeze({ODVV:270,ODCV:271,ODLS:272,ODVT:355,ODLN:356});
const normalize=v=>String(v||'').trim().toUpperCase().replace(/[\s_-]/g,'');
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SS=/^\d{2}\/\d{2}-\d{6}-\d{2}$/;
function validate(params,scope,allowed){
 if(!params||!Object.values(CONTRACTS).includes(params.contrato)||!Array.isArray(params.ss)||!params.ss.length||params.ss.length>25||
   params.ss.some(s=>typeof s!=='string'||!SS.test(s))||new Set(params.ss).size!==params.ss.length)throw Error('LOTE_INVALIDO');
 const normalized=normalize(scope);
 if(allowed!=null&&allowed!==params.contrato)throw Error('ESCOPO_INVALIDO');
 if(CONTRACTS[normalized]&&CONTRACTS[normalized]!==params.contrato)throw Error('ESCOPO_INVALIDO');
 if(!CONTRACTS[normalized]&&!['GERAL','LOTE1'].includes(normalized))throw Error('ESCOPO_INVALIDO');
 if(normalized==='LOTE1'&&![355,356].includes(params.contrato))throw Error('ESCOPO_INVALIDO');
 return {contrato:params.contrato,ss:[...params.ss].sort()};
}
function taskId(sid,scope,params,requestId){
 const h=crypto.createHash('sha256').update(JSON.stringify([sid,scope,params,requestId])).digest('hex');
 return `${h.slice(0,8)}-${h.slice(8,12)}-4${h.slice(13,16)}-8${h.slice(17,20)}-${h.slice(20,32)}`;
}
function install({app,siscomIndividual,siscomSameOrigin,cgmTramContratoDivisao,cgmTramScope,signedTask,gatewayRest}){
 // Installed after existing division/detail guards. Other operations pass untouched.
 app.use('/api/siscom-gateway/tramitacao',async(req,res,next)=>{
  if(req.method!=='POST'||req.body?.operation!=='tram_consultar_medicao_lote')return next();
  res.set('Cache-Control','no-store');
  const user=siscomIndividual(req);if(!user)return res.status(401).json({error:'Login individual SISCOM obrigatorio.'});
  if(!siscomSameOrigin(req))return res.status(403).json({error:'Origem nao autorizada.'});
  const requestId=String(req.body.requestId||'');if(!UUID.test(requestId))return res.status(400).json({error:'Identificador de requisicao invalido.'});
  const scope=cgmTramScope(req);let params;
  try{params=validate(req.body.params,scope,cgmTramContratoDivisao(req));}catch{return res.status(400).json({error:'Lote ou contrato fora do escopo autorizado.'});}
  try{
   const operation='tram_consultar_medicao_lote',id=taskId(user.sid,scope,params,requestId);
   const payload=signedTask(operation,{params,__tram_scope:scope,__sgm_request_id:requestId},user.sid);
   // Existing primary key supplies idempotency, including concurrent Vercel instances. No schema changes.
   const inserted=await gatewayRest('siscom_gateway_jobs?on_conflict=id',{
    method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=representation'},
    body:JSON.stringify({id,operation,status:'pendente',payload}),
   });
   const rows=inserted?.length?inserted:await gatewayRest('siscom_gateway_jobs?select=id,operation,status,payload,created_at&id=eq.'+id+'&limit=1');
   const job=rows?.[0];
   if(!job||job.operation!==operation||job.payload?.__siscom_identity?.sid!==user.sid||job.payload?.__tram_scope!==scope||(
job.payload?.params?.contrato!==params.contrato||
!Array.isArray(job.payload?.params?.ss)||
JSON.stringify([...job.payload.params.ss].sort())!==JSON.stringify(params.ss)
))throw Error('TAREFA_DIVERGENTE');
   if(job.created_at&&Date.now()-Date.parse(job.created_at)>180000)return res.status(409).json({error:'Requisicao expirada. Inicie nova consulta.'});
   return res.status(202).json({id:job.id,status:job.status});
  }catch{return res.status(502).json({error:'Falha ao criar tarefa individual SISCOM.'});}
 });
}
module.exports={install,validate,taskId};
