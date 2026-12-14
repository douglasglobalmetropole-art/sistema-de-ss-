'use strict';
// Modulo de homologacao: consulta autenticada, sem gravacao.
const path = require('node:path');
const DIVISOES = Object.freeze({odvv:['VILA VELHA','RECANTO DA SEREIA'],odcv:['CARIACICA','VIANA'],odls:['PIUMA','ANCHIETA','GUARAPARI']});
const norm = v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
const SS_RE=/^\d{2}\/\d{2}-\d{6}-\d{2}$/;
async function pages(rest,table,params){
 const out=[];const size=200;
 for(let offset=0;offset<100000;offset+=size){
  const q=new URLSearchParams({...params,limit:String(size),offset:String(offset)});
  const page=await rest(table+'?'+q.toString());
  if(!Array.isArray(page)||page.length>size)throw Error('Resposta Supabase invalida');
  out.push(...page);
  if(page.length<size)return out;
 }
 throw Error('Limite de paginacao atingido; consulta incompleta');
}
function install(app,{rest,authorized,individual,publicDir}){
 // CGM_ASFALTO_GRAVACAO_V1
 function podeEditarAsfalto(req){
  const user=individual(req);
  return !!(authorized(req)&&user&&String(user.login||'').trim().toLowerCase()==='dg99.cgm');
 }
 app.post(/^\/(odvv|odcv|odls)\/api\/asfalto\/(equipe|programar)\/?$/i,async(req,res)=>{
  res.set('Cache-Control','no-store');
  if(!podeEditarAsfalto(req))return res.status(403).json({ok:false,error:'Login sem permissao de edicao do Asfalto nesta liberacao inicial.'});
  if(!req.is('application/json')||req.get('origin')!=='https://'+req.get('host'))return res.status(403).json({ok:false,error:'Origem ou formato invalido'});
  const div=req.params[0].toLowerCase(), acao=req.params[1].toLowerCase();
  const itens=req.body?.itens;
  if(!Array.isArray(itens)||!itens.length||itens.length>15||itens.some(x=>!x||!SS_RE.test(String(x.ss)))||new Set(itens.map(x=>x.ss)).size!==itens.length)return res.status(400).json({ok:false,error:'Selecione de 1 a 15 SS distintas.'});
  const data=req.body?.data, limite=Number(req.body?.limite);
  if(acao==='equipe'&&(itens.length!==1||!['HH','PRODUÇÃO'].includes(itens[0].equipe)))return res.status(400).json({ok:false,error:'Escolha HH ou Produção.'});
  if(acao==='programar'&&(!/^\d{4}-\d{2}-\d{2}$/.test(String(data))||!Number.isFinite(limite)||limite<=0||limite>10000))return res.status(400).json({ok:false,error:'Informe a data e o limite de área.'});
  try{
   const result=await rest('rpc/cgm_asfalto_operar_v1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({p_acao:acao,p_divisao:'O-'+div.slice(1).toUpperCase(),p_login:String(individual(req).login).toLowerCase(),p_itens:itens.map(x=>({ss:x.ss,equipe:x.equipe})),p_data:acao==='programar'?data:null,p_limite:acao==='programar'?limite:null})});
   if(!result||result.ok!==true)throw Error('Resposta de gravacao nao confirmada');
   if(acao==='programar'&&result.gravadas!==itens.length)throw Error('Programacao nao confirmada');
   dashboardAsfaltoCache.delete(div);
   return res.json(result);
  }catch(e){
   const msg=String(e.message||'');
   const erros={SEM_PERMISSAO:'Sem permissão.',SS_JA_PROGRAMADA:'Uma SS já está programada. Atualize a lista.',SS_FORA_DA_DIVISAO_OU_ENCERRADA:'SS encerrada ou fora da divisão.',CLASSIFIQUE_A_EQUIPE:'Classifique as notas sem equipe antes de programar.',SS_SEM_AREA:'Uma SS não possui área válida.',LIMITE_DIARIO:'Capacidade diária excedida, considerando também as programações existentes.',SS_REMOVIDA:'Existe programação removida nessa data. Escolha outra data.',DATA_OU_LIMITE_INVALIDO:'Data ou limite inválido.'};
   const key=Object.keys(erros).find(k=>msg.includes(k));
   console.error('[ASFALTO GRAVACAO]',msg.slice(0,200));
   return res.status(key?409:502).json({ok:false,error:key?erros[key]:'Gravação não confirmada. Atualize e confira a programação antes de repetir.'});
  }
 });


 // CGM_OBSERVACOES_SITE_V1

 app.post(/^\/(odvv|odcv|odls)\/api\/asfalto\/observacoes\/?$/i,async(req,res)=>{

  res.set('Cache-Control','no-store');

  const user=individual(req);

  if(!user||!user.login)
   return res.status(401).json({
    ok:false,error:'Entre com seu login individual SISCOM.'
   });

  if(!req.is('application/json'))
   return res.status(415).json({
    ok:false,error:'Formato invalido'
   });

  const origin=req.get('origin');
  const host=req.get('host');

  if(!origin||origin!=='https://'+host)
   return res.status(403).json({
    ok:false,error:'Origem nao autorizada'
   });

  const div=req.params[0].toLowerCase();
  const codigo='O-'+div.slice(1).toUpperCase();

  const id=String(req.body?.programacao_id??'');
  const ss=req.body?.ss;
  const obs=req.body?.observacoes;

  if(!/^[1-9][0-9]{0,17}$/.test(id)||
     typeof ss!=='string'||!SS_RE.test(ss)||
     typeof obs!=='string'||obs.length>2000)
   return res.status(400).json({
    ok:false,error:'Dados invalidos'
   });

  try{

   const q=new URLSearchParams({
    select:'id,ss,divisao,removido_em,executada',
    id:'eq.'+id,
    ss:'eq.'+ss,
    divisao:'eq.'+codigo,
    removido_em:'is.null',
    limit:'2'
   });

   const registros=await rest(
    'pavimentacao_programacao_diaria?'+q.toString()
   );

   if(!Array.isArray(registros)||
      registros.length!==1||
      String(registros[0].id)!==id||
      registros[0].ss!==ss||
      registros[0].divisao!==codigo||
      registros[0].removido_em||
      registros[0].executada===true)
    return res.status(404).json({
     ok:false,error:'Programacao ativa nao localizada'
    });

   const url=String(process.env.CGM_GATEWAY_URL||'');
   const secret=String(process.env.CGM_GATEWAY_SECRET||'');

   if(!/^https:\/\/(?:[a-z0-9-]+\.ngrok-free\.dev|cgm\.tail03048b\.ts\.net:10000)\/?$/i.test(url)||
      !/^[a-f0-9]{64}$/.test(secret))
    throw Error('Gateway nao configurado');

   const r=await fetch(
    url.replace(/\/$/,'')+'/v1/asfalto/observacoes/'+div,
    {
     method:'POST',
     headers:{
      Authorization:'Bearer '+secret,
      'Content-Type':'application/json',
      'ngrok-skip-browser-warning':'true'
     },
     body:JSON.stringify({
      programacao_id:id,
      ss,
      observacoes:obs,
      login:String(user.login).toLowerCase()
     }),
     redirect:'error',
     signal:AbortSignal.timeout(25000)
    }
   );

   const data=await r.json();

   if(!r.ok||!data.ok)
    return res.status(r.status===403?403:502).json({
     ok:false,
     error:r.status===403
      ?'Usuario sem permissao nesta divisao'
      :'Nao foi possivel salvar a observacao'
    });

   return res.json(data);

  }catch(e){
   console.error('[ASFALTO OBSERVACOES]',e.message);
   return res.status(502).json({
    ok:false,error:'Gravacao local indisponivel'
   });
  }

 });



 // CGM_DASHBOARD_ASFALTO_REAL_V1
 const dashboardAsfaltoCache=new Map(), dashboardAsfaltoPending=new Map();
 app.get(/^\/(odvv|odcv|odls)\/api\/asfalto\/dashboard-real\/?$/i,async(req,res)=>{
  res.set('Cache-Control','no-store');
  if(!authorized(req))return res.status(401).json({ok:false,error:'Nao autorizado'});
  const div=req.params[0].toLowerCase(), codigo='O-'+div.slice(1).toUpperCase();
  const cached=dashboardAsfaltoCache.get(div);
  if(cached&&Date.now()-cached.at<300000)return res.json(cached.data);
  if(!dashboardAsfaltoPending.has(div)){
   const task=(async()=>{
    // CGM_ASFALTO_RESUMO_V6: uma area por SS, base oficial Asfalto.
    const contrato={odvv:270,odcv:271,odls:272}[div];
    async function readRows(table,params,max){
     const out=[], size=500;
     for(let offset=0;offset<max;offset+=size){
      const q=new URLSearchParams({...params,limit:String(size),offset:String(offset),order:'ss.asc'});
      const batch=await rest(table+'?'+q.toString());
      if(!Array.isArray(batch)||batch.length>size)throw Error('Resposta invalida: '+table);
      out.push(...batch);if(batch.length<size){if(new Set(out.map(x=>x.ss)).size!==out.length)throw Error('SS duplicada: '+table);return out;}
     }
     throw Error('Limite de seguranca: '+table);
    }
    const raw=await readRows('pavimentacao_ss',{select:'ss,contrato,cidade,bairro,setor,equipe,area_m2,status_ss,macro,macro_descricao,payload',contrato:'eq.'+contrato},10000);
    if(raw.some(x=>String(x.contrato)!==String(contrato)||!SS_RE.test(String(x.ss))||!DIVISOES[div].includes(norm(x.cidade))))throw Error('Asfalto fora da divisao');
    const notas=raw.map(x=>({ss:x.ss,cidade:x.cidade,bairro:x.bairro,setor:x.setor,equipe:x.equipe,area_m2:x.area_m2,status_ss:x.status_ss,macro:x.macro,macro_descricao:x.macro_descricao,totalAsfalto:x.payload?.totalAsfalto??null}));
    let medicao=[],avaliacao_ok=true;
    try{
     medicao=await readRows('siscom_medicao',{select:'ss,divisao,contrato,cd_servico_solicitado,cd_servico_executado,status_resumido,status_resumido_nome,tem_medicao,referencia_medicao,valor_total,data_execucao',contrato:'eq.'+contrato,divisao:'eq.'+codigo,cd_servico_solicitado:'eq.3990'},10000);
     if(medicao.some(x=>x.divisao!==codigo||Number(x.contrato)!==contrato||Number(x.cd_servico_solicitado)!==3990||!SS_RE.test(String(x.ss))))throw Error('Medicao fora do escopo');
    }catch(e){avaliacao_ok=false;medicao=[];console.error('[ASFALTO MACRO 3990]',String(e.message).slice(0,120));}
    let registros=[],memorial_ok=true;
    try{
     const url=String(process.env.CGM_GATEWAY_URL||''),secret=String(process.env.CGM_GATEWAY_SECRET||'');
     if(!/^https:\/\/(?:[a-z0-9-]+\.ngrok-free\.dev|cgm\.tail03048b\.ts\.net:10000)\/?$/i.test(url)||!/^[a-f0-9]{64}$/.test(secret))throw Error('Gateway nao configurado');
     const r=await fetch(url.replace(/\/$/,'')+'/v1/asfalto/memorial/'+div,{headers:{Authorization:'Bearer '+secret,'ngrok-skip-browser-warning':'true'},redirect:'error',signal:AbortSignal.timeout(15000)});
     if(!r.ok)throw Error('Memorial HTTP '+r.status);
     const m=await r.json();
     if(!m.ok||m.divisao!==codigo||!Array.isArray(m.registros)||m.registros.some(x=>x.divisao!==codigo||!DIVISOES[div].includes(norm(x.cidade))))throw Error('Memorial fora da divisao');
     registros=m.registros.map(x=>({tarefa_id:x.tarefa_id,ss:x.ss,cidade:x.cidade,bairro:x.bairro,equipe:x.equipe,data_execucao:x.data_execucao,status_conferencia:x.status_conferencia,area_executada:x.area_executada}));
    }catch(e){memorial_ok=false;console.error('[ASFALTO MEMORIAL]',String(e.message).slice(0,120));}
    const data={ok:true,divisao:codigo,notas,registros,medicao,avaliacao_ok,memorial_ok,atualizado_em:new Date().toISOString()};
    dashboardAsfaltoCache.set(div,{at:Date.now(),data});return data;
   })().finally(()=>dashboardAsfaltoPending.delete(div));
   dashboardAsfaltoPending.set(div,task);
  }
  try{return res.json(await dashboardAsfaltoPending.get(div));}catch(e){console.error('[ASFALTO DASHBOARD]',String(e.message).slice(0,120));return res.status(502).json({ok:false,error:'Base de Asfalto indisponivel'});}
 });

 // CGM_MEMORIAL_GATEWAY_V1
 app.get(/^\/(odvv|odcv|odls)\/api\/asfalto\/memorial\/?$/i,async(req,res)=>{
  res.set('Cache-Control','no-store');

  if(!authorized(req))
   return res.status(401).json({
    ok:false,error:'Nao autorizado'
   });

  const div=req.params[0].toLowerCase();
  const codigo='O-'+div.slice(1).toUpperCase();

  try{
   const url=String(process.env.CGM_GATEWAY_URL||'');
   const secret=String(process.env.CGM_GATEWAY_SECRET||'');

   if(!/^https:\/\/(?:[a-z0-9-]+\.ngrok-free\.dev|cgm\.tail03048b\.ts\.net:10000)\/?$/i.test(url)
      ||!/^[a-f0-9]{64}$/.test(secret))
    throw Error('Gateway nao configurado');

   const r=await fetch(
    url.replace(/\/$/,'')+'/v1/asfalto/memorial/'+div,
    {
     headers:{
      Authorization:'Bearer '+secret,
      'ngrok-skip-browser-warning':'true'
     },
     redirect:'error',
     signal:AbortSignal.timeout(25000)
    }
   );

   if(!r.ok)throw Error('Gateway HTTP '+r.status);

   const data=await r.json();

   if(!data.ok || data.divisao!==codigo ||
      !Array.isArray(data.registros) ||
      data.registros.some(x=>
       x.divisao!==codigo ||
       !DIVISOES[div].includes(norm(x.cidade))
      ))
    throw Error('Resposta fora da divisao');

   return res.json(data);

  }catch(e){
   console.error('[ASFALTO MEMORIAL]',e.message);
   return res.status(502).json({
    ok:false,error:'Memorial local indisponivel'
   });
  }
 });

 app.get(/^\/(odvv|odcv|odls)\/asfalto\/?$/i,(req,res)=>{
  res.set('Cache-Control','no-store');
  res.sendFile(path.join(publicDir,'asfalto-cgm.html'));
 });
 app.get(/^\/(odvv|odcv|odls)\/api\/asfalto\/dados\/?$/i,async(req,res)=>{
  res.set('Cache-Control','no-store');
  try {
   if(!authorized(req))return res.status(401).json({ok:false,error:'Entre no Sistema de SS para consultar o asfalto.'});
   const div=req.params[0].toLowerCase(), cidades=DIVISOES[div];
   const codigo='O-'+div.slice(1).toUpperCase();
   const filtro='in.('+cidades.map(c=>'"'+c+'"').join(',')+')';
   const [notas,programadas]=await Promise.all([
    pages(rest,'pavimentacao_ss',{select:'ss,contrato,equipe,fase,cidade,setor,bairro,endereco,data_registro,macro,macro_descricao,tipo_asfalto,medida,area_m2,status_ss,atualizado_em',cidade:filtro,order:'ss.asc'}),
    pages(rest,'pavimentacao_programacao_diaria',{select:'id,ss,data_programada,divisao,equipe,area_m2,limite_m2,ss_cobrada,executada,data_execucao,removido_em,atualizado_em',divisao:'eq.'+codigo,order:'id.asc'})
   ]);
   const fonte=notas.filter(n=>cidades.includes(norm(n.cidade))&&SS_RE.test(String(n.ss)));
   const ids=new Set(fonte.map(n=>n.ss));
   const programa=programadas.filter(p=>norm(p.divisao)===codigo&&ids.has(p.ss));
   const ativos=programa.filter(p=>!p.removido_em&&p.executada!==true);
   const executados=programa.filter(p=>!p.removido_em&&p.executada===true);
   const bloqueadas=new Set([...ativos,...executados].map(p=>p.ss));
   const pendentes=fonte.filter(n=>norm(n.status_ss)==='ABERTA'&&!bloqueadas.has(n.ss));
   return res.json({ok:true,divisao:codigo,cidades,notas:fonte,pendentes,ativos,executados,atualizado_em:new Date().toISOString(),somente_leitura:!podeEditarAsfalto(req),pode_editar:podeEditarAsfalto(req)});
  } catch(e){console.error('[CGM_ASFALTO] consulta falhou:',String(e.message).slice(0,160));return res.status(502).json({ok:false,error:'Nao foi possivel consultar a base de asfalto. Nenhum dado alterado.'});}
 });
}
module.exports={install,pages,DIVISOES,norm};
