'use strict';

const MUTATING=new Set(['POST','PUT','PATCH','DELETE']);
const ALLOWED_MUTATIONS=new Set([
 'POST /api/siscom-individual/login'
]);

function allowedMutation(req){
 const method=String(req.method||'').toUpperCase();
 const path=String(req.path||req.url||'').split('?')[0];
 return ALLOWED_MUTATIONS.has(method+' '+path);
}
const enabled=value=>String(value||'').trim().toLowerCase()==='true';

function createReadOnly({readOnly=enabled(process.env.SANIFLOW_READ_ONLY)}={}){
 return (req,res,next)=>{
  if(!readOnly||!MUTATING.has(req.method)||allowedMutation(req))return next();
  res.set('Cache-Control','no-store');
  return res.status(503).json({
   ok:false,
   code:'SANIFLOW_READ_ONLY',
   error:'Homologação configurada somente para consulta.'
  });
 };
}

module.exports={enabled,createReadOnly};
