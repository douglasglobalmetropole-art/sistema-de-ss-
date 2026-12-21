'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const DIV={odvv:['VILA VELHA','RECANTO DA SEREIA'],odcv:['CARIACICA','VIANA'],odls:['ANCHIETA','PIUMA','GUARAPARI']};
const norm=(s)=>String(s||'').trim();
function date(s){return /^\d{4}-\d{2}-\d{2}$/.test(s||'')&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(s+'T00:00:00Z').toISOString().slice(0,10)===s;}
function validate(di,df){if(!date(di)||!date(df)||di>df||(Date.parse(df)-Date.parse(di))/86400000>92)throw Object.assign(Error('Informe um período válido de até 93 dias.'),{status:400});}
const MAT_SQL=`WITH periodo_locais AS MATERIALIZED (
 SELECT DISTINCT t.loc_id
 FROM u45468.history h
 JOIN u45468.task t ON t.tsk_id=h.tsk_id
 WHERE h.hty_finaldatehour >= $1::date AND h.hty_finaldatehour < $2::date+1
 AND EXISTS (SELECT 1 FROM u45468.historyvalue v WHERE v.hty_id=h.hty_id AND v.acf_id=19181466 AND NULLIF(BTRIM(v.htv_externalvalue),'') IS NOT NULL)
), candidatos AS MATERIALIZED (
 SELECT l.loc_id,l.loc_integrationid AS ss,l.loc_city
 FROM periodo_locais p JOIN u45468.local l ON l.loc_id=p.loc_id
 WHERE l.loc_integrationid=ANY($5::text[])

), periodo AS MATERIALIZED (
 SELECT DISTINCT p.ss FROM candidatos p
 LEFT JOIN LATERAL (
 SELECT count(DISTINCT translate(upper(btrim(d.e_localidade)),'ÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇ','AAAAEEEIIIOOOOUUUC')) AS n,
 min(translate(upper(btrim(d.e_localidade)),'ÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇ','AAAAEEEIIIOOOOUUUC')) AS cidade
 FROM u45468.dbout_local d WHERE d.loc_id=p.loc_id AND NULLIF(btrim(d.e_localidade),'') IS NOT NULL
 ) dl ON true
 WHERE (dl.n=0 AND translate(upper(btrim(p.loc_city)),'ÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇ','AAAAEEEIIIOOOOUUUC')=ANY($3::text[]))
 OR (dl.n=1 AND dl.cidade=ANY($3::text[]))
), locais AS MATERIALIZED (
 SELECT p.ss,l.loc_id,l.loc_city FROM periodo p JOIN u45468.local l ON l.loc_integrationid=p.ss
), relatorios AS MATERIALIZED (
 SELECT DISTINCT l.ss,h.hty_id,t.age_id,h.hty_finaldatehour::date AS dia,l.loc_id,l.loc_city
 FROM locais l JOIN u45468.task t ON t.loc_id=l.loc_id JOIN u45468.history h ON h.tsk_id=t.tsk_id
 WHERE EXISTS (SELECT 1 FROM u45468.historyvalue v WHERE v.hty_id=h.hty_id AND v.acf_id=19181466 AND NULLIF(BTRIM(v.htv_externalvalue),'') IS NOT NULL)
), unicos AS (
 SELECT ss,count(*) AS n FROM relatorios GROUP BY ss
), base AS (
 SELECT p.ss,u.n,r.age_id,r.dia,a.age_name,CASE WHEN dl.n>1 THEN NULL ELSE COALESCE(dl.cidade,r.loc_city) END AS cidade
 FROM periodo p LEFT JOIN unicos u ON u.ss=p.ss
 LEFT JOIN relatorios r ON r.ss=p.ss AND u.n=1
 LEFT JOIN u45468.agent a ON a.age_id=r.age_id
 LEFT JOIN LATERAL (SELECT min(btrim(d.e_localidade)) AS cidade, count(DISTINCT translate(upper(btrim(d.e_localidade)),'ÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇ','AAAAEEEIIIOOOOUUUC')) AS n FROM u45468.dbout_local d WHERE d.loc_id=r.loc_id AND NULLIF(btrim(d.e_localidade),'') IS NOT NULL) dl ON true
)
SELECT b.ss,b.n,b.age_id::text,b.age_name,b.dia::text,b.cidade,COALESCE(vinc.n=1 AND vinc.grupo=$4::bigint,false) AS scope_ok,b.ss AS material_ref FROM base b
 LEFT JOIN LATERAL (SELECT count(DISTINCT t.tea_id) AS n,min(t.tea_id) AS grupo
 FROM u45468.teamagent ta JOIN u45468.team t ON t.tea_id=ta.tea_id
 WHERE ta.age_id=b.age_id AND ta.tag_active='1' AND t.tea_active='1'
 AND t.tea_id IN (1275248,1286836,1286840)) vinc ON true LIMIT 30001`;
