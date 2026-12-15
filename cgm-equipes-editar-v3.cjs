'use strict';
// Read-only validation against the actual agent endpoint. No write operations.
const {parseDocument,DomUtils}=require('htmlparser2');
const TIPOS=Object.freeze({'Equipe Basculante':'184362','Equipe Caminhão 3x4':'184361','Equipe Moto':'184359','Equipe Passeio':'184363','Equipe Pickup':'184360','Equipe Retro':'184364'});
const SERV=Object.freeze({'HH':'299431715','Produção':'299431727'});
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const fail=(status,m)=>Object.assign(new Error(m),{status});
function plano(atual,proposta){
 if(!proposta||typeof proposta!=='object'||Array.isArray(proposta)||Object.keys(proposta).some(k=>!['equipe','login','tipo_equipe','tipo_servico'].includes(k)))throw fail(400,'Campos inválidos.');
 const p={equipe:String(proposta.equipe||'').trim(),login:String(proposta.login||'').trim(),tipo_equipe:String(proposta.tipo_equipe||''),tipo_servico:String(proposta.tipo_servico||'')};
 if(!p.equipe||p.equipe.length>100||/[\x00-\x1f]/.test(p.equipe)||!/^[-a-zA-Z0-9_.@]{2,80}$/.test(p.login))throw fail(400,'Nome ou login inválido.');
 if(p.tipo_equipe!==atual.tipo_equipe&&!own(TIPOS,p.tipo_equipe))throw fail(400,'Tipo de equipe inválido.');
 if(p.tipo_servico!==atual.tipo_servico&&!own(SERV,p.tipo_servico))throw fail(400,'Tipo de serviço inválido.');
 const mudancas=Object.keys(p).filter(k=>p[k]!==atual[k]).map(k=>({campo:k,anterior:atual[k],novo:p[k]}));
 return {mudancas,ids:{tipo_equipe:TIPOS[p.tipo_equipe]||null,tipo_servico:SERV[p.tipo_servico]||null}};
}
function lerAgente(xml,id){
 const doc=parseDocument(xml,{xmlMode:true,decodeEntities:true});const root=DomUtils.getChildren(doc).find(x=>x.type==='tag'&&x.name==='agent');
 if(!root)throw fail(502,'A API não retornou um cadastro de agente válido.');
 const child=(p,k)=>DomUtils.getChildren(p).find(x=>x.type==='tag'&&x.name===k);const val=(p,k)=>{const x=child(p,k);return x?DomUtils.textContent(x).trim():''};
 if(val(root,'id')!==String(id))throw fail(502,'Identificador da API não corresponde à equipe.');
 const g=child(root,'agentType'),cf=child(root,'customFields');
 return {equipe:val(root,'name'),login:val(root,'login'),tipo_id:g?val(g,'id'):null,campo_servico:!!(cf&&child(cf,'tiposervico'))};
}
function install({app,pool,individual,oidcEnabled,consultar,valido,getAgent,canEdit,sameOrigin}){
 app.post('/api/cgm-operacional/:divisao/equipes/validar-edicao',async(req,res)=>{
  res.set('Cache-Control','private, no-store');res.set('Vary','Cookie');const div=String(req.params.divisao||'').toLowerCase(),u=individual(req);
  if(!u)return res.status(401).json({error:'Login SISCOM necessário.'});
  // Existing SISCOM writing permission alone is not enough to manage uMov users.
  if(oidcEnabled()||!canEdit(u)||String(u.login||'').toLowerCase()!=='dg99.cgm'||!sameOrigin(req))return res.status(403).json({error:'Validação de edição restrita ao administrador autorizado.'});
  if(!valido(div))return res.status(404).json({error:'Divisão indisponível.'});
  const id=String(req.body?.id_umov||'');if(!/^\d{1,18}$/.test(id))return res.status(400).json({error:'ID inválido.'});
  try{
   const rows=(await consultar(pool,div,'equipes',{})).rows,atual=rows.find(x=>x.id_umov===id&&!x.divisao_conflitante);
   if(!atual)throw fail(404,'Equipe não pertence à divisão.');
   if(!req.body?.anterior||['equipe','login','tipo_equipe','tipo_servico'].some(k=>req.body.anterior[k]!==atual[k]))throw fail(409,'Cadastro mudou. Atualize antes de editar.');
   const p=plano(atual,req.body.proposta);if(!p.mudancas.length)throw fail(400,'Nenhuma alteração informada.');
   const api=lerAgente(await getAgent('agent',id),id);
   if(api.equipe!==atual.equipe||api.login!==atual.login||(own(TIPOS,atual.tipo_equipe)&&api.tipo_id!==TIPOS[atual.tipo_equipe]))throw fail(409,'Cadastro API diverge da base de consulta. Atualize e confira.');
   res.json({ok:true,...p,api_verificada:true,campo_servico_na_api:api.campo_servico,gravacao_habilitada:false,mensagem:'Validação realizada. Nenhuma alteração gravada no uMov.'});
  }catch(e){console.error('[CGM validacao equipe]',e.code||e.status||'erro');res.status(e.status||502).json({error:e.status?e.message:'API uMov indisponível para validação.'});}
 });
}
module.exports={install,plano,lerAgente,TIPOS,SERV};
