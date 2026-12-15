'use strict';
const {AsyncLocalStorage}=require('node:async_hooks');
const {randomUUID}=require('node:crypto');
const ctx=new AsyncLocalStorage();
const middleware=(req,res,next)=>ctx.run(req,next);
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function gravar(d){
 const base=String(process.env.CGM_GATEWAY_URL||'').replace(/\/$/,'');
 const secret=String(process.env.CGM_GATEWAY_SECRET||'');
 if(!/^https:\/\/(?:[a-z0-9-]+\.ngrok-free\.dev|cgm\.tail03048b\.ts\.net:10000)$/i.test(base)||!/^[a-f0-9]{64}$/.test(secret))throw Error('Auditoria Gateway nao configurada');
 const r=await fetch(base+'/v1/umov-auditoria',{method:'POST',headers:{Authorization:'Bearer '+secret,'Content-Type':'application/json','ngrok-skip-browser-warning':'true'},body:JSON.stringify(d),redirect:'error',signal:AbortSignal.timeout(5000)});
 if(r.status!==201)throw Error('Auditoria Gateway HTTP '+r.status);
}
function novos(xml){
 const s=String(xml||'');const out={campos:[]};
 for(const k of ['situacao','agent','tag','observation','customFields','local','taskType'])if(new RegExp('<'+k+'(?:\\s|>|/)','i').test(s))out.campos.push(k);
 const v=s.match(/<situacao>\s*(?:<alternativeIdentifier>\s*)?([\p{L}\p{N} _.-]{0,80})(?:\s*<\/alternativeIdentifier>)?\s*<\/situacao>/iu);
 if(v)out.situacao=v[1].trim();else if(/<situacao\s*\/>/i.test(s))out.situacao='';
 const a=s.match(/<agent>\s*<id>\s*(\d{0,15})\s*<\/id>/i);if(a)out.equipe=a[1];
 return out;
}
async function chamada(original,url,options,meta){
 const req=ctx.getStore();const u=meta.identidade(req)||{};
 const metodo=String(options?.method||'GET').toUpperCase();
 const escrita=metodo!=='GET';
 const tarefa=meta.resource==='schedule'&&/^\d{1,15}$/.test(String(meta.id||''))?String(meta.id):null;
 let anterior=null,ss=null;
 if(tarefa&&escrita){try{const r=await meta.snapshot(tarefa);anterior=r?.anterior||null;ss=r?.ss||null;}catch{console.warn('[AUDITORIA-UMOV] Estado anterior indisponivel');}}
 const rota=typeof req?.route?.path==='string'?req.route.path:'';
 const operacao=/^[-a-zA-Z0-9_/:.]{1,130}$/.test(rota)?rota:'UMOV_'+meta.resource+'_'+metodo;

 const programacao=[
    '/api/enviar-equipe',
    '/api/remover-equipe',
    '/api/retornar-recepcao'
 ].includes(rota);

 if(escrita && programacao &&
    !String(u.login||'').trim()){
    throw Error(
      'Login individual necessario para movimentar a SS.'
    );
 }

 const d={operacao_id:randomUUID(),login_usuario:u.login||null,nome_usuario:u.nome||null,origem:process.env.VERCEL?'VERCEL':'GLOBAL_SS_LOCAL',divisao:req?.divisaoSS?.codigo||null,lote:meta.lote,ss,tarefa_umov:tarefa,operacao,metodo_http:metodo,valor_anterior:anterior,valor_novo:escrita?novos(meta.xml):null};
 // CGM_EQUIPE_EDICAO_V6: add only server-validated audit context for agent writes.
 if(escrita&&meta.resource==='agent'&&meta.agentEdit){
  const v=meta.agentEdit;
  if(!String(u.login||'').trim()||!['O-DVV','O-DCV','O-DLS'].includes(v.divisao)||String(v.id)!==String(meta.id))throw Error('Contexto de auditoria de equipe invalido');
  d.divisao=v.divisao;d.valor_anterior={id_umov:v.id,...v.anterior};d.valor_novo={id_umov:v.id,...v.novo,mudancas:v.mudancas};
 }
 const inicio=Date.now();
 try{await gravar({...d,etapa:'TENTATIVA'});}catch{console.error('[AUDITORIA-UMOV] Falha ao registrar tentativa',d.operacao_id);if(escrita)throw Error('Alteracao nao enviada: auditoria indisponivel.');}
 let r;
 try{r=await original(url,options);}catch(e){try{await gravar({...d,etapa:'INCERTA',duracao_ms:Date.now()-inicio});}catch{console.error('[AUDITORIA-UMOV] Resultado incerto sem registro',d.operacao_id);}throw e;}
 try{await gravar({...d,etapa:r.ok?'ACEITA_API':'FALHA',http_status:r.status,duracao_ms:Date.now()-inicio});}catch{console.error('[AUDITORIA-UMOV] Retorno sem registro',d.operacao_id);}
 return r;
}
module.exports={middleware,chamada,novos};