function clean(rows,div,di,df){const data=[],pend=new Set(),fora=new Set(),ids=new Set(),allowed=new Set(DIV[div]);for(const r of rows){if(r.scope_ok!==true){fora.add(r.ss);pend.add(r.ss);continue;}const q=Number(r.quantidade),city=norm(r.cidade),cityNorm=city.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();if(String(r.n)!=='1'||!/^\d+$/.test(String(r.age_id||''))||!norm(r.age_name)||!r.dia||r.dia<di||r.dia>df||!allowed.has(cityNorm)||!norm(r.material)||!norm(r.unid)||r.quantidade==null||!Number.isFinite(q)||q<=0||!r.id||ids.has(r.id)){pend.add(r.ss);continue;}ids.add(r.id);const raw=norm(r.material);const match=/^(\d+(?:\.\d+)*|MAT-\d+)(?:\s*[-–]\s*|\s+)(.+)$/i.exec(raw);data.push({id:r.id,data:r.dia,eqCod:String(r.age_id),eqNome:norm(r.age_name),ss:r.ss,mun:city,matCod:match?match[1]:'—',matDesc:match?match[2]:raw,matKey:crypto.createHash('sha256').update(raw+'\0'+norm(r.unid)).digest('hex'),un:norm(r.unid),qtd:q});}return {rows:data.filter(r=>!pend.has(r.ss)),pendencias:pend.size,sem_vinculo_exclusivo:fora.size,origem:'public.materialss + relatório uMov; vínculo por SS única e equipe atual da tarefa (em conferência)',candidatos:new Set(rows.map(r=>r.ss)).size};}

const TEAM_SQL=`WITH vinculos AS (
 SELECT DISTINCT ta.age_id,t.tea_id,t.tea_description
 FROM u45468.teamagent ta JOIN u45468.team t ON t.tea_id=ta.tea_id
 WHERE ta.tag_active='1' AND t.tea_active='1' AND t.tea_id IN (1275248,1286836,1286840)
), base AS (
 SELECT a.age_id,a.age_name,a.age_login,a.age_integrationid,a.age_active,g.agg_id,g.agg_description,
 v.tea_id,v.tea_description,
 (SELECT count(*) FROM vinculos x WHERE x.age_id=a.age_id) AS n_divisoes
 FROM vinculos v JOIN u45468.agent a ON a.age_id=v.age_id
 LEFT JOIN u45468.agentgroup g ON g.agg_id=a.agg_id
 WHERE v.tea_id=$1::bigint
 AND (SELECT count(*) FROM vinculos x WHERE x.age_id=a.age_id)=1
)
SELECT b.age_id::text AS id_umov,trim(b.age_name) AS equipe,trim(b.age_login) AS login,
 trim(b.age_integrationid) AS codigo,b.age_active AS ativo,b.agg_id::text AS tipo_id,b.agg_description AS tipo_equipe,
 b.tea_description AS grupo,b.n_divisoes::int AS n_divisoes,
 coalesce(s.opcoes,'[]'::json) AS opcoes
FROM base b LEFT JOIN LATERAL (
 SELECT json_agg(q) AS opcoes FROM (
 SELECT DISTINCT nullif(trim(v.cfv_internalvalue),'') AS id,c.cev_description AS descricao,c.cev_active AS ativo
 FROM u45468.customfieldvalue v LEFT JOIN u45468.customentityvalue c ON c.cev_id::text=v.cfv_internalvalue AND c.cet_id=571895
 WHERE v.cfv_registerid=b.age_id AND v.cfd_id='1766563' AND nullif(trim(v.cfv_internalvalue),'') IS NOT NULL
 ) q
) s ON true ORDER BY b.age_name`;
function normalize(r){
 const o=r.opcoes||[];const one=o.length===1?o[0]:null;
 const servico=o.length>1?'CONFLITANTE':one&&one.ativo==='1'&&((one.id==='299431715'&&one.descricao==='HH')||(one.id==='299431727'&&one.descricao==='Produção'))?one.descricao:'NÃO CLASSIFICADO';
 return {id_umov:r.id_umov,equipe:r.equipe,login:r.login,codigo:r.codigo,tipo_equipe:r.tipo_equipe||'NÃO CLASSIFICADO',tipo_servico:servico,ativo:r.ativo==='1',grupo:r.grupo,divisao_conflitante:r.n_divisoes>1};
}

