'use strict';

const DEFAULT_HEADERS=['Authorization','Content-Type','X-Request-Id','X-CP-Payload','Cache-Control'];
const DEFAULT_METHODS=['GET','POST','PUT','PATCH','DELETE','OPTIONS'];

function parseOrigins(value){
 return new Set(String(value||'').split(',').map(x=>x.trim()).filter(x=>{
  try{return new URL(x).origin===x;}catch{return false;}
 }));
}

function apiPath(pathname){
 return String(pathname||'').replace(/^\/(?:odvv|odcv|odls|odvt|odln)(?=\/)/i,'');
}

function createCors({origins=parseOrigins(process.env.SANIFLOW_CORS_ORIGINS),methods=DEFAULT_METHODS,headers=DEFAULT_HEADERS}={}){
 const allowMethods=methods.join(', '),allowHeaders=headers.join(', ');
 return (req,res,next)=>{
  if(!/^\/api(?:\/|$)/i.test(apiPath(req.path)))return next();
  const origin=String(req.get('origin')||'').trim();
  if(!origin)return next(); // chamadas servidor-a-servidor e same-origin
  if(!origins.has(origin)){
   if(req.method==='OPTIONS')return res.status(403).json({ok:false,error:'Origem não autorizada.'});
   return next(); // sem ACAO: o navegador bloqueia a leitura da resposta
  }
  res.vary('Origin');
  res.set('Access-Control-Allow-Origin',origin);
  res.set('Access-Control-Allow-Credentials','true');
  if(req.method==='OPTIONS'){
   res.set('Access-Control-Allow-Methods',allowMethods);
   res.set('Access-Control-Allow-Headers',allowHeaders);
   res.set('Access-Control-Max-Age','600');
   return res.status(204).end();
  }
  return next();
 };
}

module.exports={parseOrigins,apiPath,createCors};
