'use strict';
// V6: only the four fields whose XML representation was verified; no password, role, team membership or active flag changes.
const TIPOS=Object.freeze({'Equipe Basculante':'184362','Equipe Caminhão 3x4':'184361','Equipe Moto':'184359','Equipe Passeio':'184363','Equipe Pickup':'184360','Equipe Retro':'184364'});
const SERV=Object.freeze({'HH':'299431715','Produção':'299431727'});
const FIELDS=['equipe','login','tipo_equipe','tipo_servico'];
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const fail=(status,m)=>Object.assign(new Error(m),{status});
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
function plano(atual,p){
 if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==FIELDS.length||FIELDS.some(k=>!own(p,k)||typeof p[k]!=='string'))throw fail(400,'Campos inválidos.');
 p=Object.fromEntries(FIELDS.map(k=>[k,p[k].trim()]));
 if(!p.equipe||p.equipe.length>100||/[\x00-\x1f\x7f]/.test(p.equipe)||!/^[-a-zA-Z0-9_.@]{2,80}$/.test(p.login))throw fail(400,'Nome ou login inválido.');
 if(p.tipo_equipe!==atual.tipo_equipe&&!own(TIPOS,p.tipo_equipe))throw fail(400,'Tipo de equipe inválido.');
 if(p.tipo_servico!==atual.tipo_servico&&!own(SERV,p.tipo_servico))throw fail(400,'Tipo de serviço inválido.');
 const mudancas=FIELDS.filter(k=>p[k]!==atual[k]).map(k=>({campo:k,anterior:atual[k],novo:p[k]}));
 if(!mudancas.length)throw fail(400,'Nenhuma alteração informada.');
 return {mudancas,proposta:p};
}
function xmlPlano(p){const m=new Set(p.mudancas.map(x=>x.campo));const a=p.proposta;const parts=[];
 if(m.has('equipe'))parts.push(`<name>${esc(a.equipe)}</name>`);
 if(m.has('login'))parts.push(`<login>${esc(a.login)}</login>`);
 if(m.has('tipo_equipe'))parts.push(`<agentType><id>${esc(TIPOS[a.tipo_equipe])}</id></agentType>`);
 if(m.has('tipo_servico'))parts.push(`<customFields><tiposervico>${esc(SERV[a.tipo_servico])}</tiposervico></customFields>`);
 if(!parts.length)throw fail(400,'Nenhuma alteração informada.');return '<agent>'+parts.join('')+'</agent>';
}
function xmlRoot(xml,tag){const {parseDocument,DomUtils}=require('htmlparser2');const doc=parseDocument(xml,{xmlMode:true,decodeEntities:true});const nodes=DomUtils.getChildren(doc).filter(x=>x.type==='tag');if(nodes.length!==1||nodes[0].name!==tag)throw fail(502,'Resposta XML inesperada do uMov.');const child=(p,k)=>p&&DomUtils.getChildren(p).find(x=>x.type==='tag'&&x.name===k);const val=(p,k)=>{const x=child(p,k);return x?DomUtils.textContent(x).trim():null;};return {root:nodes[0],child,val};}
function lerAgente(xml,id){const {root,child,val}=xmlRoot(xml,'agent');if(val(root,'id')!==String(id))throw fail(502,'Identificador da API não corresponde à equipe.');const g=child(root,'agentType'),cf=child(root,'customFields');return {id:String(id),equipe:val(root,'name'),login:val(root,'login'),tipo_id:val(g,'id'),servico_id:val(cf,'tiposervico'),ativo:val(root,'active'),codigo:val(root,'alternativeIdentifier')};}
function confirmarRetorno(xml,id){const {root,val}=xmlRoot(xml,'result');if(val(root,'resourceName')!=='agent'||val(root,'resourceId')!==String(id))throw fail(502,'Retorno de gravação não confirmado.');}
function confere(atual,api){return api.equipe===atual.equipe&&api.login===atual.login&&String(api.codigo||'')===String(atual.codigo||'')&&api.ativo===(atual.ativo?'true':'false')&&((own(TIPOS,atual.tipo_equipe)&&api.tipo_id===TIPOS[atual.tipo_equipe])||(atual.tipo_equipe==='NÃO CLASSIFICADO'&&!api.tipo_id))&&((own(SERV,atual.tipo_servico)&&api.servico_id===SERV[atual.tipo_servico])||(atual.tipo_servico==='NÃO CLASSIFICADO'&&!api.servico_id));}
function esperado(antes,p){return {...antes,equipe:p.proposta.equipe,login:p.proposta.login,tipo_id:own(TIPOS,p.proposta.tipo_equipe)?TIPOS[p.proposta.tipo_equipe]:antes.tipo_id,servico_id:own(SERV,p.proposta.tipo_servico)?SERV[p.proposta.tipo_servico]:antes.servico_id};}
function iguais(a,b){return Object.keys(a).every(k=>a[k]===b[k]);}
function install({app,pool,individual,oidcEnabled,consultar,valido,getAgent,postAgent,canEdit,sameOrigin,onSaved=()=>{}}){
 const locks=new Set();
 const handler=save=>async(req,res)=>{
  res.set('Cache-Control','private, no-store');res.set('Vary','Cookie');const div=String(req.params.divisao||'').toLowerCase(),u=individual(req);
  if(!u)return res.status(401).json({error:'Login SISCOM necessário.'});
  if(oidcEnabled()||!canEdit(u)||String(u.login||'').toLowerCase()!=='dg99.cgm'||!sameOrigin(req))return res.status(403).json({error:'Edição restrita ao administrador autorizado.'});
  if(!valido(div))return res.status(404).json({error:'Divisão indisponível.'});
  const id=String(req.body?.id_umov||'');if(!/^\d{1,18}$/.test(id))return res.status(400).json({error:'ID inválido.'});
  if(save&&req.body?.confirmar!==true)return res.status(400).json({error:'Confirmação explícita necessária.'});
  if(save&&typeof postAgent!=='function')return res.status(503).json({error:'Gravação não configurada.'});
  if(locks.has(id))return res.status(409).json({error:'Alteração em andamento. Atualize o cadastro.'});
  if(save)locks.add(id);let enviado=false;
  try{
   const rows=(await consultar(pool,div,'equipes',{})).rows,atual=rows.find(x=>x.id_umov===id&&!x.divisao_conflitante);
   if(!atual)throw fail(404,'Equipe não pertence à divisão.');
   if(!req.body?.anterior||FIELDS.some(k=>req.body.anterior[k]!==atual[k]))throw fail(409,'Cadastro mudou. Atualize antes de editar.');
   const p=plano(atual,req.body.proposta);
   const api=lerAgente(await getAgent('agent',id),id);
   if(!confere(atual,api))throw fail(409,'Cadastro API diverge da base de consulta. Atualize e confira.');
   if(p.proposta.login!==atual.login){const dup=await pool.query({text:'SELECT 1 FROM u45468.agent WHERE lower(btrim(age_login))=lower($1) AND age_id<>$2::bigint LIMIT 1',values:[p.proposta.login,id],query_timeout:5000});if(dup.rows.length)throw fail(409,'Login já cadastrado em outro usuário.');}
   if(!save)return res.json({ok:true,mudancas:p.mudancas,api_verificada:true,gravacao_habilitada:typeof postAgent==='function',mensagem:'Validação realizada. Nenhuma alteração gravada.'});
   // Recheck official division and latest values immediately before the write. The vendor API has no confirmed atomic compare-and-set.
   const fresh=(await consultar(pool,div,'equipes',{})).rows.find(x=>x.id_umov===id&&!x.divisao_conflitante);
   if(!fresh||!confere(fresh,api))throw fail(409,'Cadastro ou vínculo mudou. Atualize antes de salvar.');
   const antes=lerAgente(await getAgent('agent',id),id);if(!iguais(api,antes))throw fail(409,'Cadastro alterado durante a validação.');
   const depoisEsperado=esperado(antes,p);
   enviado=true;
   const ret=await postAgent(id,xmlPlano(p),{divisao:'O-'+div.slice(1).toUpperCase(),id,anterior:antes,novo:depoisEsperado,mudancas:p.mudancas});
   confirmarRetorno(ret,id);
   const depois=lerAgente(await getAgent('agent',id),id);
   if(!iguais(depoisEsperado,depois))throw fail(502,'Valores após POST divergem do esperado.');
   onSaved(div);
   res.json({ok:true,verificado:true,id_umov:id,mudancas:p.mudancas,mensagem:'Alteração confirmada pela API. A réplica de consulta pode levar algum tempo para atualizar.'});
  }catch(e){console.error('[CGM edição equipe]',div,id,e.code||e.status||'erro',enviado?'POST_SOLICITADO':'SEM_POST');if(enviado){onSaved(div);return res.status(502).json({error:'Resultado da gravação não confirmado. Consulte o cadastro oficial antes de tentar novamente. Nenhuma repetição automática.',incerto:true});}res.status(e.status||502).json({error:e.status?e.message:'API uMov indisponível para validação.'});}
  finally{if(save)locks.delete(id);}
 };
 app.post('/api/cgm-operacional/:divisao/equipes/validar-edicao',handler(false));
 app.post('/api/cgm-operacional/:divisao/equipes/salvar-edicao',handler(true));
}
module.exports={install,plano,xmlPlano,lerAgente,confirmarRetorno,confere,esperado,iguais,TIPOS,SERV};