const GRUPOS=Object.freeze({odvv:'1275248',odcv:'1286836',odls:'1286840'});
const valido=d=>Object.prototype.hasOwnProperty.call(GRUPOS,d);
const modValido=m=>m==='materiais'||m==='equipes';
async function readOnly(pool,sql,values){
 const c=await pool.connect();let bad=false;
 try{await c.query('BEGIN READ ONLY');await c.query("SET LOCAL statement_timeout='12000ms'");const r=await c.query({text:sql,values,query_timeout:15000});await c.query('COMMIT');return r.rows;}
 catch(e){try{await c.query('ROLLBACK');}catch{bad=true;}throw e;}finally{c.release(bad);}
}
async function consultar(pool,div,mod,query={},poolMateriais=pool){
 if(!valido(div)||!modValido(mod))throw Object.assign(Error('Divisão ou módulo não disponível.'),{status:404});
 const inicio=Date.now();
 if(mod==='equipes'){
  const rows=(await readOnly(pool,TEAM_SQL,[GRUPOS[div]])).map(normalize);
  return {divisao:'O-'+div.slice(1).toUpperCase(),rows,tempo_ms:Date.now()-inicio,cache:false};
 }
 const di=query.inicio,df=query.fim;validate(di,df);
 const referencias=await readOnly(
      poolMateriais,
      `SELECT DISTINCT numeross
       FROM public.materialss
       WHERE numeross IS NOT NULL
       LIMIT 30001`,
      []
    );

    if(referencias.length>30000)
      throw Object.assign(
        Error('Limite seguro de referencias excedido.'),
        {status:422}
      );

    const base=referencias.length
      ? await readOnly(
          pool,MAT_SQL,
          [di,df,DIV[div],GRUPOS[div],
           referencias.map(r=>r.numeross)]
        )
      : [];

    if(base.length>30000)
      throw Object.assign(
        Error('Reduza o periodo da consulta.'),
        {status:422}
      );

    const porSS=new Map();

    for(const r of base){
      if(porSS.has(r.ss))
        throw Error('Vinculo operacional duplicado.');
      porSS.set(r.ss,r);
    }

    const rows=[];

    if(porSS.size){
      const materiais=await readOnly(
        poolMateriais,
        `SELECT id::text,numeross,material,unid,
                quantidade::text AS quantidade
         FROM public.materialss
         WHERE numeross=ANY($1::text[])
         LIMIT 30001`,
        [[...porSS.keys()]]
      );

      for(const m of materiais){
        const b=porSS.get(m.numeross);
        if(b)rows.push({
          ...b,
          id:m.id,
          material:m.material,
          unid:m.unid,
          quantidade:m.quantidade
        });
      }
    }
 if(rows.length>30000)throw Object.assign(Error('Consulta excedeu 30.000 registros. Reduza o período.'),{status:422});
 return {...clean(rows,div,di,df),tempo_ms:Date.now()-inicio,cache:false};
}
function install({app,pool,poolMateriais=pool,individual,oidcEnabled,getAgent,postAgent,canEdit,sameOrigin}){
 const cache=new Map(),jobs=new Map();
 const templates=new Map();
 const noStore=res=>{res.set('Cache-Control','private, no-store');res.set('Vary','Cookie');res.set('X-Content-Type-Options','nosniff');};
 function access(req,res,api){noStore(res);if(oidcEnabled()) {res.status(403).send('Acesso não liberado no modo OIDC.');return false;}
  if(!individual(req)){if(api)res.status(401).json({error:'Login SISCOM necessário.',erro:'Login SISCOM necessário.'});else res.redirect(302,'/'+req.params.divisao.toLowerCase());return false;}return true;
 }
 app.get('/:divisao(odvv|odcv|odls)/:modulo(materiais|equipes)',(req,res)=>{
  const div=req.params.divisao.toLowerCase(),mod=req.params.modulo.toLowerCase();if(!valido(div)||!modValido(mod))return res.sendStatus(404);if(!access(req,res,false))return;
  if(req.query.cgmEmbed!=='1')return res.redirect(302,'/'+div+'?cgmModulo='+mod);
  if(!templates.has(mod))templates.set(mod,fs.readFileSync(path.join(__dirname,'views','cgm-operacional',mod+'.html'),'utf8'));
  res.set('X-Frame-Options','SAMEORIGIN');res.type('html').send(templates.get(mod).replaceAll('__DIVISAO__','O-'+div.slice(1).toUpperCase()).replaceAll('__SLUG__',div));
 });
 app.get('/api/cgm-operacional/:divisao/:modulo',async(req,res)=>{
  const div=req.params.divisao.toLowerCase(),mod=req.params.modulo.toLowerCase();if(!valido(div)||!modValido(mod))return res.status(404).json({error:'Divisão ou módulo não disponível.'});if(!access(req,res,true))return;
  // Não aceita escopo alternativo pela query string.
  if(Object.keys(req.query).some(k=>!['inicio','fim','refresh'].includes(k)))return res.status(400).json({error:'Filtro inválido.'});
  try{
   if(mod==='materiais')validate(req.query.inicio,req.query.fim);
   const key=JSON.stringify([div,mod,mod==='materiais'?req.query.inicio:null,mod==='materiais'?req.query.fim:null]);const old=cache.get(key);
   if(req.query.refresh!=='1'&&old&&Date.now()-old.at<60000)return res.json({...old.data,cache:true});
   if(!jobs.has(key)){
    if(jobs.size>=3)return res.status(429).json({error:'Consultas em andamento. Tente novamente.'});
    const job=consultar(pool,div,mod,req.query,poolMateriais).then(data=>{if(cache.size>=24)cache.delete(cache.keys().next().value);cache.set(key,{at:Date.now(),data});return data;}).finally(()=>jobs.delete(key));jobs.set(key,job);
   }
   return res.json(await jobs.get(key));
  }catch(e){console.error('[CGM operacional]',div,mod,e.code||'',e.message);const msg=e.status?e.message:'Consulta indisponível. Tente novamente ou reduza o período.';return res.status(e.status||503).json({error:msg,erro:msg});}
 });
 require('./cgm-equipes-editar-v3.cjs').install({app,pool,individual,oidcEnabled,consultar,valido,getAgent,postAgent,canEdit,sameOrigin,onSaved:div=>{for(const k of cache.keys())if(k.startsWith(JSON.stringify([div]).slice(0,-1)+','))cache.delete(k);}});
 app.all('/api/cgm-operacional/*',(req,res)=>{noStore(res);res.status(405).json({error:'Somente consulta.'});});
}
module.exports={install,consultar,clean,validate,normalize,GRUPOS,MAT_SQL,TEAM_SQL};
