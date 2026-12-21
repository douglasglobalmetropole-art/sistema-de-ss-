// SS_DATA_FIM_FINAL_V8
require('dotenv').config();
const {withReportPage,openReport}=require('./lib/umov-browser');
const {consultarRelatorioFotos,consultarTokenLegado,consultarFontesFotos,fotoPermitida,MAX_FOTOS,TOKEN}=require('./lib/umov-fotos');
const express=require('express'),{Pool}=require('pg'),path=require('path');
const fs=require('node:fs');
const performance=require('./lib/performance');
const pageTemplates=new performance.BoundedMap(8);
function readPage(name){if(!pageTemplates.has(name))pageTemplates.set(name,fs.readFileSync(path.join(__dirname,'public',name),'utf8'));return pageTemplates.get(name);}
const {AsyncLocalStorage}=require('node:async_hooks');
const loteContext=new AsyncLocalStorage();
const cgmLote3=require('./cgm-lote3.cjs');
const emLote3=()=>loteContext.getStore()?.lote3===true;
const ambienteUmov=()=>emLote3()?'lote3':
  (emLote1()?'lote1':'principal');

const emLote1=()=>loteContext.getStore()?.lote1===true;
const LOTE1_CIDADES=['VITORIA','SERRA','FUNDAO','ARACRUZ','PRAIA GRANDE','TIMBUI'];
const normalizarCidade=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().trim();
const app=express(),PORT=Number(process.env.PORT||3000);
// CGM_AUDITORIA_SITE_V1
const cgmUmovAudit=require('./umov-auditoria-site-v1');
app.use(cgmUmovAudit.middleware);

app.use(require('compression')({threshold:1024,level:4}));
// Em ambientes serverless (Vercel), a mesma instÃ¢ncia pode atender vÃ¡rias
// requisiÃ§Ãµes. Um pool curto evita abrir conexÃµes demais no PostgreSQL.
const poolPrincipal=new Pool({
 host:process.env.DB_HOST,
 port:Number(process.env.DB_PORT||5432),
 database:process.env.DB_NAME,
 user:process.env.DB_USER,
 password:String(process.env.DB_PASSWORD||''),
 ssl:String(process.env.DB_SSL||'false').toLowerCase()==='true'?{rejectUnauthorized:false}:false,
 max:performance.positiveInt(process.env.DB_POOL_MAX,3,20),
 connectionTimeoutMillis:5000,
 idleTimeoutMillis:20000,
 allowExitOnIdle:true
});
// Banco isolado para /lote1. Nao troca DB_NAME do site principal.
const nomeBancoLote1=String(process.env.DB_NAME_LOTE1||'umovme_dbview_consglobalmetropole1').trim();
const schemaLote1=String(process.env.DB_SCHEMA_LOTE1||'u46915').trim();
if(!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(schemaLote1))throw Error('DB_SCHEMA_LOTE1 invalido');
const poolLote1=new Pool({
 host:process.env.DB_HOST,port:Number(process.env.DB_PORT||5432),database:nomeBancoLote1,
 user:process.env.DB_USER,password:String(process.env.DB_PASSWORD||''),
 ssl:String(process.env.DB_SSL||'false').toLowerCase()==='true'?{rejectUnauthorized:false}:false,
 max:performance.positiveInt(process.env.DB_POOL_MAX,3,20),connectionTimeoutMillis:5000,idleTimeoutMillis:20000,allowExitOnIdle:true
});
const poolLote3=cgmLote3.criarPool();
const cacheScope=()=>[ambienteUmov(),loteContext.getStore()?.divisao||'geral'].join(':');
const pool={cacheScope,query:(...args)=>{
 if(emLote3()){
  const adaptar=sql=>sql
    .replace(/\bu45468\./g,'"u47066".')
    .replace(/table_schema='u45468'/g,
             "table_schema='u47066'");
  if(typeof args[0]==='string')
    args[0]=adaptar(args[0]);
  else if(args[0]&&typeof args[0].text==='string')
    args[0]={...args[0],text:adaptar(args[0].text)};
  return poolLote3.query(...args);
 }
 if(!emLote1())return poolPrincipal.query(...args);
 if(!nomeBancoLote1||nomeBancoLote1===process.env.DB_NAME)throw Error('Banco Lote 1 nao configurado de forma isolada');
 if(typeof args[0]==='string')args[0]=args[0].replace(/\bu45468\./g,'"'+schemaLote1+'".').replace(/table_schema='u45468'/g,"table_schema='"+schemaLote1+"'");
 else if(args[0]&&typeof args[0]==='object'&&typeof args[0].text==='string')args[0]={...args[0],text:args[0].text.replace(/\bu45468\./g,'"'+schemaLote1+'".').replace(/table_schema='u45468'/g,"table_schema='"+schemaLote1+"'")};
 // Aceita VITORIA/VITÃ“RIA e FUNDAO/FUNDÃƒO sem depender de extensoes SQL.
 const normalizarSQL=x=>x.replace(/UPPER\(TRIM\((l|cl)\.loc_city\)\)/g,(_,alias)=>`translate(UPPER(TRIM(${alias}.loc_city)),'ÃÃ€Ã‚ÃƒÃ‰ÃˆÃŠÃÃŒÃŽÃ“Ã’Ã”Ã•ÃšÃ™Ã›Ã‡','AAAAEEEIIIOOOOUUUC')`)
  .replace(/\bloc_city=ANY\(\$2::text\[\]\)/g,"translate(UPPER(TRIM(loc_city)),'ÃÃ€Ã‚ÃƒÃ‰ÃˆÃŠÃÃŒÃŽÃ“Ã’Ã”Ã•ÃšÃ™Ã›Ã‡','AAAAEEEIIIOOOOUUUC')=ANY($2::text[])");
 if(typeof args[0]==='string')args[0]=normalizarSQL(args[0]);
 else if(args[0]&&typeof args[0]==='object'&&typeof args[0].text==='string')args[0]={...args[0],text:normalizarSQL(args[0].text)};
 return poolLote1.query(...args);
}};
// O mesmo HTML e utilizado no Lote 1: sem copiar paginas e sem divergir o layout.
const DIVISOES_SS = {
 ODVV: { cidades: ['VILA VELHA','RECANTO DA SEREIA'], lote1:false },
 ODCV: { cidades: ['CARIACICA','VIANA'], lote1:false },
 ODLS: { cidades: ['ANCHIETA','PIUMA','GUARAPARI'], lote1:false },
 ODVT: { cidades: ['VITORIA'], lote1:true },
 ODLN: { cidades: ['SERRA','FUNDAO','ARACRUZ','PRAIA GRANDE','TIMBUI'], lote1:true },
 ODNO: { cidades:[...cgmLote3.DIVISOES.ODNO.cidades], lote1:false, lote3:true, contratos:cgmLote3.CONTRATOS_LOTE3 },
 ODCN: { cidades:[...cgmLote3.DIVISOES.ODCN.cidades], lote1:false, lote3:true, contratos:cgmLote3.CONTRATOS_LOTE3 }
};

// CGM_MEDICAO_PDF_V562
app.use((req,res,next)=>{
 const rota=String(req.path||'');
 const anexo=
   req.method==='POST' &&
   /\/api\/siscom-gateway\/tramitacao$/.test(rota) &&
   req.get('X-CGM-Medicao-Anexo')==='1';

 if(anexo){
   if(!siscomIndividual(req))
     return res.status(401).json({
       error:'Login individual obrigatorio.'
     });

   if(!siscomSameOrigin(req))
     return res.status(403).json({
       error:'Origem nao autorizada.'
     });

   if(!individualWriteAllowed(siscomIndividual(req))||
      process.env.SISCOM_MEDICAO_ANEXO_WRITE_ENABLED!=='true')
     return res.status(403).json({
       error:'Anexacao desabilitada.'
     });

   return express.json({limit:'4300kb'})(req,res,(err)=>{
     if(err)return next(err);
     if(req.body?.operation!=='tram_anexar_medicao')
       return res.status(400).json({
         error:'Transporte exclusivo para PDF.'
       });

     next();
   });
 }

 return express.json({limit:'100kb'})(req,res,next);
});

// CGM_LOGIN_OBRIGATORIO_V1
app.use((req,res,next)=>{
    const rota=req.path.replace(
        /^\/(odvv|odcv|odls|odvt|odln|odno|odcn)(?=\/)/i,''
    );

    if(!/^\/api(?:\/|$)/i.test(rota))
        return next();

    const publicas=new Set([
        'GET /api/siscom-individual/me',
        'POST /api/siscom-individual/login',
        'GET /api/siscom-individual/login-status',
        'POST /api/siscom-individual/logout',
        'GET /api/auth/me',
        'GET /api/auth/login',
        'GET /api/auth/callback',
        'POST /api/auth/logout'
    ]);

    if(publicas.has(req.method+' '+rota))
        return next();

    if(!siscomIndividual(req)){
        res.set('Cache-Control','no-store');
        return res.status(401).json({
            ok:false,
            code:'SISCOM_LOGIN_REQUIRED',
            error:'Entre com seu usuario SISCOM.'
        });
    }

    return next();
});

require('./asfalto-rotas.cjs').install(app,{rest:gatewayRest,authorized:gatewayAuthorized,individual:siscomIndividual,publicDir:path.join(__dirname,'public')});


app.use((req,res,next)=>{
 const pathname=req.url.split('?')[0];
 const match=pathname.match(/^\/(ODVV|ODCV|ODLS|ODVT|ODLN|ODNO|ODCN)(\/api(?:\/.*)?)?\/?$/i);
 if(!match)return next();

 const codigo=match[1].toUpperCase();
 const config=DIVISOES_SS[codigo];

// Contexto obrigatorio para todas as consultas da divisao.
req.divisaoSS={
 codigo,
 lote1:config.lote1,
 cidades:[...config.cidades]
};

 return loteContext.run({
      lote1:config.lote1,
      lote3:config.lote3===true,
      divisao:codigo
    },()=>{

  res.set('X-SS-Divisao',codigo);
  res.set('Cache-Control','no-store');

  if(!match[2]){
   try{
    let html=readPage('index.html');

    const antes="const CIDADES_CONFIGURADAS=['VILA VELHA','CARIACICA','VIANA','GUARAPARI','ANCHIETA','PIUMA','RECANTO DA SEREIA'];";

    if(!html.includes(antes)){
     return res.status(503).send('Configuracao de cidades nao encontrada.');
    }

    html=html.replace(
     antes,
     'const CIDADES_CONFIGURADAS='+JSON.stringify(config.cidades)+';'
    );

     const marker='<div class="tramFilters">';
     if(html.includes(marker)) html=html.replace(marker,'<a class="btn" href="/'+codigo.toLowerCase()+'/asfalto" style="text-decoration:none">ASFALTO</a>'+marker);
    html=html.replaceAll('/api/','/'+codigo+'/api/');
    // CGM: relatorios globais, sem prefixo de divisao.
    html=html.replaceAll(
     '/'+codigo+'/api/relatorios/',
     '/api/relatorios/'
    );
    // Busca por SS nas divisões usa V6 com filtro obrigatório antes da paginação.
    const buscaAntiga="const caminho=direta?'/"+codigo+"/api/localizar-ss-rapida?'+new URLSearchParams({ss:ssBusca,tela:currentScreen,limit:page})";
    const buscaNova="const caminho=direta?'/"+codigo+"/api/pesquisa-global?'+new URLSearchParams({ss:ssBusca,tela:currentScreen,limit:page,offset:window.__pageOffset})";
    if(!html.includes(buscaAntiga))return res.status(503).send('Busca por SS da divisao nao configurada.');
    html=html.replace(buscaAntiga,buscaNova);

    // Inclui scripts externos no encaminhamento da divisao.
    const bootstrap='<script>(function(){'+
     'const p="/'+codigo+'",original=window.fetch;'+
     'window.fetch=function(url,options){'+
     'if(typeof url==="string"&&url.startsWith("/api/")&&!url.startsWith("/api/relatorios/"))url=p+url;'+
     'return original.call(this,url,options);'+
     '};'+
     '})();</script>';

    html=html.replace('<head>','<head>'+bootstrap);


// CGM_RECEPCAO_SERVIDOR_V669

const botaoRecepcao=['ODVT','ODLN'].includes(codigo)
 ? `<button id="recepcaoManualBtn"
 type="button"
 class="btn primary"
 data-recepcao-divisao="${codigo}"
 style="display:inline-flex;white-space:nowrap;background:#123b5d;color:#fff;padding:9px 14px;border-radius:5px"
 disabled
 >+ Recepcionar SS</button>`
 : '';

html=html.replace(
 '<!-- CGM_RECEPCAO_BOTAO_V667 -->',
 botaoRecepcao
);

return res.type('html').send(html);

   }catch(e){
    return res.status(500).send('Falha ao carregar a divisao.');
   }
  }

  req.url=req.url.replace(new RegExp('^/'+codigo,'i'),'');
  const rota=req.url.split('?')[0];

  // CGM_HOME_INDICADORES_V25
  if(rota==='/api/home-indicadores-v24'
      && req.method==='GET'){
    if(!siscomIndividual(req))
      return res.status(401).json({
        error:'Login obrigatorio'
      });
    return next();
  }

   // CGM_LOTE3_LIBERACAO_CONTROLADA_V72
   if(config.lote3){
     // CGM_LOTE3_PERMISSOES_V221
     const usuarioLote3=siscomIndividual(req);

     const rotasSessao=new Set([
       'GET /api/auth/me',
       'GET /api/siscom-individual/me',
       'POST /api/siscom-individual/login',
       'POST /api/siscom-individual/logout',
       'GET /api/siscom-individual/login-status'
     ]);

     if(!rotasSessao.has(req.method+' '+rota)){
       if(!usuarioLote3)
         return res.status(401).json({
           error:'Login SISCOM obrigatorio'
         });

       if(!String(usuarioLote3.uid||'').trim() ||
          String(usuarioLote3.login||'')
            .trim().toLowerCase()!=='dg99.cgm')
         return res.status(403).json({
           error:'LOTE3 em homologacao administrativa'
         });
     }


     const permitidasLote3=new Set([
       'GET /api/home-cache-odvv',
       'GET /api/cidades',
       'GET /api/recepcao',
       'GET /api/pesquisa-global',
       'GET /api/auth/me',
       'GET /api/siscom-individual/me',
       'POST /api/siscom-individual/login',
       'POST /api/siscom-individual/logout',
       'GET /api/siscom-individual/login-status'
     ]);

     if(!permitidasLote3.has(req.method+' '+rota)){
       return res.status(403).json({
         ok:false,
         code:'LOTE3_OPERACAO_NAO_HABILITADA',
         error:'Operacao ainda nao habilitada para esta divisao.'
       });
     }

     if(process.env.CP_PESQUISA_V6==='false'){
       return res.status(503).json({
         ok:false,
         error:'Pesquisa V6 obrigatoria no LOTE3.'
       });
     }
   }

  // CGM_RELATORIO_GLOBAL_V73: rota própria, ainda sujeita à autenticação e ao contexto da divisão.
  if(req.method==='POST' && /^\/api\/relatorio-global\/[^/]+\/[^/]+\/[^/]+$/.test(rota))return next();

  // Somente consultas que podem ser isoladas com seguranca.
  const consultas=new Set([
   '/api/localizar-ss-rapida',
    '/api/siscom-worker/status',
   '/api/gis/localizar-ss',
   '/api/recepcao',
   '/api/recepcao-total-baixar',
   '/api/pesquisa-global',
   '/api/macros',
   '/api/cidades',
   '/api/auth/config',
   '/api/auth/me',
   '/api/siscom-individual/me'
  ]);

  const equipesDivisao =
   req.method==='GET' && rota==='/api/equipes';

  const enviarEquipeDivisao =
   req.method==='POST' && rota==='/api/enviar-equipe';

  const removerEquipeDivisao =
   req.method==='POST' && rota==='/api/remover-equipe';
  // CGM_DUPLICAR_SS_UMOV_V1: liberacao limitada, com validacao no endpoint.
  const consultarRecepcaoManualDivisao =
   req.method==='POST' &&
   req.divisaoSS?.lote1===true &&
   ['ODVT','ODLN'].includes(req.divisaoSS?.codigo) &&
   rota==='/api/recepcao-manual/consultar';

  const duplicarSSDivisao = req.method==='POST' && rota==='/api/duplicar-ss';
  // CGM_RETORNAR_RECEPCAO_DIVISAO_V1
  const retornarRecepcaoDivisao =
    req.method==='POST' && rota==='/api/retornar-recepcao';
  const pdfDivisao =
   req.method==='POST' &&
   (
    rota==='/api/relatorio-pdf' ||
    rota==='/api/relatorio-original-pdf'
   );
  const retornoEquipeDivisao = req.method==='GET' && /^\/api\/retorno-equipe\/[0-9]+$/.test(rota);
const sincronizacaoExistenteDivisao =
 req.method==='POST' &&
 rota==='/api/siscom-gateway/sincronizar-baixa-existente';

  const loginSiscomDivisao =
   (req.method==='POST' && (
    rota==='/api/siscom-individual/login' ||
    rota==='/api/siscom-individual/logout'
   )) ||
   (req.method==='GET' &&
    rota==='/api/siscom-individual/login-status');

  // Consultas SISCOM permitidas nas divisoes.
  // Operacoes que alteram dados continuam bloqueadas.
  const baixaSiscomDivisao =
   req.method==='POST' &&
   (
    rota==='/api/siscom-gateway/baixar-ss' ||
    rota==='/api/siscom-gateway/sincronizar-baixa'
   );
  const consultasSiscomDivisao = (
   req.method==='POST' &&
   (
    [
     '/api/siscom-gateway/consultar-ss',
     '/api/siscom-gateway/consultar-ss-baixa',
     '/api/siscom-gateway/consultar-eventos-ss',
     '/api/siscom-gateway/equipes',
     '/api/siscom-gateway/micros',
     '/api/siscom-gateway/causas',
     '/api/siscom-gateway/complementar-areas',
     '/api/siscom-gateway/complementar-servicos',
     '/api/siscom-gateway/complementar-consultar',
      '/api/siscom-gateway/complementar-criar',
     '/api/siscom-gateway/tramitacao',
     '/api/siscom-gateway/tramitacao-lote'
    ].includes(rota)
   )
  ) || (
   req.method==='GET' &&
   (
    /^\/api\/siscom-gateway\/jobs\/[0-9a-f-]+$/i.test(rota) ||
    (rota==='/api/siscom-gateway/anexo-permissao' ||
     rota==='/api/siscom-gateway/motivos-nao-execucao' ||
     /^\/api\/siscom-gateway\/tentativa-baixa\/[0-9]{2}%2F[0-9]{2}-[0-9]{6}-[0-9]{2}$/i.test(rota) ||
     /^\/api\/siscom-gateway\/tentativa-baixa\/[0-9]{2}\/[0-9]{2}-[0-9]{6}-[0-9]{2}$/.test(rota))
   )
  );

const criarComplementarDivisao =
  req.method==='POST' &&
  rota==='/api/siscom-gateway/complementar-criar';

// COMPLEMENTAR_DIVISAO_VALIDACAO_20261113
if(criarComplementarDivisao){
  const numero=String(req.body?.numero_ss||'').trim();

  if(!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(numero)){
    return res.status(400).json({
      error:'Numero da SS invalido.'
    });
  }

  const schema=config.lote1?'u46915':'u45468';

  return pool.query({
    text:`
      SELECT DISTINCT l.loc_city AS cidade
      FROM ${schema}.task t
      JOIN ${schema}.local l ON l.loc_id=t.loc_id
      WHERE l.loc_integrationid=$1
    `,
    values:[numero],
    query_timeout:7000
  }).then(resultado=>{
    const permitidas=config.cidades.map(normalizarCidade);
    const cidades=resultado.rows.map(
      x=>normalizarCidade(x.cidade||'')
    );

    if(!cidades.length ||
       cidades.some(c=>!c || !permitidas.includes(c))){
      return res.status(403).json({
        error:'SS nao localizada ou nao pertence a esta divisao.'
      });
    }

    return next();

  }).catch(erro=>{
    console.error('Validacao complementar por divisao:',erro.message);
    return res.status(503).json({
      error:'Nao foi possivel validar a divisao da SS.'
    });
  });
}
const materiaisDivisao =
  (req.method==='GET' &&
   (rota==='/api/materiais' || rota==='/api/itens' || rota==='/api/umov/sequencias-fotos')) ||
  (req.method==='POST' &&
   (rota==='/api/itens' || rota==='/api/itens/lote')) ||
  (req.method==='DELETE' &&
   !config.lote1 &&
   /^\/api\/itens\/[0-9]+$/.test(rota));

  // TAGS_DIVISAO_VALIDACAO_20261113
  const tagsDivisao =
    req.method==='POST' && rota==='/api/tags';

  if(tagsDivisao){
    const tarefasRecebidas = req.body?.tarefas;

    const tarefas = [...new Set(
      (Array.isArray(tarefasRecebidas) ? tarefasRecebidas : [])
        .map(Number)
        .filter(x => Number.isSafeInteger(x) && x > 0)
    )];

    if(
      !Array.isArray(tarefasRecebidas) ||
      tarefas.length !== tarefasRecebidas.length ||
      tarefas.length === 0 ||
      tarefas.length > 25
    ){
      return res.status(400).json({
        ok:false,
        error:'Selecione de 1 a 25 tarefas validas.'
      });
    }

    const schema = config.lote1 ? 'u46915' : 'u45468';

    return pool.query({
      text:`
        SELECT
          t.tsk_id,
          l.loc_city AS cidade
        FROM ${schema}.task t
        JOIN ${schema}.local l
          ON l.loc_id = t.loc_id
        WHERE t.tsk_id = ANY($1::bigint[])
      `,
      values:[tarefas],
      query_timeout:7000
    }).then(resultado=>{
      const permitidas = config.cidades.map(normalizarCidade);
      const localizadas = resultado.rows;

      const todasPertencem =
        localizadas.length === tarefas.length &&
        localizadas.every(row =>
          permitidas.includes(normalizarCidade(row.cidade || ''))
        );

      if(!todasPertencem){
        return res.status(403).json({
          ok:false,
          error:'Uma ou mais SS nao pertencem a esta divisao. Nenhuma tag foi alterada.'
        });
      }

      return next();

    }).catch(erro=>{
      console.error('Validacao de tags por divisao:',erro.message);

      return res.status(503).json({
        ok:false,
        error:'Nao foi possivel validar as SS antes de gravar as tags.'
      });
    });
  }
if(materiaisDivisao && rota!=='/api/materiais'){
  const numero=String(
    req.method==='GET' ? req.query?.ss : req.body?.ss
  ).trim();

  if(!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(numero)){
    return res.status(400).json({
      ok:false,
      error:'Numero da SS invalido.'
    });
  }

  const schema=config.lote1?'u46915':'u45468';

  return pool.query({
    text:`SELECT l.loc_city AS cidade
          FROM ${schema}.task t
          JOIN ${schema}.local l ON l.loc_id=t.loc_id
          WHERE l.loc_integrationid=$1
          LIMIT 1`,
    values:[numero],
    query_timeout:7000
  }).then(resultado=>{
    const cidade=normalizarCidade(resultado.rows[0]?.cidade||'');
    const permitidas=config.cidades.map(normalizarCidade);

    if(!cidade||!permitidas.includes(cidade)){
      return res.status(403).json({
        ok:false,
        error:'SS nao pertence a esta divisao.'
      });
    }

    return next();
  }).catch(erro=>{
    console.error('Validacao de materiais:',erro.message);
    return res.status(503).json({
      ok:false,
      error:'Nao foi possivel validar a divisao da SS.'
    });
  });
}
  // Consultas de rejeicao SISCOM por divisao.
  // Nenhuma operacao de escrita oficial e liberada aqui.
  const consultaRejeicaoDivisao =
   (req.method==='POST' &&
    (
 rota==='/api/siscom-gateway/rejeicao-validar' ||
 rota==='/api/siscom-gateway/rejeicao-confirmar' ||
 rota==='/api/siscom-gateway/rejeicao-coletiva' ||
 rota==='/api/siscom-gateway/sincronizar-rejeicao'
)) ||
   (req.method==='GET' &&
    /^\/api\/siscom-gateway\/rejeicao-tentativa\//.test(rota));

  if(consultaRejeicaoDivisao){
   const numero=String(
    req.method==='POST'
     ? req.body?.numero_ss
     : req.params?.numero || decodeURIComponent(
        rota.substring('/api/siscom-gateway/rejeicao-tentativa/'.length)
       )
   ).trim();

   if(!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(numero)){
    return res.status(400).json({
     ok:false,error:'Numero da SS invalido.'
    });
   }

   const numeros=[numero];

   if(rota==='/api/siscom-gateway/rejeicao-coletiva'){
    const lote=req.body?.numeros_ss;

    if(!Array.isArray(lote)||lote.length<1||lote.length>25||
       lote[0]!==numero||
       new Set(lote).size!==lote.length||
       lote.some(n=>typeof n!=='string'||
        !/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(n)))
      return res.status(400).json({error:'Lote invalido'});

    numeros.splice(0,numeros.length,...lote);
   }

   if(req.method==='POST' &&
      req.body?.ss_anterior!==undefined){
    const anterior=String(req.body.ss_anterior).trim();

    if(!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(anterior)||
       anterior===numero)
      return res.status(400).json({
       error:'SS original invalida.'
      });

    numeros.push(anterior);
   }

   const schema=config.lote1?'u46915':'u45468';

   return Promise.all(numeros.map(ss=>pool.query({
    text:`SELECT l.loc_city AS cidade
          FROM ${schema}.task t
          JOIN ${schema}.local l ON l.loc_id=t.loc_id
          WHERE l.loc_integrationid=$1
          LIMIT 1`,
    values:[ss],
    query_timeout:7000
   }))).then(resultados=>{
    const permitidas=config.cidades.map(normalizarCidade);

    if(resultados.some(resultado=>{
      const cidade=normalizarCidade(resultado.rows[0]?.cidade||'');
      return !cidade||!permitidas.includes(cidade);
    })){
     return res.status(403).json({
      ok:false,
      error:'SS nao localizada nesta divisao.'
     });
    }

    return next();
   }).catch(erro=>{
    console.error('Consulta de rejeicao por divisao:',erro.message);
    return res.status(503).json({
     ok:false,
     error:'Nao foi possivel validar a divisao da SS.'
    });
   });
  }
  // CGM_FOTOS_SEPARADAS_V3: escopo de divisao na consulta de sequencias.
  if(req.method==='GET' && (rota==='/api/umov/sequencias-fotos'||rota==='/api/umov/materiais')){
    if(!siscomIndividual(req))return res.status(401).json({ok:false,error:'FaÃ§a login individual no SISCOM.'});
    const numero=String(req.query?.ss||'').trim();
    if(!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(numero))return res.status(400).json({ok:false,error:'SS invalida.'});
    const schema=config.lote1?'u46915':'u45468';
    // CGM_TRAM_RESUMO_V6: validates every related sequence before disclosure.
    if(rota==='/api/umov/materiais'||String(req.query?.todas||'')==='1'){
      const prefixo=numero.slice(0,-2);
      const numeros=Array.from({length:100},(_,i)=>prefixo+String(i).padStart(2,'0'));
      return pool.query({text:`SELECT DISTINCT l.loc_integrationid AS ss,l.loc_city AS cidade FROM ${schema}.local l WHERE l.loc_integrationid=ANY($1::text[]) LIMIT 501`,values:[numeros],query_timeout:10000})
        .then(q=>{
          const permitidas=new Set(config.cidades.map(normalizarCidade));
          if(q.rows.length>=501 || !q.rows.some(x=>x.ss===numero) || q.rows.some(x=>!permitidas.has(normalizarCidade(x.cidade||''))))
            return res.status(403).json({ok:false,error:'Nao foi possivel autorizar todas as sequencias nesta divisao.'});
          return next();
        }).catch(e=>{console.error('Sequencias resumo/divisao:',e.code||e.name);return res.status(503).json({ok:false,error:'Falha ao validar sequencias da divisao.'});});
    }
    return pool.query({text:`SELECT l.loc_city AS cidade FROM ${schema}.local l WHERE l.loc_integrationid=$1 LIMIT 1`,values:[numero],query_timeout:7000})
      .then(q=>{
        const cidade=normalizarCidade(q.rows[0]?.cidade||'');
        if(!cidade||!config.cidades.map(normalizarCidade).includes(cidade))return res.status(403).json({ok:false,error:'SS nao pertence a divisao.'});
        return next();
      }).catch(e=>{console.error('Sequencias fotos divisao:',e.message);return res.status(503).json({ok:false,error:'Falha ao validar divisao.'});});
  }
  // CGM_AGRUPADO_ORIGINAIS_UNICO_V12: leitura, validacao por divisao.
  if(req.method==='GET' && rota==='/api/relatorios-agrupados'){
    const ss=String(req.query?.ss||'').trim();
    const m=/^(\d{2}\/\d{2}-\d{6})-(\d{2})$/.exec(ss);
    if(!m)return res.status(400).json({ok:false,error:'Numero de SS invalido.'});
    const schema=config.lote1?'u46915':'u45468';
    return pool.query({
      text:`SELECT DISTINCT l.loc_city AS cidade
        FROM ${schema}.local l
        WHERE l.loc_integrationid LIKE $1
          AND l.loc_integrationid <= $2
        LIMIT 201`,
      values:[m[1]+'-%',ss],query_timeout:12000
    }).then(q=>{
      const cidades=q.rows.map(x=>normalizarCidade(x.cidade||''));
      const permitidas=new Set(config.cidades.map(normalizarCidade));
      if(!cidades.length)return res.status(404).json({ok:false,error:'SS nao localizada no uMov desta divisao.'});
      if(cidades.length>=201||cidades.some(x=>!x||!permitidas.has(x)))
        return res.status(403).json({ok:false,error:'Uma ou mais sequencias nao pertencem a esta divisao.'});
      return next();
    }).catch(e=>{
      console.error('Relatorio agrupado/divisao:',e.code||e.message);
      return res.status(503).json({ok:false,error:'Nao foi possivel validar as sequencias desta divisao.'});
    });
  }

  // CGM_REJEICAO_UMOV_LOTE_V1 — separacao entre escrita uMov e rejeicao oficial SISCOM.
  if(req.method==='POST' && (rota==='/api/status-umov-rejeitar'||rota==='/api/status-umov-rejeitar/conferir')){
    if(!siscomIndividual(req))return res.status(401).json({ok:false,error:'Login individual SISCOM obrigatorio.'});
    const recebidas=req.body?.tarefas;
    if(!Array.isArray(recebidas)||recebidas.length<1||recebidas.length>25||
      recebidas.some(x=>!Number.isSafeInteger(Number(x))||Number(x)<=0))
      return res.status(400).json({ok:false,error:'Informe de 1 a 25 tarefas validas.'});
    const ids=[...new Set(recebidas.map(Number))];
    const schema=config.lote1?'u46915':'u45468';
    return pool.query({
      text:`SELECT t.tsk_id,l.loc_city AS cidade
                    FROM ${schema}.task t
                    JOIN ${schema}.local l ON l.loc_id=t.loc_id
                    WHERE t.tsk_id=ANY($1::bigint[])`,
      values:[ids],query_timeout:12000
    }).then(q=>{
      const permitidas=new Set(config.cidades.map(normalizarCidade));
      const porId=new Map(q.rows.map(x=>[String(x.tsk_id),normalizarCidade(x.cidade||'')]));
      if(ids.some(id=>!permitidas.has(porId.get(String(id)))))
        return res.status(403).json({ok:false,error:'Uma ou mais SS nao pertencem a divisao. Nenhuma mudanca efetuada.'});
      return next();
    }).catch(e=>{
      console.error('Validacao rejeitar uMov:',e.message);
      return res.status(503).json({ok:false,error:'Nao foi possivel validar as tarefas da divisao.'});
    });
  }
  if(req.method==='POST' && rota==='/api/relatorio-fotos')return next();
  // ANEXAR_RELATORIO_DIVISAO_20261113
  const anexarRelatorioDivisao =
    req.method === 'POST' &&
    rota === '/api/siscom-gateway/anexar-relatorio';

  if(anexarRelatorioDivisao){

    const numero = String(req.body?.numero_ss || '').trim();
    const tarefa = Number(req.body?.tarefa);

    // CGM_ANEXOS_TODAS_DIVISOES_V15
    // O pool seleciona automaticamente o banco e schema.
    if(config.lote1!==emLote1()){
      return res.status(403).json({
        error:'Contexto do lote invalido.'
      });
    }

    if(
      !/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(numero) ||
      !Number.isSafeInteger(tarefa) ||
      tarefa < 1
    ){
      return res.status(400).json({
        error:'SS ou tarefa invalida.'
      });
    }

    return pool.query({
      text:`
        SELECT
          d.tsk_id,
          d.tss_id,
          l.loc_integrationid AS numero_ss,
          l.loc_city AS cidade
        FROM u45468.dbout_task d
        JOIN u45468.task t
          ON t.tsk_id=d.tsk_id
        JOIN u45468.local l
          ON l.loc_id=t.loc_id
        WHERE d.tsk_id=$1
        LIMIT 1
      `,
      values:[tarefa],
      query_timeout:8000
    }).then(resultado=>{

      const registro=resultado.rows[0];
      const cidade=normalizarCidade(registro?.cidade || '');
      const permitidas=config.cidades.map(normalizarCidade);

      if(
        !registro ||
        String(registro.numero_ss || '').trim() !== numero ||
        Number(registro.tss_id) !== 50 ||
        !cidade ||
        !permitidas.includes(cidade)
      ){
        return res.status(403).json({
          error:'Tarefa, SS ou divisao nao autorizada. Nenhum anexo enviado.'
        });
      }

      return next();

    }).catch(erro=>{
      console.error('Validacao de anexo por divisao:',erro.message);

      return res.status(503).json({
        error:'Nao foi possivel validar a SS antes do envio do anexo.'
      });
    });
  }
  if(!(req.method==='POST' && rota==='/api/relatorio-fotos') && !(req.method==='POST' && rota==='/api/relatorio-fotos') && !(req.method==='GET' && rota==='/api/duplicidades/consulta') && !(req.method==='GET' && rota==='/api/umov/sequencias-fotos') && !consultaRejeicaoDivisao && !materiaisDivisao && !criarComplementarDivisao && !tagsDivisao && !anexarRelatorioDivisao && !baixaSiscomDivisao && !equipesDivisao && !enviarEquipeDivisao && !removerEquipeDivisao && !consultarRecepcaoManualDivisao && !duplicarSSDivisao && !retornarRecepcaoDivisao && !pdfDivisao && !retornoEquipeDivisao && !(req.method==='POST' && (rota==='/api/umov/manual-status'||rota==='/api/umov/manual-status/conferir')) && !sincronizacaoExistenteDivisao && !loginSiscomDivisao && !consultasSiscomDivisao && !(req.method==='POST' && rota==='/api/siscom-individual/presenca') && (req.method!=='GET'||!consultas.has(rota))){
   return res.status(403).json({
    ok:false,
    error:'Rota ainda nao liberada para operacao por divisao.'
   });
  }

  if(retornarRecepcaoDivisao){
    const recebidas=req.body?.tarefas;
    const tarefas=Array.isArray(recebidas)?recebidas.map(Number):[];
    if(!tarefas.length||tarefas.length>25||
       tarefas.some(id=>!Number.isSafeInteger(id)||id<=0)||
       new Set(tarefas).size!==tarefas.length){
      return res.status(400).json({
        ok:false,error:'Selecione de 1 a 25 tarefas validas, sem repeticoes.'
      });
    }
    const schema=config.lote1?'u46915':'u45468';
    const permitidas=new Set(config.cidades.map(normalizarCidade));
    return pool.query({
      text:`SELECT DISTINCT t.tsk_id,l.loc_city AS cidade
            FROM ${schema}.task t
            JOIN ${schema}.local l ON l.loc_id=t.loc_id
            WHERE t.tsk_id=ANY($1::bigint[])`,
      values:[tarefas],
      query_timeout:7000
    }).then(resultado=>{
      const idsValidos=new Set(resultado.rows
        .filter(row=>permitidas.has(normalizarCidade(row.cidade||'')))
        .map(row=>String(row.tsk_id)));
      if(idsValidos.size!==tarefas.length||
         tarefas.some(id=>!idsValidos.has(String(id)))){
        return res.status(403).json({
          ok:false,
          error:'Uma ou mais SS nao pertencem a esta divisao. Nenhuma tarefa foi retornada.'
        });
      }
      return next();
    }).catch(erro=>{
      console.error('Validacao retorno recepcao por divisao:',erro.code||erro.message);
      return res.status(503).json({
        ok:false,
        error:'Nao foi possivel validar todas as SS da divisao. Nenhuma alteracao enviada ao uMov.'
      });
    });
  }
  if(baixaSiscomDivisao){
   const numero=String(req.body?.numero_ss||'').trim();

   if(!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(numero)){
    return res.status(400).json({
     ok:false,
     error:'Numero da SS invalido.'
    });
   }

   const schema=config.lote1?'u46915':'u45468';

   return pool.query({
    text:`SELECT l.loc_city AS cidade
          FROM ${schema}.task t
          JOIN ${schema}.local l ON l.loc_id=t.loc_id
          WHERE l.loc_integrationid=$1
          LIMIT 1`,
    values:[numero],
    query_timeout:15000
   }).then(resultado=>{
    const cidade=normalizarCidade(resultado.rows[0]?.cidade||'');
    const cidadesPermitidas=config.cidades.map(normalizarCidade);

    if(!cidade||!cidadesPermitidas.includes(cidade)){
     return res.status(403).json({
      ok:false,
      error:'SS nao localizada ou nao pertence a esta divisao. Nenhuma baixa enviada.'
     });
    }

    return next();
   }).catch(erro=>{
    console.error('Validacao da divisao antes da baixa:',erro.message);
    return res.status(503).json({
     ok:false,
     error:'Nao foi possivel validar a divisao da SS. Nenhuma baixa enviada.'
    });
   });
  }
  const permitidas=config.cidades.map(normalizarCidade);

  if(rota==='/api/cidades'){
   return res.json({
    ok:true,
    rows:config.cidades.map(cidade=>({cidade}))
   });
  }

  if(rota==='/api/recepcao'||rota==='/api/pesquisa-global'||rota==='/api/recepcao-total-baixar'){

   const u=new URL(req.url,'http://local');

   // O filtro selecionado so pode conter cidades da propria divisao.
   const solicitadas=String(
    u.searchParams.get('municipios')||''
   ).split('\u001f').map(normalizarCidade).filter(Boolean);

   if(solicitadas.some(c=>!permitidas.includes(c))){
    return res.status(403).json({
     ok:false,
     error:'Municipio nao pertence a esta divisao.'
    });
   }

   const cidades=solicitadas.length
    ? [...new Set(solicitadas)]
    : permitidas;

   // Escopo interno: a pesquisa V6 nao depende do navegador.
   req.divisaoSS={
    codigo,
    lote1:config.lote1,
    cidades
   };

   u.searchParams.set('municipios',cidades.join('\u001f'));

   // Todas as abas das divisoes, inclusive Recepcao, usam a pesquisa V6.
   // A rota antiga podia devolver pagina incompleta ou cidade divergente.
   if(rota==='/api/recepcao'){
    if(process.env.CP_PESQUISA_V6==='false'){
     return res.status(503).json({ok:false,error:'Pesquisa V6 necessaria para consultar a divisao.'});
    }
    u.pathname='/api/pesquisa-global';
    u.searchParams.set('tela','recepcao');
    u.searchParams.delete('cidade');
    res.set('X-SS-Consulta','v6-recepcao');
   }

   req.url=u.pathname+u.search;

   // Segunda protecao: nao entregar SS fora da divisao,
   // mesmo se uma consulta retornar uma cidade inesperada.
   const jsonOriginal=res.json.bind(res);

   res.json=function(dados){
    if(dados&&Array.isArray(dados.rows)){
     const rows=dados.rows.filter(item=>
      cidades.includes(normalizarCidade(item.cidade))
     );

     if(rows.length!==dados.rows.length){
      console.error('[DIVISOES] Divergencia de municipio na consulta',codigo,rota,
        dados.rows.length-rows.length);
      res.status(503);return jsonOriginal({ok:false,error:'Inconsistencia no filtro de municipios. Consulta bloqueada para evitar SS de outra divisao.'});
     }
    }

    return jsonOriginal(dados);
   };
  }

  next();
 });
});
app.use((req,res,next)=>{
 const url=req.url.split('?')[0];
 const pagina=url==='/lote1'||url==='/lote1/';
 const api=url.startsWith('/lote1/api/');
 if(!pagina&&!api)return next();
 return loteContext.run({lote1:true},()=>{
  if(nomeBancoLote1===process.env.DB_NAME)return res.status(503).send('Banco Lote 1 deve ser diferente do banco principal.');
  if(pagina){
   try{
    let html=readPage('index.html');
    const antes="const CIDADES_CONFIGURADAS=['VILA VELHA','CARIACICA','VIANA','GUARAPARI','ANCHIETA','PIUMA','RECANTO DA SEREIA'];";
    if(!html.includes(antes))return res.status(503).send('Lista de cidades do layout mudou; atualize o integrador do Lote 1.');
    html=html.replace(antes,"const CIDADES_CONFIGURADAS=['VIT\u00D3RIA','SERRA','FUND\u00C3O','ARACRUZ'];");
    html=html.replaceAll('/api/','/lote1/api/');
    res.set('Cache-Control','no-store');
    return res.type('html').send(html);
   }catch(err){return res.status(500).send('Nao foi possivel abrir a tela do Lote 1: '+err.message)}
  }
  req.url=req.url.slice('/lote1'.length);
  if(req.url.split('?')[0]==='/api/lote-diagnostico'&&req.method==='GET'){
   return poolLote1.query({text:`SELECT current_database() AS banco, current_user AS usuario,
    to_regclass($1) IS NOT NULL AS task, to_regclass($2) IS NOT NULL AS dbout_task,
    to_regclass($3) IS NOT NULL AS local, to_regclass($4) IS NOT NULL AS dbout_local,
    to_regclass($5) IS NOT NULL AS agent, to_regclass($6) IS NOT NULL AS tasktype`,
    values:['"'+schemaLote1+'".task','"'+schemaLote1+'".dbout_task','"'+schemaLote1+'".local','"'+schemaLote1+'".dbout_local','"'+schemaLote1+'".agent','"'+schemaLote1+'".tasktype'],query_timeout:8000})
    .then(q=>res.json({ok:true,...q.rows[0],schema:schemaLote1,cidades:LOTE1_CIDADES}))
    .catch(e=>res.status(503).json({ok:false,error:e.message}));
  }
  // Todas as listagens principais ficam restritas aos quatro municipios.
  if(req.method==='GET'&&(/^\/api\/(recepcao|pesquisa-global)$/.test(req.url.split('?')[0]))){
   const p=new URL(req.url,'http://local');
   const escolhido=p.searchParams.get('cidade');
   const valores=escolhido?escolhido.split('\u001f').filter(Boolean).map(normalizarCidade):LOTE1_CIDADES;
   if(valores.some(x=>!LOTE1_CIDADES.includes(x)))return res.status(400).json({ok:false,error:'Municipio nao permitido no Lote 1.'});
   // A consulta principal filtra no SQL; a interface mantem o filtro visual.
   p.searchParams.set('cidade',valores.join('\u001f'));
   req.url=p.pathname+p.search;
  }
  next();
 });
});

const invalidatingRoutes=new Set([
 '/api/auth/logout','/api/duplicar-ss','/api/enviar-equipe','/api/status-integracao','/api/status-umov-rejeitar','/api/umov/manual-status','/api/remover-equipe',
 '/api/retornar-recepcao','/api/tags','/api/duplicidades/aplicar-tag',
 '/api/siscom-gateway/sincronizar-baixa','/api/siscom-gateway/sincronizar-baixa-existente',
 '/api/siscom-gateway/sincronizar-rejeicao'
]);
app.use((req,res,next)=>{
 const route=req.url.split('?')[0];
 const started=process.hrtime.bigint();
 res.on('finish',()=>{
  if(!['GET','HEAD','OPTIONS'].includes(req.method)&&invalidatingRoutes.has(route)&&res.statusCode<400){
   cache.clear(); performance.invalidate();
  }
  const ms=Number(process.hrtime.bigint()-started)/1e6;
  if(process.env.PERF_LOG==='true'&&ms>=1000)console.info('[performance]',req.method,req.path,res.statusCode,Math.round(ms)+'ms');
 });
 next();
});

// Teste de SSO OIDC (desativado por padrÃ£o). Nunca recebe senhas do uMov.
const crypto=require('node:crypto');
const OIDC_ENABLED=process.env.UMOV_OIDC_ENABLED==='true';
const OIDC_ISSUER='https://login.umov.me/realms/umovme';
const OIDC_CLIENT=process.env.UMOV_OIDC_CLIENT_ID||'';
const OIDC_BASE=(process.env.APP_BASE_URL||'').replace(/\/$/,'');
const OIDC_SECRET=process.env.SESSION_SECRET||'';
const OIDC_COOKIE='ss_oidc_session', OIDC_FLOW='ss_oidc_flow';
function b64(x){return Buffer.from(x).toString('base64url')}
function signed(value){const payload=b64(JSON.stringify(value));return payload+'.'+crypto.createHmac('sha256',OIDC_SECRET).update(payload).digest('base64url')}
function verified(token){try{const [p,sig]=String(token||'').split('.');if(!p||!sig||!OIDC_SECRET)return null;const expected=crypto.createHmac('sha256',OIDC_SECRET).update(p).digest('base64url');if(sig.length!==expected.length||!crypto.timingSafeEqual(Buffer.from(sig),Buffer.from(expected)))return null;const x=JSON.parse(Buffer.from(p,'base64url').toString());if(!x.exp||x.exp<Date.now())return null;return x}catch{return null}}
function cookies(req){return Object.fromEntries((req.headers.cookie||'').split(';').map(x=>x.trim().split(/=(.*)/s).slice(0,2)).filter(x=>x.length===2).map(([k,v])=>[k,decodeURIComponent(v)]))}
function cookie(res,name,value,maxAge){res.append('Set-Cookie',`${name}=${encodeURIComponent(value)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`)}
function ready(){return OIDC_ENABLED&&OIDC_CLIENT&&OIDC_BASE.startsWith('https://')&&OIDC_SECRET.length>=32}
async function metadata(){const r=await fetch(OIDC_ISSUER+'/.well-known/openid-configuration',{signal:AbortSignal.timeout(6000)});if(!r.ok)throw Error('NÃ£o foi possÃ­vel consultar configuraÃ§Ã£o OIDC');const m=await r.json();if(m.issuer!==OIDC_ISSUER)throw Error('Emissor OIDC inesperado');return m}
app.get('/api/auth/config',(req,res)=>res.json({enabled:OIDC_ENABLED,ready:!!ready(),provider:'uMov (Keycloak)',message:OIDC_ENABLED&&!ready()?'ConfiguraÃ§Ã£o OIDC incompleta':''}));
app.get('/api/auth/login',async(req,res)=>{if(!ready())return res.status(503).send('SSO nÃ£o configurado: verifique as variÃ¡veis de ambiente.');try{const m=await metadata();const state=b64(crypto.randomBytes(24)),nonce=b64(crypto.randomBytes(24)),verifier=b64(crypto.randomBytes(32)),challenge=b64(crypto.createHash('sha256').update(verifier).digest());cookie(res,OIDC_FLOW,signed({state,nonce,verifier,exp:Date.now()+300000}),300);const u=new URL(m.authorization_endpoint);for(const [k,v] of Object.entries({client_id:OIDC_CLIENT,response_type:'code',redirect_uri:OIDC_BASE+'/api/auth/callback',scope:'openid profile email',state,nonce,code_challenge:challenge,code_challenge_method:'S256'}))u.searchParams.set(k,v);res.redirect(u.toString())}catch(e){res.status(502).send('Falha ao iniciar autenticaÃ§Ã£o: '+e.message)}});
app.get('/api/auth/callback',async(req,res)=>{cookie(res,OIDC_FLOW,'',0);if(!ready())return res.status(503).send('SSO indisponÃ­vel');const flow=verified(cookies(req)[OIDC_FLOW]);if(!flow||!req.query.code||req.query.state!==flow.state)return res.status(400).send('SessÃ£o de login invÃ¡lida ou expirada.');try{const m=await metadata();const body=new URLSearchParams({grant_type:'authorization_code',client_id:OIDC_CLIENT,code:String(req.query.code),redirect_uri:OIDC_BASE+'/api/auth/callback',code_verifier:flow.verifier});if(process.env.UMOV_OIDC_CLIENT_SECRET)body.set('client_secret',process.env.UMOV_OIDC_CLIENT_SECRET);const tr=await fetch(m.token_endpoint,{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body,signal:AbortSignal.timeout(8000)});if(!tr.ok)throw Error('Troca do cÃ³digo rejeitada ('+tr.status+'). Verifique cliente e URL de retorno.');const tokens=await tr.json();if(!tokens.id_token)throw Error('ID token nÃ£o recebido');const parts=tokens.id_token.split('.');if(parts.length!==3)throw Error('ID token invÃ¡lido');const hdr=JSON.parse(Buffer.from(parts[0],'base64url')),claims=JSON.parse(Buffer.from(parts[1],'base64url'));const jwks=await fetch(m.jwks_uri,{signal:AbortSignal.timeout(6000)}).then(r=>r.json());const jwk=jwks.keys.find(k=>k.kid===hdr.kid&&k.kty==='RSA');if(hdr.alg!=='RS256'||!jwk)throw Error('Algoritmo ou chave de assinatura nÃ£o aceitos');const key=crypto.createPublicKey({key:jwk,format:'jwk'});if(!crypto.verify('RSA-SHA256',Buffer.from(parts[0]+'.'+parts[1]),key,Buffer.from(parts[2],'base64url')))throw Error('Assinatura invÃ¡lida');const now=Math.floor(Date.now()/1000);if(claims.iss!==OIDC_ISSUER||!(claims.aud===OIDC_CLIENT||(Array.isArray(claims.aud)&&claims.aud.includes(OIDC_CLIENT)))||claims.exp<=now||claims.iat>now+60||claims.nonce!==flow.nonce)throw Error('Claims OIDC invÃ¡lidas');cookie(res,OIDC_COOKIE,signed({sub:claims.sub,name:claims.preferred_username||claims.name||claims.sub,login:claims.preferred_username||null,exp:Date.now()+Math.min(3600000,(claims.exp-now)*1000)}),3600);res.redirect('/')}catch(e){res.status(401).send('NÃ£o foi possÃ­vel concluir o login: '+e.message)}});
app.get('/api/auth/me',(req,res)=>{const x=OIDC_ENABLED?verified(cookies(req)[OIDC_COOKIE]):null;res.json({enabled:OIDC_ENABLED,authenticated:!!x,user:x?{id:x.sub,name:x.name}:null,permissionsVerified:false})});
app.post('/api/auth/logout',(req,res)=>{cookie(res,OIDC_COOKIE,'',0);res.json({ok:true})});


// === SISCOM INDIVIDUAL (VPN worker; tokens ficam somente na memoria do worker) ===
const SISCOM_USER_COOKIE='ss_siscom_individual';
const SISCOM_PENDING_COOKIE='ss_siscom_pending';
const SISCOM_SID_TTL=4*60*60*1000;
function siscomIndividualReady(){
 return OIDC_SECRET.length>=32 &&
  String(process.env.SISCOM_GATEWAY_SIGNING_SECRET||'').length>=32 &&
  !!process.env.SISCOM_AUTH_PUBLIC_KEY && !!process.env.SUPABASE_URL && !!process.env.SUPABASE_SECRET_KEY;
}
function siscomIndividual(req){
 const s=siscomIndividualReady()?verified(cookies(req)[SISCOM_USER_COOKIE]):null;
 return s&&s.role==='siscom_individual'&&/^[0-9a-f]{64}$/.test(String(s.sid||''))?s:null;
}
function siscomCanonical(value){
 if(Array.isArray(value))return '['+value.map(siscomCanonical).join(',')+']';
 if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+siscomCanonical(value[k])).join(',')+'}';
 return JSON.stringify(value);
}
function signedTask(operation,basePayload,sid){
 if(!siscomIndividualReady())throw Error('Login individual nao configurado');
 const exp=Date.now()+120000;
 const message=siscomCanonical({operation,sid,exp,payload:basePayload});
 const mac=crypto.createHmac('sha256',process.env.SISCOM_GATEWAY_SIGNING_SECRET).update(message).digest('hex');
 return {...basePayload,__siscom_identity:{sid,exp,mac}};
}
function individualJobPayload(req,operation,payload){
 const user=siscomIndividual(req);
 return user?signedTask(operation,payload,user.sid):payload;
}
async function siscomCreateJob(operation,payload){
 const jobs=await gatewayRest('siscom_gateway_jobs',{
  method:'POST',headers:{Prefer:'return=representation'},
  body:JSON.stringify({operation,status:'pendente',payload})
 });
 if(!jobs?.[0]?.id)throw Error('Fila SISCOM sem ID de tarefa');
 return {id:jobs[0].id,status:jobs[0].status};
}
function sealedCredentials(login,senha){
 // AES-256-GCM + RSA-OAEP-SHA256: nenhuma senha ou token em texto legivel na fila.
 const publicKey=crypto.createPublicKey(Buffer.from(process.env.SISCOM_AUTH_PUBLIC_KEY,'base64').toString('utf8'));
 const key=crypto.randomBytes(32),iv=crypto.randomBytes(12);
 const cipher=crypto.createCipheriv('aes-256-gcm',key,iv);
 const plain=Buffer.from(JSON.stringify({login,password:Buffer.from(senha,'utf8').toString('base64')}),'utf8');
 try{
  const encrypted=Buffer.concat([cipher.update(plain),cipher.final()]);
  return {key:crypto.publicEncrypt({key:publicKey,oaepHash:'sha256',padding:crypto.constants.RSA_PKCS1_OAEP_PADDING},key).toString('base64'),iv:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),data:encrypted.toString('base64')};
 }finally{plain.fill(0);key.fill(0)}
}
// CGM_SPC_PRIVADO_V1
function cgmSpcPermitido(req){
 const u=siscomIndividual(req);
 return !!(u && String(u.uid||'').trim() && String(u.login||'').trim().toLowerCase()==='dg99.cgm');
}
function cgmSpcGuard(req,res,next){
 res.set('Cache-Control','private, no-store, max-age=0');
 res.set('Vary','Cookie');
 if(!siscomIndividual(req))return res.status(401).send('Login SISCOM necessario.');
 if(!cgmSpcPermitido(req))return res.status(403).send('Acesso restrito ao SPC.');
 next();
}
app.get('/api/spc/permissao',(req,res)=>{
 res.set('Cache-Control','private, no-store, max-age=0');res.set('Vary','Cookie');
 res.json({permitido:cgmSpcPermitido(req)});
});
// Qualquer nova API do SPC deve ser registrada depois deste guard.
app.use('/api/spc',cgmSpcGuard);
app.get('/spc',cgmSpcGuard,(req,res)=>res.sendFile(require('path').join(__dirname,'views','spc','index.html')));
app.get('/spc/:pagina',cgmSpcGuard,(req,res)=>{
 const permitidas=new Set(["acompanhamento-medicao", "baixas-ss", "central-operacoes", "configuracoes", "controle-asfalto", "controle-materiais", "controle-rdo", "gestao-desvios", "home", "planejado-realizado", "planejamento-contratual", "planejamento-diario", "previsto-medido-contratual", "previsto-medido-servicos", "produtividade", "projecao-fechamento", "relatorios", "tramitacao"]);
 if(!permitidas.has(req.params.pagina))return res.status(404).send('Pagina nao encontrada');
 res.sendFile(require('path').join(__dirname,'views','spc',req.params.pagina+'.html'));
});
// FIM CGM_SPC_PRIVADO_V1

app.get('/api/siscom-individual/me',(req,res)=>{
 res.set('Cache-Control','no-store');
 const user=siscomIndividual(req);
 res.json({configured:!!siscomIndividualReady(),authenticated:!!user,user:user?{idUsuario:user.uid,nome:user.name,login:user.login}:null,writeEnabled:!!(user&&individualWriteAllowed(user)),rejeicaoEnabled:!!(user&&process.env.SISCOM_REJEICAO_WRITE_ENABLED==='true')});
});
function individualWriteAllowed(user){
 if(process.env.SISCOM_INDIVIDUAL_WRITE_ENABLED!=='true')return false;

 // AUTORIZACAO CENTRALIZADA:
 // Qualquer usuario com sessao individual SISCOM valida.
 // O SISCOM continua sendo responsavel pela autorizacao oficial.
 return !!(user && String(user.uid||'').trim());
}
// NÃ£o expor endpoint de login em HTTP nem aceitar chamadas cross-site.
function siscomSameOrigin(req){
 const origin=req.get('Origin');
 if(!origin)return false;
 try {return new URL(origin).host===req.get('host')&&new URL(origin).protocol==='https:'}catch{return false}
}
app.post('/api/siscom-individual/login',async(req,res)=>{
 res.set('Cache-Control','no-store');
 if(!siscomIndividualReady())return res.status(503).json({error:'Configure SISCOM_AUTH_PUBLIC_KEY e SISCOM_GATEWAY_SIGNING_SECRET no Vercel.'});
 if(!siscomSameOrigin(req))return res.status(403).json({error:'Origem de login nÃ£o autorizada'});
 const login=String(req.body?.login||'').trim(),password=String(req.body?.password||'');
 if(!/^[a-zA-Z0-9_.@-]{2,80}$/.test(login)||password.length<1||password.length>256)return res.status(400).json({error:'Login ou senha em formato invÃ¡lido'});
 const sid=crypto.randomBytes(32).toString('hex');
 try{
  const envelope=sealedCredentials(login,password);
  const job=await siscomCreateJob('siscom_login_individual',signedTask('siscom_login_individual',{envelope},sid));
  cookie(res,SISCOM_PENDING_COOKIE,signed({role:'siscom_pending',sid,job_id:job.id,exp:Date.now()+120000}),120);
  res.status(202).json({status:'pendente'});
 }catch(e){console.error('SISCOM individual (sem dados sensiveis):',e.message);res.status(502).json({error:'Falha ao encaminhar login ao worker'});}
});

 // CGM_ESTABILIDADE_V11
 function cgmClassificarLoginV11(message){
    const m=String(message||'')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g,'')
      .toLowerCase();

    if(/assinatura de tarefa expirada|token siscom ja expirado/.test(m))
      return {status:401,code:'SISCOM_LOGIN_EXPIRED',
        error:'A tentativa de login expirou. Tente novamente.'};

    if(/autenticacao siscom recusada \(http 403\)/.test(m))
      return {status:403,code:'SISCOM_ACCESS_DENIED',
        error:'Acesso recusado pelo SISCOM. Verifique suas permissoes.'};

    if(/autenticacao siscom recusada \(http (400|401)\)|credenciais siscom rejeitadas/.test(m))
      return {status:401,code:'SISCOM_CREDENTIALS_REJECTED',
        error:'Autenticacao recusada pelo SISCOM. Confira as credenciais.'};

    if(/servico de autenticacao siscom indisponivel|timeout|fetch failed|econn|enotfound|abort/.test(m))
      return {status:503,code:'SISCOM_UNAVAILABLE',
        error:'Comunicacao com o SISCOM indisponivel. Tente novamente.'};

    return {status:502,code:'SISCOM_LOGIN_FAILED',
      error:'Nao foi possivel concluir a autenticacao SISCOM.'};
 }

app.get('/api/siscom-individual/login-status',async(req,res)=>{
 res.set('Cache-Control','no-store');
 const pending=verified(cookies(req)[SISCOM_PENDING_COOKIE]);
 if(!pending||pending.role!=='siscom_pending')return res.status(401).json({error:'SolicitaÃ§Ã£o de login expirada'});
 try{
  const rows=await gatewayRest('siscom_gateway_jobs?select=id,operation,status,result,error_message,payload&id=eq.'+pending.job_id+'&limit=1');
  const job=rows?.[0];
  if(!job||job.operation!=='siscom_login_individual'||job.payload?.__siscom_identity?.sid!==pending.sid)return res.status(403).json({error:'Login nÃ£o corresponde Ã  sessÃ£o'});

  if(job.status==='erro'){
   cookie(res,SISCOM_PENDING_COOKIE,'',0);
   const falha=cgmClassificarLoginV11(job.error_message);
   return res.status(falha.status).json({
    error:falha.error,code:falha.code
   });
  }

  if(job.status!=='concluido')return res.status(202).json({status:'pendente'});
  const user=job.result;
  if(!user||!user.idUsuario||!user.nome)return res.status(502).json({error:'Resposta de identidade incompleta'});

  const agora=Date.now();
  const validadeWorker=Number(user.expiresAt);

  if(!Number.isSafeInteger(validadeWorker) ||
     validadeWorker<=agora+1000){
    cookie(res,SISCOM_PENDING_COOKIE,'',0);
    return res.status(401).json({
      code:'SISCOM_LOGIN_EXPIRED',
      error:'Sessao SISCOM expirada ou sem validade confirmada. Entre novamente.'
    });
  }

  const exp=Math.min(validadeWorker,agora+SISCOM_SID_TTL);
  const ttl=Math.floor((exp-agora)/1000);

  cookie(res,SISCOM_PENDING_COOKIE,'',0);
  cookie(res,SISCOM_USER_COOKIE,signed({role:'siscom_individual',sid:pending.sid,uid:user.idUsuario,name:String(user.nome).slice(0,120),login:String(user.login||'').slice(0,80),exp}),ttl);
  res.json({status:'autenticado',user:{idUsuario:user.idUsuario,nome:user.nome,login:user.login},writeEnabled:individualWriteAllowed({uid:user.idUsuario})});
 }catch(e){console.error('SISCOM login status:',e.message);res.status(502).json({error:'Falha ao conferir autenticaÃ§Ã£o'});}
});
app.post('/api/siscom-individual/logout',async(req,res)=>{
 res.set('Cache-Control','no-store');
 if(!siscomSameOrigin(req))return res.status(403).json({error:'Origem nÃ£o autorizada'});
 const user=siscomIndividual(req);
 cookie(res,SISCOM_PENDING_COOKIE,'',0);
 cookie(res,SISCOM_USER_COOKIE,'',0);
 if(user){
  try{await enviarPresenca(user,{evento:'logout'})}catch{}
   try{await siscomCreateJob('siscom_logout_individual',signedTask('siscom_logout_individual',{},user.sid))}
  catch(e){console.error('Logout SISCOM: limpeza local; worker expira sessao automaticamente:',e.message)}
 }
 res.json({ok:true});
});

// CGM_PRESENCA_V4
async function enviarPresenca(user,payload){
    const url=String(process.env.CGM_GATEWAY_URL||'');
    const secret=String(process.env.CGM_GATEWAY_SECRET||'');

    if(!/^https:\/\/(?:[a-z0-9-]+\.ngrok-free\.dev|cgm\.tail03048b\.ts\.net:10000)\/?$/i.test(url))
        throw Error('Gateway invalido');

    if(!/^[a-f0-9]{64}$/.test(secret))
        throw Error('Gateway nao configurado');

    const r=await fetch(url.replace(/\/$/,'')+'/v2/cgm_presenca',{
        method:'POST',
        headers:{
            Authorization:'Bearer '+secret,
            'Content-Type':'application/json',
            'ngrok-skip-browser-warning':'true'
        },
        body:JSON.stringify({
            operation:'siscom_presence',
            payload:signedTask('siscom_presence',payload,user.sid)
        }),
        redirect:'error',
        signal:AbortSignal.timeout(5000)
    });

    return r.status;
}

app.post('/api/siscom-individual/presenca',async(req,res)=>{
    res.set('Cache-Control','no-store');

    if(!siscomSameOrigin(req))
        return res.status(403).json({ok:false});

    const user=siscomIndividual(req);

    if(!user)
        return res.status(401).json({ok:false});

    try{
        const status=await enviarPresenca(user,{
            evento:'heartbeat',
            interagiu:req.body?.interagiu===true,
            idade_interacao_ms:Math.min(
                900000,
                Math.max(0,Number(req.body?.idade_interacao_ms)||0)
            )
        });

        return res.status(
            status===200?200:status===401?401:503
        ).json({ok:status===200});

    }catch{
        return res.status(503).json({ok:false});
    }
});

// === FIM SISCOM INDIVIDUAL ===

// SISCOM Gateway: healthcheck de integraÃ§Ã£o. NÃ£o encaminha requisiÃ§Ãµes arbitrÃ¡rias Ã  VPN.
// Protegido por token exclusivo de servidor, mesmo quando o SSO opcional estÃ¡ desativado.
// Login administrativo TEMPORÃRIO: senha digitada UMA VEZ por sessÃ£o.
// NÃ£o Ã© login SISCOM nem identifica individualmente o programador.
const GATEWAY_COOKIE='ss_gateway_admin';
function adminReady(){return (process.env.SISCOM_ADMIN_PASSWORD||'').length>=16 && OIDC_SECRET.length>=32;}
function adminSession(req){const x=adminReady()?verified(cookies(req)[GATEWAY_COOKIE]):null;return !!(x&&x.role==='siscom_admin');}
app.post('/api/siscom-admin/login',(req,res)=>{
 if(!adminReady())return res.status(503).json({error:'Configure SISCOM_ADMIN_PASSWORD (16+ caracteres) e SESSION_SECRET (32+ caracteres) no Vercel.'});
 const supplied=String(req.body?.password||'');const expected=process.env.SISCOM_ADMIN_PASSWORD;
 const a=crypto.createHash('sha256').update(supplied).digest();
 const b=crypto.createHash('sha256').update(expected).digest();
 if(!crypto.timingSafeEqual(a,b))return res.status(401).json({error:'Senha administrativa incorreta'});
 cookie(res,GATEWAY_COOKIE,signed({role:'siscom_admin',exp:Date.now()+4*3600000}),4*3600);
 res.set('Cache-Control','no-store').json({ok:true});
});
app.post('/api/siscom-admin/logout',(req,res)=>{cookie(res,GATEWAY_COOKIE,'',0);res.json({ok:true})});
function gatewayAuthorized(req) {
 if(siscomIndividual(req))return true;
 if(adminSession(req))return true;
 if(!ready())return false;
 const sessao=verified(cookies(req)[OIDC_COOKIE]);
 return !!(sessao&&sessao.sub);
}
function gatewayCanWrite(req) {
 const individual=siscomIndividual(req);
 if(individual)return individualWriteAllowed(individual);
 if(adminSession(req))return true; // conta administrativa compartilhada: apenas testes autorizados
 if(!gatewayAuthorized(req))return false;
 const sessao=verified(cookies(req)[OIDC_COOKIE]);
 const allow=String(process.env.SISCOM_BAIXA_ALLOWED_USERS||'').split(',').map(x=>x.trim().toLowerCase()).filter(Boolean);
 return allow.length>0&&allow.includes(String(sessao.name||'').toLowerCase());
}
async function gatewayRest(route, options = {}) {
 // CGM_DUPLICIDADES_LOCAL_V1: somente leitura, sem fallback silencioso.
 if (['ss_duplicidades_indice','ss_duplicidades_controle'].includes(String(route).split('?')[0]) && process.env.CGM_DUPLICIDADES_BACKEND==='local') {
  if (String(options.method||'GET').toUpperCase()!=='GET') throw Error('Indice local somente leitura via Gateway');
  const url=String(process.env.CGM_GATEWAY_URL||'');
  const secret=String(process.env.CGM_GATEWAY_SECRET||'');
  if (( !(process.env.CGM_MONITORAMENTO_HOMOLOGACAO==='true' && url==='http://127.0.0.1:8787') && !/^https:\/\/(?:[a-z0-9-]+\.ngrok-free\.dev|cgm\.tail03048b\.ts\.net:10000)\/?$/i.test(url) )||!/^[a-f0-9]{64}$/.test(secret)) throw Error('Gateway local nao configurado');
  const response=await fetch(url.replace(/\/$/,'')+'/v2/'+route,{headers:{Authorization:'Bearer '+secret,'ngrok-skip-browser-warning':'true'},redirect:'error',signal:options.signal||AbortSignal.timeout(12000)});
  if(!response.ok)throw Error('Duplicidades Gateway HTTP '+response.status);
  return response.json();
 }
 const tabela = String(route).split('?')[0];
 const filaLocal = [
  'siscom_gateway_jobs',
  'siscom_worker_status'
 ].includes(tabela);

 const modo = process.env.CGM_QUEUE_BACKEND || 'supabase';

 if (filaLocal && modo !== 'supabase') {
  if (modo !== 'local') {
   throw Error('Modo de fila invalido');
  }

  const url = process.env.CGM_GATEWAY_URL || '';
  const secret = process.env.CGM_GATEWAY_SECRET || '';

  if (( !(process.env.CGM_MONITORAMENTO_HOMOLOGACAO==='true' && url==='http://127.0.0.1:8787') && !/^https:\/\/(?:[a-z0-9-]+\.ngrok-free\.dev|cgm\.tail03048b\.ts\.net:10000)\/?$/i.test(url) ) ||
      !/^[a-f0-9]{64}$/.test(secret)) {
   throw Error('Gateway local nao configurado');
  }

  // CGM_LONG_POLL_V1
  const metodo = String(options.method || 'GET').toUpperCase();

  if (tabela === 'siscom_gateway_jobs' && metodo === 'GET') {
   const consulta = new URL(route, 'https://local.invalid');

   if (consulta.searchParams.has('id') &&
       !consulta.searchParams.has('wait_ms')) {

    const campos = (consulta.searchParams.get('select') || '').split(',');

    if (campos.includes('status')) {
     consulta.searchParams.set('wait_ms', '10000');
     route = tabela + '?' + consulta.searchParams.toString();
    }
   }
  }

  const response = await fetch(
   url.replace(/\/$/, '') + '/v2/' + route,
   {
    ...options,
    headers: {
     ...(options.headers || {}),
     Authorization: 'Bearer ' + secret,
     'Content-Type': 'application/json',
     'ngrok-skip-browser-warning': 'true'
    },
    redirect: 'error',
    signal: AbortSignal.timeout(15000)
   }
  );

  if (!response.ok) {
   throw Error('Gateway local HTTP ' + response.status);
  }

  return response.json();
 }

 const url = process.env.SUPABASE_URL;
 const key = process.env.SUPABASE_SECRET_KEY;
 if (!url || !/^https:\/\//.test(url) || !key) throw Error('Supabase nÃ£o configurado no servidor');
 const response = await fetch(url.replace(/\/$/, '') + '/rest/v1/' + route, {
  ...options,
  headers: { apikey:key, Authorization:'Bearer '+key, 'Content-Type':'application/json', ...(options.headers || {}) },
  signal:AbortSignal.timeout(10000)
 });
 if (!response.ok) throw Error('Supabase HTTP '+response.status);
 return response.json();
}
// SISCOM_WORKER_STATUS_API_V1
app.get('/api/siscom-worker/status', async (req, res) => {
  res.set('Cache-Control', 'no-store');

  if (!siscomIndividual(req) && !gatewayAuthorized(req)) {
    return res.status(401).json({
      ok: false,
      error: 'Autenticacao necessaria.'
    });
  }

  try {
    const rows = await gatewayRest(
      'siscom_worker_status?select=status,last_seen,started_at&id=eq.siscom-global-worker&limit=1'
    );

    const registro = rows?.[0] || null;
    const ultimaData = registro?.last_seen
      ? Date.parse(registro.last_seen)
      : NaN;

    const idade = Number.isFinite(ultimaData)
      ? Math.max(0, Math.floor((Date.now() - ultimaData) / 1000))
      : null;

    const conectado =
      registro?.status === 'online' &&
      idade !== null &&
      idade <= (process.env.CGM_QUEUE_BACKEND === 'local' ? 150 : 45);

    return res.json({
      ok: true,
      worker: {
        connected: conectado,
        state: conectado ? 'connected' : 'disconnected',
        last_seen: registro?.last_seen || null,
        age_seconds: idade,
        started_at: registro?.started_at || null
      },
      siscom: {
        state: 'not_verified',
        message: 'Disponibilidade da API SISCOM ainda nao verificada.'
      },
      checked_at: new Date().toISOString()
    });

  } catch (erro) {
    console.error(
      '[SISCOM STATUS] Falha na consulta do Worker:',
      erro.message
    );

    return res.status(503).json({
      ok: false,
      worker: {
        connected: false,
        state: 'unknown'
      },
      siscom: {
        state: 'not_verified'
      },
      error: 'Nao foi possivel verificar a conexao do Worker.'
    });
  }
});
// FIM_SISCOM_WORKER_STATUS_API_V1
app.post('/api/siscom-gateway/healthcheck', async (req,res) => {
 if (!gatewayAuthorized(req)) return res.status(401).json({error:'NÃ£o autorizado'});
 try {
  const jobs = await gatewayRest('siscom_gateway_jobs', {
   method:'POST', headers:{Prefer:'return=representation'},
   body:JSON.stringify({operation:'healthcheck',payload:individualJobPayload(req,'healthcheck',{})})
  });
  res.status(202).json({id:jobs[0].id,status:jobs[0].status});
 } catch (e) { console.error('Gateway:',e.message);res.status(502).json({error:'Falha ao criar tarefa'}); }
});
// Consulta SS: API restrita ao token do gateway, sem senha de usuÃ¡rio na fila.
app.post('/api/siscom-gateway/consultar-ss', async (req,res) => {
 if (!gatewayAuthorized(req)) return res.status(401).json({error:'NÃ£o autorizado'});
 const numero = String(req.body?.numero_ss || '').trim();
 if (!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(numero)) return res.status(400).json({error:'Formato invÃ¡lido de SS'});
 try {
  const jobs = await gatewayRest('siscom_gateway_jobs', {
   method:'POST',headers:{Prefer:'return=representation'},
   body:JSON.stringify({operation:'consultar_ss',payload:individualJobPayload(req,'consultar_ss',{numero_ss:numero})})
  });
  res.status(202).json({id:jobs[0].id,status:jobs[0].status});
 } catch(e) { console.error('Gateway consulta:',e.message);res.status(502).json({error:'Falha ao criar consulta'}); }
});
// Consulta somente leitura do histÃ³rico de eventos oficiais da SS.
app.post('/api/siscom-gateway/consultar-ss-baixa', async(req,res)=>{
 if(!gatewayAuthorized(req))return res.status(401).json({error:'NÃ£o autorizado'});
 const numero=String(req.body?.numero_ss||'').trim();
 if(!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(numero))return res.status(400).json({error:'SS invÃ¡lida'});
 try {const jobs=await gatewayRest('siscom_gateway_jobs',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({operation:'consultar_ss_baixa',payload:individualJobPayload(req,'consultar_ss_baixa',{numero_ss:numero})})});res.status(202).json({id:jobs[0].id,status:jobs[0].status});}
 catch(e){console.error('Gateway SS baixa:',e.message);res.status(502).json({error:'Falha ao iniciar consulta oficial da SS'});}
});
// DiagnÃ³stico somente leitura da tentativa existente: jamais cria outro POST.
app.get('/api/siscom-gateway/tentativa-baixa/:numero',async(req,res)=>{
 if(!gatewayAuthorized(req))return res.status(401).json({error:'NÃ£o autorizado'});
 const numero=String(req.params.numero||'').trim();
 if(!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(numero))return res.status(400).json({error:'SS invÃ¡lida'});
 try{
  const qs=new URLSearchParams({select:'id,status,result,error_message,created_at,finished_at',operation:'eq.baixar_ss_real','payload->>numero_ss':'eq.'+numero,order:'created_at.desc',limit:'1'});
  const jobs=await gatewayRest('siscom_gateway_jobs?'+qs.toString());
  if(!jobs.length)return res.status(404).json({error:'Nenhuma tentativa de baixa registrada para esta SS'});
  const j=jobs[0],r=j.result||{};
  res.set('Cache-Control','no-store').json({id:j.id,status:j.status,created_at:j.created_at,finished_at:j.finished_at,http_status:r.http_status??null,status_baixa:r.status_baixa??null,diagnostico_validacao:r.diagnostico_validacao??null,mensagem:r.mensagem??null,error_message:j.error_message??null});
 }catch(e){console.error('Consulta de tentativa:',e.message);res.status(502).json({error:'Falha ao consultar tentativa anterior'});}
});
// Encerramento controlado: somente com confirmaÃ§Ã£o explÃ­cita e chave Ãºnica por SS.
app.post('/api/siscom-gateway/baixar-ss',async(req,res)=>{
 if(!gatewayCanWrite(req))return res.status(401).json({error:'NÃ£o autorizado'});
 const p=req.body||{},numero=String(p.numero_ss||'').trim();
 if(!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(numero))return res.status(400).json({error:'SS invÃ¡lida'});
 if(p.confirmacao!==`BAIXAR ${numero}`)return res.status(400).json({error:'ConfirmaÃ§Ã£o obrigatÃ³ria'});
 const inteiro=v=>Number.isSafeInteger(Number(v))&&Number(v)>0;
 if(![p.executor,p.equipe,p.macro,p.micro].every(inteiro))return res.status(400).json({error:'CÃ³digos invÃ¡lidos'});
 if(!['S','N'].includes(p.ultima_ss)||!String(p.descricao||'').trim()||String(p.descricao).length>1000)return res.status(400).json({error:'Dados de execuÃ§Ã£o incompletos'});
 if(!/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/.test(p.inicio)||!/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/.test(p.fim))return res.status(400).json({error:'Datas invÃ¡lidas'});
 const payload={numero_ss:numero,executor:Number(p.executor),equipe:Number(p.equipe),macro:Number(p.macro),micro:Number(p.micro),ultima_ss:p.ultima_ss,inicio:p.inicio,fim:p.fim,descricao:p.descricao.trim(),causa:p.causa?Number(p.causa):null};
 try{
  const jobs=await gatewayRest('siscom_gateway_jobs',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({operation:'baixar_ss_real',status:'pendente',payload:individualJobPayload(req,'baixar_ss_real',payload)})});
  return res.status(202).json({id:jobs[0].id,status:jobs[0].status});
 }catch(e){console.error('GravaÃ§Ã£o SISCOM:',e.message);return res.status(409).json({error:'Envio nÃ£o iniciado ou jÃ¡ registrado. Consulte a tentativa existente; nenhuma nova baixa foi enviada.',consulta_tentativa:'/api/siscom-gateway/tentativa-baixa/'+encodeURIComponent(numero)});}
});
app.post('/api/siscom-gateway/consultar-eventos-ss', async (req,res) => {
 if (!gatewayAuthorized(req)) return res.status(401).json({error:'NÃ£o autorizado'});
 const numero = String(req.body?.numero_ss || '').trim();
 if (!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(numero)) return res.status(400).json({error:'Formato invÃ¡lido de SS'});
 try {
  const jobs = await gatewayRest('siscom_gateway_jobs', {
   method:'POST',headers:{Prefer:'return=representation'},
   body:JSON.stringify({operation:'consultar_eventos_ss',payload:individualJobPayload(req,'consultar_eventos_ss',{numero_ss:numero})})
  });
  res.status(202).json({id:jobs[0].id,status:jobs[0].status});
 } catch(e) { console.error('Gateway eventos:',e.message);res.status(502).json({error:'Falha ao criar consulta de eventos'}); }
});
// Consultas oficiais somente leitura para o formulÃ¡rio de baixa.
// A execuÃ§Ã£o depende de suporte correspondente no worker VPN.
for (const [route, operation, field] of [
 ['equipes','listar_equipes','cd_executor'],
 ['micros','listar_micros','cd_macro'],
 ['causas','listar_causas','cd_micro']
]) {
 app.post('/api/siscom-gateway/'+route, async (req,res) => {
  if (!gatewayAuthorized(req)) return res.status(401).json({error:'NÃ£o autorizado'});
  const code=String(req.body?.[field]??'').trim();
  if (!/^\d{1,8}$/.test(code)) return res.status(400).json({error:'CÃ³digo invÃ¡lido'});
  try {
   const jobs=await gatewayRest('siscom_gateway_jobs',{
    method:'POST',headers:{Prefer:'return=representation'},
    body:JSON.stringify({operation,payload:individualJobPayload(req,operation,{[field]:Number(code)})})
   });
   res.status(202).json({id:jobs[0].id,status:jobs[0].status});
  } catch(e) {console.error('Gateway catÃ¡logo:',e.message);res.status(502).json({error:'Falha ao iniciar consulta'});}
 });
}
// Consultas e criaÃ§Ã£o de complementar. NÃ£o usa token no navegador nem no payload.
for(const [route,operation] of [['complementar-areas','listar_areas_complementar'],['complementar-servicos','listar_servicos_complementar'],['complementar-consultar','consultar_complementares_ss'],['complementar-criar','criar_ss_complementar']]){
 app.post('/api/siscom-gateway/'+route,async(req,res)=>{
  const escrita=operation==='criar_ss_complementar';
  if(!(escrita?gatewayCanWrite(req):gatewayAuthorized(req)))return res.status(401).json({error:'NÃ£o autorizado'});
  const p=req.body||{},numero=String(p.numero_ss||'').trim();
  if(!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(numero))return res.status(400).json({error:'SS invÃ¡lida'});
  const payload={numero_ss:numero};
  if(operation==='listar_servicos_complementar'||escrita){
   if(!Number.isSafeInteger(Number(p.area))||Number(p.area)<1)return res.status(400).json({error:'Ãrea invÃ¡lida'});
   payload.area=Number(p.area);
  }
  if(escrita){
   if(!Number.isSafeInteger(Number(p.macro))||Number(p.macro)<1||!String(p.descricao||'').trim()||String(p.descricao).length>1000||p.confirmacao!=='COMPLEMENTAR '+numero)return res.status(400).json({error:'Dados ou confirmaÃ§Ã£o invÃ¡lidos'});
   payload.macro=Number(p.macro);payload.descricao=String(p.descricao).trim();
  }
  try{
   const jobs=await gatewayRest('siscom_gateway_jobs',{method:'POST',headers:{Prefer:'return=representation'},body:JSON.stringify({operation,status:'pendente',payload:individualJobPayload(req,operation,payload)})});
   res.status(202).json({id:jobs[0].id,status:jobs[0].status});
  }catch(e){console.error('Gateway complementar:',e.message);res.status(escrita?409:502).json({error:escrita?'CriaÃ§Ã£o nÃ£o iniciada ou jÃ¡ registrada. Consulte o SISCOM e o histÃ³rico de jobs antes de reenviar.':'Falha ao consultar SISCOM'});}
 });
}
// ANEXOS SS: transporte privado do PDF via Storage; a fila guarda apenas o caminho.
const ANEXO_BUCKET='siscom-anexos-pendentes';
const ANEXO_SS_RE=/^(\d{2}\/\d{2})-(\d{6})-(\d{2})$/;
const ANEXO_MAX_BYTES=8*1024*1024;

// CGM_ANEXOS_LINUX_V7
async function anexoStorageUpload(nome,bytes){
 const url=String(process.env.CGM_GATEWAY_URL||'').replace(/\/$/,'');
 const secret=String(process.env.CGM_GATEWAY_SECRET||'');

 const permitido=
  url==='http://127.0.0.1:8787' ||
  /^https:\/\/[a-z0-9-]+\.ngrok-free\.dev$/i.test(url) ||
  url==='https://cgm.tail03048b.ts.net:10000';

 if(!permitido || !/^[a-f0-9]{64}$/.test(secret))
  throw Error('Gateway de anexos nao configurado');

 if(process.env.CGM_QUEUE_BACKEND!=='local')
  throw Error('Fila local obrigatoria para anexos');

 const sha=crypto.createHash('sha256')
  .update(bytes).digest('hex');

 const r=await fetch(
  url+'/v1/anexos-local/'+encodeURIComponent(nome),
  {
   method:'PUT',
   headers:{
    Authorization:'Bearer '+secret,
    'Content-Type':'application/pdf',
    'Content-Length':String(bytes.length),
    'x-cgm-sha256':sha,
    'ngrok-skip-browser-warning':'true'
   },
   body:bytes,
   redirect:'error',
   signal:AbortSignal.timeout(30000)
  }
 );

 if(!r.ok)
  throw Error('Armazenamento Linux HTTP '+r.status);

 const j=await r.json();

 if(j.ok!==true ||
    j.arquivo!==nome ||
    j.sha256!==sha ||
    j.bytes!==bytes.length)
  throw Error('Armazenamento Linux nao confirmado');
}

// Preservar o PDF caso a criacao da fila tenha
// resultado incerto. Limpeza pelo worker.
async function anexoStorageRemove(nome){
 return;
}

app.get('/api/siscom-gateway/anexo-permissao',(req,res)=>{
 const user=siscomIndividual(req);
 res.set('Cache-Control','no-store').json({authenticated:!!user,writeAllowed:!!(user&&individualWriteAllowed(user)),configured:process.env.SISCOM_ANEXO_WRITE_ENABLED==='true',enabled:!!(user&&individualWriteAllowed(user)&&process.env.SISCOM_ANEXO_WRITE_ENABLED==='true')});
});
app.post('/api/siscom-gateway/anexar-relatorio',async(req,res)=>{
 res.set('Cache-Control','no-store');
 const user=siscomIndividual(req);
 if(!user)return res.status(401).json({error:'FaÃ§a login individual no SISCOM.'});
 if(!siscomSameOrigin(req))return res.status(403).json({error:'Origem nÃ£o autorizada'});
 if(!individualWriteAllowed(user)||process.env.SISCOM_ANEXO_WRITE_ENABLED!=='true')return res.status(403).json({error:'Envio de anexos desabilitado. Habilite SISCOM_ANEXO_WRITE_ENABLED apÃ³s validar o fluxo.'});
 const ss=String(req.body?.numero_ss||'').trim(),tarefa=Number(req.body?.tarefa),confirmacao=String(req.body?.confirmacao||''),descricao=String(req.body?.descricao||'').trim();
 if(!ANEXO_SS_RE.test(ss)||!Number.isSafeInteger(tarefa)||tarefa<1||confirmacao!=='ANEXAR '+ss||!descricao||descricao.length>250)return res.status(400).json({error:'SS, tarefa, descriÃ§Ã£o ou confirmaÃ§Ã£o invÃ¡lida'});
 let objeto='';
 try{
  // Nunca confiar no link do cliente: verificar tarefa e SS diretamente no banco uMov.
  const q=await pool.query({text:`SELECT d.tss_id,d.tsk_accesstoken,l.loc_integrationid AS numero_ss FROM u45468.dbout_task d JOIN u45468.task t ON t.tsk_id=d.tsk_id JOIN u45468.local l ON l.loc_id=t.loc_id WHERE d.tsk_id=$1 LIMIT 1`,values:[tarefa],query_timeout:8000});
  const x=q.rows[0];
  if(!x||String(x.numero_ss||'').trim()!==ss||Number(x.tss_id)!==50||!x.tsk_accesstoken||!/^[a-zA-Z0-9._~-]+$/.test(String(x.tsk_accesstoken)))return res.status(404).json({error:'NÃ£o foi possÃ­vel comprovar o vÃ­nculo da tarefa uMov com a SS.'});
  const host=hostRelatorioUmov();if(!host)throw Error('Host do relatÃ³rio uMov nÃ£o configurado');
  const link='https://'+host+'/CenterWeb/report/schedule/'+tarefa+'/'+x.tsk_accesstoken;
  const pdf=await gerarPdfOriginalUmov(link);
  if(pdf.length<100||pdf.length>ANEXO_MAX_BYTES||pdf.subarray(0,5).toString()!=='%PDF-')return res.status(413).json({error:'PDF invÃ¡lido ou maior que 8 MB; envio nÃ£o iniciado.'});
  objeto=crypto.randomUUID()+'.pdf';
  await anexoStorageUpload(objeto,pdf);
  const operacao='anexar_relatorio_ss';
  const payload=signedTask(operacao,{numero_ss:ss,tarefa,arquivo:objeto,armazenamento:'linux-v1',sha256:crypto.createHash('sha256').update(pdf).digest('hex'),bytes:pdf.length,descricao,nomeArquivo:'Relatorio_Original_SS_'+ss.replace(/[^a-zA-Z0-9_-]/g,'_')+'.pdf'},user.sid);
  const job=await siscomCreateJob(operacao,payload);
  return res.status(202).json(job);
 }catch(e){if(objeto)await anexoStorageRemove(objeto);console.error('Anexo SISCOM:',e.message);return res.status(502).json({error:String(e.message||'Falha ao preparar PDF').slice(0,200)})}
});

// === REJEIÃ‡ÃƒO OFICIAL SISCOM (somente sessÃ£o individual, nunca senha administrativa) ===
const SS_REJEICAO_FORMATO=/^\d{2}\/\d{2}-\d{6}-\d{2}$/;
const REJEICAO_OPS=['validar_ss_rejeicao','listar_motivos_nao_execucao','rejeitar_ss_real'];
function rejectionEnabled(req){
 const user=siscomIndividual(req);
 return !!(user&&process.env.SISCOM_REJEICAO_WRITE_ENABLED==='true');
}
app.get('/api/siscom-gateway/motivos-nao-execucao',async(req,res)=>{
 const user=siscomIndividual(req);
 res.set('Cache-Control','no-store');
 if(!user)return res.status(401).json({error:'Login individual SISCOM obrigatorio'});
 try{
  const job=await siscomCreateJob(
   'listar_motivos_nao_execucao',
   signedTask('listar_motivos_nao_execucao',{},user.sid)
  );
  return res.status(202).json(job);
 }catch(e){
  console.error('Consulta motivos SISCOM:',e.message);
  const codigo=/23514|check constraint/i.test(String(e.message))?
   'OPERACAO_NAO_PERMITIDA_NA_FILA':
   /duplicate key|23505/i.test(String(e.message))?
   'TAREFA_DUPLICADA':
   'FALHA_AO_CRIAR_TAREFA';
  return res.status(502).json({error:'Consulta oficial indisponivel',codigo});
 }
});
app.post('/api/siscom-gateway/rejeicao-validar',async(req,res)=>{
 const user=siscomIndividual(req);
 if(!user)return res.status(401).json({error:'Entre com seu usuÃ¡rio SISCOM para validar a rejeiÃ§Ã£o'});
 const numero=String(req.body?.numero_ss||'').trim();
 if(!SS_REJEICAO_FORMATO.test(numero))return res.status(400).json({error:'NÃºmero da SS invÃ¡lido'});
 try{res.status(202).json(await siscomCreateJob('validar_ss_rejeicao',signedTask('validar_ss_rejeicao',{
      numero_ss:numero,
      ...(req.body?.ss_anterior ? {
        ss_anterior:String(req.body.ss_anterior).trim()
      } : {})
    },user.sid)));}
 catch(e){console.error('ValidaÃ§Ã£o rejeiÃ§Ã£o:',e.message);res.status(502).json({error:'NÃ£o foi possÃ­vel iniciar a validaÃ§Ã£o no SISCOM'});}
});

// CGM_REJEICAO_COLETIVA_V1
app.post('/api/siscom-gateway/rejeicao-coletiva',async(req,res)=>{
 const user=siscomIndividual(req);

 if(!user)
  return res.status(401).json({error:'Login individual obrigatorio'});

 if(!siscomSameOrigin(req)||!rejectionEnabled(req))
  return res.status(403).json({error:'Operacao nao autorizada'});

 if(process.env.SISCOM_REJEICAO_COLETIVA_ENABLED!=='true')
  return res.status(403).json({error:'Rejeicao coletiva ainda desabilitada'});

 const p=req.body||{};
 const numeros=p.numeros_ss;

 if(!Array.isArray(numeros)||numeros.length<1||numeros.length>25||
    new Set(numeros).size!==numeros.length||
    numeros.some(n=>typeof n!=='string'||!SS_REJEICAO_FORMATO.test(n))||
    p.numero_ss!==numeros[0])
  return res.status(400).json({error:'Lista de SS invalida'});

 if(p.confirmacao!=='REJEITAR '+numeros.join(','))
  return res.status(400).json({error:'Confirmacao invalida'});

 const motivoId=Number(p.motivo_nao_execucao_id);
 const equipe=p.equipe==null?null:Number(p.equipe);
 const inicio=p.inicio??null;
 const fim=p.fim??null;
 const observacao=String(p.observacao||'').trim();

 const dataValida=v=>typeof v==='string'&&
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&
  Number.isFinite(Date.parse(v));

 if(!Number.isSafeInteger(motivoId)||motivoId<1||
    !observacao||observacao.length>1000)
  return res.status(400).json({error:'Motivo ou justificativa invalida'});

 if(equipe!==null&&
    (!Number.isSafeInteger(equipe)||equipe<1||equipe>99999999))
  return res.status(400).json({error:'Equipe invalida'});

 if((inicio!==null&&!dataValida(inicio))||
    (fim!==null&&!dataValida(fim))||
    (inicio&&fim&&Date.parse(fim)<Date.parse(inicio)))
  return res.status(400).json({error:'Datas invalidas'});

 const payload={
  numeros_ss:numeros,
  motivo:'NAO_EXECUCAO',
  modalidade:'LOTE_NAO_EXECUCAO',
  motivo_nao_execucao_id:motivoId,
  equipe,inicio,fim,observacao
 };

 try{
  const job=await siscomCreateJob(
   'rejeitar_ss_lote',
   signedTask('rejeitar_ss_lote',payload,user.sid)
  );
  return res.status(202).json(job);
 }catch(e){
  console.error('Rejeicao coletiva:',e.message);
  return res.status(409).json({
   error:'Lote nao criado. Confira reservas e tentativas anteriores.'
  });
 }
});

app.post('/api/siscom-gateway/rejeicao-confirmar',async(req,res)=>{
 const user=siscomIndividual(req);
 if(!user)return res.status(401).json({error:'Login SISCOM individual obrigatÃ³rio'});
 if(!siscomSameOrigin(req))return res.status(403).json({error:'Origem nÃ£o autorizada'});
 if(!rejectionEnabled(req))return res.status(403).json({error:'RejeiÃ§Ã£o oficial ainda nÃ£o habilitada para este usuÃ¡rio. Configure permissÃµes de escrita e SISCOM_REJEICAO_WRITE_ENABLED.'});
 const p=req.body||{},numero=String(p.numero_ss||'').trim();
 if(!SS_REJEICAO_FORMATO.test(numero))return res.status(400).json({error:'SS invÃ¡lida'});
 if(p.confirmacao!=='REJEITAR '+numero)return res.status(400).json({error:'ConfirmaÃ§Ã£o explÃ­cita obrigatÃ³ria'});

 // CGM_DUPLICIDADE_OFICIAL_V2
 if(p.motivo==='DUPLICIDADE'){
  // CGM_DUPLICIDADE_HOMOLOGACAO_V3
  if(false)
   return res.status(409).json({
    error:'Envio de duplicidade ainda nao habilitado.'
   });

  const anterior=String(p.ss_anterior||'').trim();
  const observacao=String(p.observacao||'').trim();

  if(!SS_REJEICAO_FORMATO.test(anterior)||anterior===numero)
   return res.status(400).json({
    error:'SS anterior invalida ou igual a SS rejeitada'
   });

  if(!observacao||observacao.length>1000)
   return res.status(400).json({
    error:'Observacao obrigatoria'
   });

  const payload={
   numero_ss:numero,
   motivo:'DUPLICIDADE',
   ss_anterior:anterior,
   observacao
  };

  try{
   return res.status(202).json(
    await siscomCreateJob(
     'rejeitar_ss_real',
     signedTask('rejeitar_ss_real',payload,user.sid)
    )
   );
  }catch(e){
   return res.status(409).json({
    error:'Rejeicao nao iniciada ou ja registrada. Confira antes de reenviar.'
   });
  }
 }
 if(p.motivo!=='NAO_EXECUCAO')return res.status(400).json({error:'Somente NÃ£o ExecuÃ§Ã£o estÃ¡ validado para envio. Duplicidade ainda nÃ£o habilitada.'});
 const loteSemAnexo=p.modalidade==='LOTE_NAO_EXECUCAO';

 const equipe=loteSemAnexo&&
  (p.equipe==null||p.equipe==='')?null:Number(p.equipe);

 const inicio=loteSemAnexo&&!p.inicio?null:String(p.inicio||'');
 const fim=loteSemAnexo&&!p.fim?null:String(p.fim||'');
 const observacao=String(p.observacao||'').trim();

 const dataValida=v=>
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(v)&&
  Number.isFinite(Date.parse(v));

 if((!loteSemAnexo||equipe!==null)&&
    (!Number.isSafeInteger(equipe)||equipe<1||equipe>99999999))
  return res.status(400).json({error:'Equipe invalida'});

 if(((!loteSemAnexo||inicio!==null)&&!dataValida(inicio))||
    ((!loteSemAnexo||fim!==null)&&!dataValida(fim))||
    (inicio&&fim&&Date.parse(fim)<Date.parse(inicio)))
  return res.status(400).json({error:'Datas invalidas'});

 if(!observacao||observacao.length>1000)return res.status(400).json({error:'ObservaÃ§Ã£o obrigatÃ³ria (atÃ© 1000 caracteres)'});
 const motivoId=Number(p.motivo_nao_execucao_id);
 if(!Number.isSafeInteger(motivoId)||motivoId<1)
  return res.status(400).json({error:'Motivo oficial obrigatorio'});

 // CGM_NAO_EXECUCAO_LOTE_V1

 if(loteSemAnexo &&
    process.env.SISCOM_REJEICAO_LOTE_SEM_ANEXO_ENABLED!=='true')
  return res.status(403).json({
   error:'Rejeicao em lote sem anexo ainda nao habilitada.'
  });

 if(loteSemAnexo){
  const lote=p.validacoes_lote;

  if(!Array.isArray(lote)||lote.length<2)
   return res.status(400).json({
    error:'Selecione pelo menos duas SS para rejeicao em lote.'
   });

  const ids=lote.map(x=>String(x?.id||''));
  const numeros=lote.map(x=>String(x?.ss||''));

  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if(ids.some(x=>!uuid.test(x))||
     numeros.some(x=>!SS_REJEICAO_FORMATO.test(x))||
     new Set(ids).size!==ids.length||
     new Set(numeros).size!==numeros.length||
     !numeros.includes(numero))
   return res.status(400).json({
    error:'Validacoes do lote invalidas.'
   });

  try{
   const registros=new Map();

   for(let i=0;i<ids.length;i+=100){
    const grupo=ids.slice(i,i+100);

    const qs=new URLSearchParams({
     select:'id,operation,status,payload,result,finished_at',
     id:'in.('+grupo.join(',')+')',
     limit:String(grupo.length)
    });

    const jobs=await gatewayRest('siscom_gateway_jobs?'+qs);

    if(!Array.isArray(jobs))
     throw Error('Resposta invalida da fila');

    for(const j of jobs)
     registros.set(String(j.id),j);
   }

   for(const item of lote){
    const j=registros.get(String(item.id));
    const idade=Date.now()-Date.parse(j?.finished_at);

    if(!j||
       j.operation!=='validar_ss_rejeicao'||
       j.status!=='concluido'||
       j.payload?.__siscom_identity?.sid!==user.sid||
       j.payload?.numero_ss!==item.ss||
       j.result?.numero_ss!==item.ss||
       j.result?.validada!==true||
       !Number.isFinite(idade)||
       idade<0||idade>7200000)
     return res.status(409).json({
      error:'Validacao ausente ou expirada: '+item.ss
     });
   }
  }catch(e){
   return res.status(502).json({
    error:'Nao foi possivel conferir as validacoes do lote.'
   });
  }
 }

 if(!loteSemAnexo && p.anexo_job_id!=null && p.anexo_job_id!==''){
 // CGM_REJEICAO_ANEXOS_V3
 // CGM_REJEICAO_ANEXO_OPCIONAL_V1
 const anexoId=String(p.anexo_job_id||'').trim();

 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(anexoId))
  return res.status(409).json({
   error:'Identificador do relatório informado é inválido.'
  });

 try{
  const qs=new URLSearchParams({
   select:'id,operation,status,result,payload,finished_at',
   id:'eq.'+anexoId,
   limit:'1'
  });

  const jobs=await gatewayRest('siscom_gateway_jobs?'+qs);
  const a=jobs[0];

  if(!a ||
     a.operation!=='anexar_relatorio_ss' ||
     a.payload?.tipo_relatorio==='GLOBAL' ||
     a.status!=='concluido' ||
     a.payload?.numero_ss!==numero ||
     a.payload?.__siscom_identity?.sid!==user.sid ||
     a.result?.numero_ss!==numero ||
     !['CONFIRMADO','JA_EXISTE'].includes(a.result?.status_anexo)){
   return res.status(409).json({
    error:'Relatório não confirmado para esta SS e sessão.'
   });
  }

  const idade=Date.now()-Date.parse(a.finished_at);

  if(!Number.isFinite(idade)||idade<0||idade>1800000)
   return res.status(409).json({
    error:'Confirmação do anexo expirada. Verifique novamente.'
   });

 }catch(e){
  return res.status(502).json({
   error:'Não foi possível validar o anexo. Rejeição bloqueada.'
  });
 }
 }
 const payload={numero_ss:numero,motivo:'NAO_EXECUCAO',motivo_nao_execucao_id:motivoId,equipe,inicio,fim,observacao,
 ...(loteSemAnexo?{modalidade:'LOTE_NAO_EXECUCAO'}:{})};
 try{res.status(202).json(await siscomCreateJob('rejeitar_ss_real',signedTask('rejeitar_ss_real',payload,user.sid)));}
 catch(e){console.error('Fila de rejeiÃ§Ã£o:',e.message);res.status(409).json({error:'RejeiÃ§Ã£o nÃ£o iniciada ou jÃ¡ registrada para esta SS. Verifique o histÃ³rico; nÃ£o reenvie sem conferir.'});}
});
app.get('/api/siscom-gateway/rejeicao-tentativa/:numero',async(req,res)=>{
 const user=siscomIndividual(req);
 if(!user)return res.status(401).json({error:'Login individual obrigatÃ³rio'});
 const numero=String(req.params.numero||'').trim();
 if(!SS_REJEICAO_FORMATO.test(numero))return res.status(400).json({error:'SS invÃ¡lida'});
 try{
  const qs=new URLSearchParams({select:'id,operation,status,result,error_message,created_at,finished_at,payload',operation:'eq.rejeitar_ss_real','payload->>numero_ss':'eq.'+numero,order:'created_at.desc',limit:'1'});
  const jobs=await gatewayRest('siscom_gateway_jobs?'+qs);
  if(!jobs.length||jobs[0].payload?.__siscom_identity?.sid!==user.sid)return res.status(404).json({error:'Nenhuma tentativa disponÃ­vel nesta sessÃ£o'});
  const {payload,...data}=jobs[0];res.set('Cache-Control','no-store').json(data);
 }catch(e){console.error('Tentativa de rejeiÃ§Ã£o:',e.message);res.status(502).json({error:'Falha ao consultar tentativa'});}
});
// Sincroniza uMov apenas quando o worker comprovou evento oficial novo (cÃ³digo 4).
app.post('/api/siscom-gateway/sincronizar-rejeicao',async(req,res)=>{
 const user=siscomIndividual(req);
 if(!user)return res.status(401).json({ok:false,error:'Login individual obrigatÃ³rio'});
 if(!siscomSameOrigin(req))return res.status(403).json({ok:false,error:'Origem nÃ£o autorizada'});
 if(!rejectionEnabled(req))return res.status(403).json({ok:false,error:'SincronizaÃ§Ã£o de rejeiÃ§Ã£o nÃ£o autorizada'});
 const numero=String(req.body?.numero_ss||'').trim(),jobId=String(req.body?.job_id||'').trim();
 if(!SS_REJEICAO_FORMATO.test(numero)||!/^[0-9a-f]{8}-[0-9a-f-]{27,36}$/i.test(jobId))return res.status(400).json({ok:false,error:'SS ou tarefa invÃ¡lida'});
 try{
  const jobs=await gatewayRest('siscom_gateway_jobs?select=id,operation,status,result,payload&id=eq.'+encodeURIComponent(jobId)+'&limit=1');
  const j=jobs[0];
  const individualConfirmada=
   j?.operation==='rejeitar_ss_real'&&
   j.payload?.numero_ss===numero&&
   j.result?.status_rejeicao==='CONFIRMADA';

  const coletivaConfirmada=
   j?.operation==='rejeitar_ss_lote'&&
   Array.isArray(j.payload?.numeros_ss)&&
   j.payload.numeros_ss.includes(numero)&&
   Array.isArray(j.result?.resultados)&&
   j.result.resultados.some(x=>
    x.numero_ss===numero&&x.status_rejeicao==='CONFIRMADA');

  if(!j||j.status!=='concluido'||
     j.payload?.__siscom_identity?.sid!==user.sid||
     (!individualConfirmada&&!coletivaConfirmada))
   return res.status(409).json({
    ok:false,error:'Rejeicao ainda nao confirmada oficialmente'
   });
  const q=await pool.query({text:`SELECT t.tsk_id FROM u45468.task t JOIN u45468.local l ON l.loc_id=t.loc_id WHERE l.loc_integrationid=$1 ORDER BY t.tsk_id DESC LIMIT 25`,values:[numero],query_timeout:7000});
  if(!q.rows.length)return res.status(404).json({ok:false,error:'RejeiÃ§Ã£o SISCOM confirmada, mas SS nÃ£o encontrada no uMov'});
  const valor=xmlEscape(identificadorSituacao('Rejeitada')),resultados=[];
  for(const row of q.rows){try{await postUmovXml('schedule',row.tsk_id,`<schedule><customFields><situacao><alternativeIdentifier>${valor}</alternativeIdentifier></situacao></customFields></schedule>`);resultados.push({
 tarefa:row.tsk_id,
 ok:true,
 ...await cgmSolicitarCancelamentoV4(
  req,{tarefa:row.tsk_id,ss:numero},
  'REJEICAO_SISCOM'
 )
})}catch(e){resultados.push({tarefa:row.tsk_id,ok:false,error:String(e.message).slice(0,180)})}}
  if(resultados.some(x=>x.ok))for(const k of [...cache.keys()])if(k.startsWith('ss:'))cache.delete(k);
  const falhas=resultados.filter(x=>!x.ok);
  res.status(falhas.length?502:200).json({ok:!falhas.length,numero_ss:numero,resultados,error:falhas.length?'SISCOM confirmou; sincronizaÃ§Ã£o uMov incompleta':null});
 }catch(e){console.error('SincronizaÃ§Ã£o rejeiÃ§Ã£o:',e.message);res.status(502).json({ok:false,error:'RejeiÃ§Ã£o SISCOM confirmada; falha ao sincronizar o uMov'});}
});
// === FIM REJEIÃ‡ÃƒO OFICIAL ===

// TramitaÃ§Ã£o SISCOM: apenas leitura, sempre com sessÃ£o individual assinada.
// CGM_TRAM_V2_DIVISION_GUARD

const CGM_TRAM_DIVISOES=Object.freeze({
 ODVV:270,
 ODCV:271,
 ODLS:272,
 ODVT:355,
 ODLN:356
});

function cgmTramContratoDivisao(req){
 const divisao=String(
   req.divisaoSS?.codigo||
   loteContext.getStore()?.divisao||
   ''
 ).toUpperCase();

 if(cgmLote3.divisao(divisao)){
   throw Error('LOTE3 exige validacao individual do contrato e localidade da SS');
 }
 return CGM_TRAM_DIVISOES[divisao]||null;
}

app.use('/api/siscom-gateway/tramitacao',(req,res,next)=>{
 if(req.method!=='POST')return next();

 const user=siscomIndividual(req);

 if(!user){
   return res.status(401).json({
     error:'Login individual SISCOM obrigatorio.'
   });
 }

 const operation=String(req.body?.operation||'');
 const params=req.body?.params||{};
 const permitido=cgmTramContratoDivisao(req);

 if(['tram_pesquisar','tram_macros','tram_ni','tram_consultar_medicao_lote'].includes(operation)){
   const contrato=Number(params.contrato);

   if(!Number.isSafeInteger(contrato)||contrato<=0){
     return res.status(400).json({
       error:'Contrato invalido.'
     });
   }

   if(permitido!==null&&contrato!==permitido){
     return res.status(403).json({
       error:'Contrato nao pertence a esta divisao.'
     });
   }
 }

 return next();
});

// CGM_TRAM_V2_SCOPE_GUARD

function cgmTramScope(req){
 return String(
   req.divisaoSS?.codigo||
   loteContext.getStore()?.divisao||
   (emLote1()?'LOTE1':'GERAL')
 ).toUpperCase();
}

// CGM_TRAM_V2_DETAIL_GUARD

function cgmTramRows(d){
  for(let i=0;i<5;i++){
    if(Array.isArray(d))return d;
    if(!d||typeof d!=='object')break;

    const rows=d.dados??d.content??d.items??
      d.rows??d.registros??d.lista;

    if(Array.isArray(rows))return rows;

    d=d.data??d.result??d.response;
  }

  return null;
}

function cgmTramNumero(x){
  const n=String(x.ssFormatada||x.numeroSS||x.ss||'');

  if(/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(n))return n;

  const ref=String(x.refAtendimento??'');
  const cod=x.cdAtendimento??x.codAtendimento;
  const seq=x.seqSS??x.ssSequencial;

  if(!/^\d{6}$/.test(ref)||cod==null||seq==null)return '';

  const numero=ref.slice(4,6)+'/'+ref.slice(2,4)+'-'+
    String(cod).padStart(6,'0')+'-'+
    String(seq).padStart(2,'0');

  return /^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(numero)?numero:'';
}

app.use('/api/siscom-gateway/tramitacao',async(req,res,next)=>{

  if(req.method!=='POST')return next();

  const operation=String(req.body?.operation||'');

  const individuais=[
    'tram_detalhes',
    'tram_anexos',
    'tram_itens',
    'tram_historico',
    'tram_ultima_acao'
  ];

  if(!individuais.includes(operation))return next();

  const user=siscomIndividual(req);

  if(!user)return res.status(401).json({
    error:'Login individual SISCOM obrigatorio.'
  });

  const p=req.body?.params||{};

  // CGM_ANEXOS_DADOS_V14
  // Anexos da SS independentes da pesquisa de medicao.
  if(operation==='tram_anexos'&&p.origem==='dados'){

    res.set('Cache-Control','no-store');

    const numero=String(p.ss||'').trim();
    const config=req.divisaoSS;
    const pagina=Number(p.page??0);

    if(!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(numero)||
       !Number.isSafeInteger(pagina)||
       pagina<0||pagina>1000){

      return res.status(400).json({
        error:'SS ou pagina invalida.'
      });
    }

    if(!config||!Array.isArray(config.cidades)||
       !config.cidades.length){

      return res.status(403).json({
        error:'Acesse os anexos pela pagina da divisao.'
      });
    }

    try{

      // O pool converte o schema conforme o lote.
      const schema='u45468';

      if(config.lote1!==emLote1()){
        return res.status(403).json({
          error:'Contexto do lote invalido.'
        });
      }

      const resultado=await pool.query({
        text:`
          SELECT DISTINCT
            l.loc_city AS cidade
          FROM ${schema}.local l
          WHERE l.loc_integrationid=$1
          LIMIT 100
        `,
        values:[numero],
        query_timeout:8000
      });

      const permitidas=new Set(
        config.cidades.map(normalizarCidade)
      );

      if(!resultado.rows.length||
         resultado.rows.length>=100||
         resultado.rows.some(r=>
           !permitidas.has(
             normalizarCidade(r.cidade||'')
           )
         )){

        return res.status(403).json({
          error:'SS nao localizada ou fora da divisao autorizada.'
        });
      }

      // Somente parametros necessarios ao GET oficial.
      req.body.params={
        ss:numero,
        origem:'dados',
        page:pagina
      };

      return next();

    }catch(e){

      console.error(
        '[CGM ANEXOS V14]',
        e.message
      );

      return res.status(503).json({
        error:'Nao foi possivel validar a SS para consultar anexos.'
      });
    }
  }
  // FIM CGM_ANEXOS_DADOS_V14

  const origem=String(p.origemJob||'');
  const ss=String(p.ss||'');
  const contrato=Number(p.contrato);

  const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  if(!uuid.test(origem)||
     !/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(ss)||
     !Number.isSafeInteger(contrato)||contrato<=0){

    return res.status(400).json({
      error:'Atualize a listagem antes de consultar esta SS.'
    });
  }

  try{

    const scope=cgmTramScope(req);

    const jobs=await gatewayRest(
      'siscom_gateway_jobs?select=id,operation,status,result,payload,finished_at&id=eq.'+
      origem+'&limit=1'
    );

    const j=jobs?.[0];

    if(!j||
       j.operation!=='tram_pesquisar'||
       j.status!=='concluido'||
       j.payload?.__siscom_identity?.sid!==user.sid||
       j.payload?.__tram_scope!==scope||
       Number(j.payload?.params?.contrato)!==contrato){

      return res.status(403).json({
        error:'Consulta de origem nao autorizada.'
      });
    }

    const idade=Date.now()-Date.parse(j.finished_at);

    if(!Number.isFinite(idade)||idade<0||idade>900000){
      return res.status(409).json({
        error:'Pesquisa expirada. Atualize a listagem.'
      });
    }

    const permitido=cgmTramContratoDivisao(req);

    if(permitido!==null&&contrato!==permitido){
      return res.status(403).json({
        error:'Contrato fora da divisao.'
      });
    }

    const rows=cgmTramRows(j.result);

    if(!rows||rows.length>100){
      return res.status(422).json({
        error:'Listagem de origem invalida.'
      });
    }

    const registro=rows.find(x=>cgmTramNumero(x)===ss);

    if(!registro){
      return res.status(403).json({
        error:'SS fora da pesquisa autorizada.'
      });
    }

    if(['tram_itens','tram_historico','tram_ultima_acao'].includes(operation)){

      const medicao=Number(p.medicao);

      if(!Number.isSafeInteger(medicao)||medicao<=0){
        return res.status(400).json({
          error:'Identificador de medicao invalido.'
        });
      }

      // CGM_TRAM_V2_MEDICAO_GUARD

      const origemDetalhe=String(p.origemDetalhe||'');

      if(!uuid.test(origemDetalhe)){
        return res.status(400).json({
          error:'Consulta oficial dos detalhes obrigatoria.'
        });
      }

      const detalhes=await gatewayRest(
        'siscom_gateway_jobs?select=id,operation,status,result,payload,finished_at&id=eq.'+
        origemDetalhe+'&limit=1'
      );

      const dj=detalhes?.[0];
      const dp=dj?.payload?.params||{};

      if(!dj||
         dj.operation!=='tram_detalhes'||
         dj.status!=='concluido'||
         dj.payload?.__siscom_identity?.sid!==user.sid||
         dj.payload?.__tram_scope!==scope||
         dp.ss!==ss||
         dp.origemJob!==origem||
         Number(dp.contrato)!==contrato){

        return res.status(403).json({
          error:'Detalhes nao correspondem a SS autorizada.'
        });
      }

      const idadeDetalhe=Date.now()-Date.parse(dj.finished_at);

      if(!Number.isFinite(idadeDetalhe)||
         idadeDetalhe<0||
         idadeDetalhe>900000){

        return res.status(409).json({
          error:'Consulta de detalhes expirada. Atualize a SS.'
        });
      }

      let d=dj.result;

      for(let i=0;i<5;i++){

        if(Array.isArray(d)){
          d=d.length===1?d[0]:null;
          break;
        }

        if(!d||typeof d!=='object')break;

        const interno=d.dados??d.content??
          d.data??d.result??d.response;

        if(interno==null)break;

        d=interno;
      }

      if(!d||typeof d!=='object'||Array.isArray(d)){
        return res.status(422).json({
          error:'Resposta oficial dos detalhes invalida.'
        });
      }

      const ids=[
        d.idMedicaoSs,
        d.idMedicaoSS,
        d.medicaoSs?.id,
        d.medicaoSS?.id,
        d.medicao?.id,
        d.idMedicao,
        d.cdMedicao,
        d.medicaoSsId
      ]
      .filter(v=>v!=null&&v!=='')
      .map(Number)
      .filter(v=>Number.isSafeInteger(v)&&v>0);

      const unicos=[...new Set(ids)];

      if(unicos.length!==1||unicos[0]!==medicao){

        return res.status(403).json({
          error:'Identificador oficial da medicao ausente ou divergente.'
        });
      }

      // FIM CGM_TRAM_V2_MEDICAO_GUARD
    }

    return next();

  }catch(e){

    console.error('[CGM TRAM DETAIL GUARD]',e.message);

    return res.status(503).json({
      error:'Nao foi possivel validar a autorizacao da SS.'
    });
  }
});

// FIM CGM_TRAM_V2_DETAIL_GUARD

// CGM_MEDICAO_ESCRITA_V560
require('./siscom-medicao-escrita-v560.cjs').install({
 app,
 siscomIndividual,
 siscomSameOrigin,
 individualWriteAllowed,
 cgmTramContratoDivisao,
 cgmTramScope,
 signedTask,
 siscomCreateJob,
 anexoStorageUpload
});


// V530: new signed operation, after all existing authorization guards.
require('./siscom-medicao-lote-v530.cjs').install({app,siscomIndividual,siscomSameOrigin,cgmTramContratoDivisao,cgmTramScope,signedTask,gatewayRest});

const TRAM_OPS=new Set(['tram_contratos','tram_fases','tram_macros','tram_responsaveis','tram_pesquisar','tram_detalhes','tram_ni','tram_itens','tram_anexos','tram_historico','tram_ultima_acao','tram_perfil']);
// CGM_TRAM_V2_BATCH_GATEWAY
app.post('/api/siscom-gateway/tramitacao-lote',async(req,res)=>{
 res.set('Cache-Control','no-store');

 const user=siscomIndividual(req);

 if(!user)return res.status(401).json({
   error:'Sessao individual obrigatoria'
 });

 const origem=String(req.body?.origem||'');

 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(origem)){
   return res.status(400).json({error:'Consulta de origem invalida'});
 }

 try{
   const jobs=await gatewayRest(
     'siscom_gateway_jobs?select=id,operation,status,result,payload,finished_at&id=eq.'+
     origem+'&limit=1'
   );

   const j=jobs?.[0];

   if(!j||
      j.operation!=='tram_pesquisar'||
      j.status!=='concluido'||
      j.payload?.__siscom_identity?.sid!==user.sid){
     return res.status(403).json({
       error:'Consulta de origem nao autorizada'
     });
   }

   if(j.payload?.__tram_scope!==cgmTramScope(req)){
 return res.status(403).json({
   error:'Consulta de origem pertence a outra divisao.'
 });
}

const contratoDivisao=cgmTramContratoDivisao(req);

if(contratoDivisao!==null &&
   Number(j.payload?.params?.contrato)!==contratoDivisao){
 return res.status(403).json({
   error:'Contrato de origem fora da divisao.'
 });
}

const idade=Date.now()-Date.parse(j.finished_at);

   if(!Number.isFinite(idade)||idade<0||idade>300000){
     return res.status(409).json({
       error:'Consulta expirada. Atualize a listagem.'
     });
   }

   let d=j.result;

   for(let i=0;i<5&&d&&!Array.isArray(d);i++){
     if(Array.isArray(d.dados)||
        Array.isArray(d.content)||
        Array.isArray(d.items)||
        Array.isArray(d.rows)||
        Array.isArray(d.registros)||
        Array.isArray(d.lista))break;

     const next=d.data??d.result??d.response;
     if(!next||typeof next!=='object')break;
     d=next;
   }

   const rows=Array.isArray(d)?d:
     (d?.dados??d?.content??d?.items??
      d?.rows??d?.registros??d?.lista??[]);

   if(!Array.isArray(rows)||rows.length>100){
     return res.status(422).json({
       error:'Listagem de origem invalida'
     });
   }

   const autorizadas=new Set();

   for(const x of rows){
     let numero=String(x.ssFormatada||x.numeroSS||x.ss||'');

     if(!numero){
       const ref=String(x.refAtendimento??'');
       const cod=x.cdAtendimento??x.codAtendimento;
       const seq=x.seqSS??x.ssSequencial;

       if(/^\d{6}$/.test(ref)&&cod!=null&&seq!=null){
         numero=ref.slice(4,6)+'/'+ref.slice(2,4)+'-'+
           String(cod).padStart(6,'0')+'-'+
           String(seq).padStart(2,'0');
       }
     }

     if(/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(numero)){
       autorizadas.add(numero);
     }
   }

   const solicitadas=req.body?.ss;

   if(!Array.isArray(solicitadas)||
      solicitadas.length===0||
      solicitadas.length>25){
     return res.status(400).json({
       error:'Informe entre 1 e 25 SS'
     });
   }

   const numeros=[...new Set(solicitadas.map(String))];

   if(numeros.some(n=>!autorizadas.has(n))){
     return res.status(403).json({
       error:'SS fora da listagem autorizada'
     });
   }

   const contrato=Number(j.payload?.params?.contrato);

   if(!Number.isSafeInteger(contrato)||contrato<=0){
     return res.status(422).json({
       error:'Contrato de origem invalido'
     });
   }

   const operation='tram_enriquecer_lote';

   const job=await siscomCreateJob(
     operation,
     signedTask(operation,{
       __tram_scope:cgmTramScope(req),
        params:{
          contrato,
          origem,
          ss:numeros
       }
     },user.sid)
   );

   return res.status(202).json(job);

 }catch(e){
   console.error('Tramitacao lote:',e.message);
   return res.status(502).json({
     error:'Falha ao preparar consulta em lote'
   });
 }
});

app.post('/api/siscom-gateway/tramitacao',async(req,res)=>{
 res.set('Cache-Control','no-store');
 const user=siscomIndividual(req);
 if(!user)return res.status(401).json({error:'FaÃ§a login individual no SISCOM para consultar a tramitaÃ§Ã£o.'});
 const operation=String(req.body?.operation||'');
 if(!TRAM_OPS.has(operation))return res.status(400).json({error:'OperaÃ§Ã£o invÃ¡lida'});
 const p=req.body?.params||{};
 if(!p||typeof p!=='object'||Array.isArray(p))return res.status(400).json({error:'ParÃ¢metros invÃ¡lidos'});
 try{const job=await siscomCreateJob(operation,signedTask(operation,{params:p,__tram_scope:cgmTramScope(req)},user.sid));res.status(202).json(job)}
 catch(e){console.error('TramitaÃ§Ã£o fila:',e.message);res.status(502).json({error:'Falha ao consultar fila SISCOM'});}
});

// CGM_RECEPCAO_MANUAL_LOTE1_V614
app.post('/api/recepcao-manual/consultar',async(req,res)=>{
    try{
        const usuario=siscomIndividual(req);

        if(!usuario)
            return res.status(401).json({
                ok:false,
                error:'Entre com seu usuario SISCOM.'
            });

        if(!gatewayCanWrite(req)||!siscomSameOrigin(req))
            return res.status(403).json({
                ok:false,
                error:'Operacao nao autorizada.'
            });

        const divisao=req.divisaoSS?.codigo;

        const contratos={
            ODVT:355,
            ODLN:356
        };

        if(!Object.hasOwn(contratos,divisao)||
           req.divisaoSS?.lote1!==true)
            return res.status(403).json({
                ok:false,
                error:'Disponivel somente no Lote 01.'
            });

        const ss=String(req.body?.ss||'').trim();

        if(!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(ss))
            return res.status(400).json({
                ok:false,
                error:'Formato de SS invalido.'
            });


        // CGM_REENVIO_API_V697

        const modoRecepcao=String(
          req.body?.modo||''
        );

        let consultarReenvio=false;

        if(modoRecepcao==='auto' &&
           req.body?.acao!=='confirmar'){

          const locais=await pool.query(`
            SELECT loc_id
            FROM u46915.local
            WHERE loc_integrationid=$1
            LIMIT 2
          `,[ss]);

          consultarReenvio=locais.rows.length>0;

        }

        if(consultarReenvio ||
           modoRecepcao==='reenvio'){

          const confirmarReenvio=
            req.body?.acao==='confirmar';

          const payload={
            numero_ss:ss,
            contrato:contratos[divisao],
            __recepcao_scope:divisao,
            modo:'reenvio'
          };

          let operacao=
            'recepcao_manual_consultar_ss';

          if(confirmarReenvio){

            const id=String(
              req.body?.consultaId||''
            );

            if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))
              return res.status(400).json({
                ok:false,
                error:'Consulta previa obrigatoria.'
              });

            if(req.body?.confirmacao!=='REENVIAR '+ss)
              return res.status(400).json({
                ok:false,
                error:'Confirmacao obrigatoria.'
              });

            const consultas=await gatewayRest(
              'siscom_gateway_jobs?select=id,operation,status,result,payload,finished_at&id=eq.'
              +id+'&limit=1'
            );

            const j=consultas[0];

            if(!j||
               j.operation!=='recepcao_manual_consultar_ss'||
               j.payload?.modo!=='reenvio'||
               j.payload?.numero_ss!==ss||
               j.payload?.__recepcao_scope!==divisao||
               j.payload?.__siscom_identity?.sid!==usuario.sid||
               Number(j.payload?.contrato)!==contratos[divisao])
              return res.status(403).json({
                ok:false,
                error:'Consulta divergente da sessao.'
              });

            const idade=Date.now()-
              Date.parse(j.finished_at);

            if(!Number.isFinite(idade)||
               idade<0||idade>300000)
              return res.status(409).json({
                ok:false,
                error:'Consulte novamente a SS.'
              });

            const aprovado=j.result?.reenvioUmov;

            if(j.status!=='concluido'||
               aprovado?.ss!==ss||
               aprovado?.contrato!==contratos[divisao]||
               aprovado?.confirmacaoHabilitada!==true)
              return res.status(409).json({
                ok:false,
                error:'SS nao aprovada para reenvio.'
              });

            operacao='recepcao_manual_criar_ss';

            payload.consulta_id=id;
            payload.confirmacao='REENVIAR '+ss;

          }

          const job=await siscomCreateJob(
            operacao,
            signedTask(
              operacao,payload,usuario.sid
            )
          );

          return res.status(202).json({
            ok:true,...job
          });

        }

// CGM_RECEPCAO_DUPLICIDADE_V660

        const existentes=await pool.query({
            text:`
                SELECT
                    t.tsk_id AS tarefa,
                    l.loc_city AS cidade
                FROM u46915.task t
                JOIN u46915.local l
                    ON l.loc_id=t.loc_id
                WHERE l.loc_integrationid=$1
                LIMIT 2
            `,
            values:[ss],
            query_timeout:8000
        });

        if(existentes.rows.length>1)
            return res.status(409).json({
                ok:false,
                error:'SS possui multiplas tarefas. Confira no uMov.'
            });

        if(existentes.rows.length===1){

            const existente=existentes.rows[0];

            const normalizar=v=>String(v||'')
                .normalize('NFD')
                .replace(/\p{M}/gu,'')
                .trim()
                .toUpperCase();

            const cidades={
                ODVT:['VITORIA'],
                ODLN:['SERRA','FUNDAO','ARACRUZ']
            };

            if(!cidades[divisao].includes(
                normalizar(existente.cidade)
            ))
                return res.status(403).json({
                    ok:false,
                    error:'SS fora da divisao selecionada.'
                });

            return res.json({
                ok:true,
                status:'JA_RECEPCIONADA',
                ss,
                divisao,
                tarefa:String(existente.tarefa)
            });
        }


        // CGM_RECEPCAO_CONFIRMACAO_V683

        const confirmar=req.body?.acao==='confirmar';

        if(confirmar){

          const consultaId=String(
            req.body?.consultaId||''
          );

          if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(consultaId))
            return res.status(400).json({
              ok:false,
              error:'Consulta previa obrigatoria.'
            });

          if(req.body?.confirmacao!=='RECEPCIONAR '+ss)
            return res.status(400).json({
              ok:false,
              error:'Confirmacao obrigatoria.'
            });

          const consultas=await gatewayRest(
            'siscom_gateway_jobs?select=id,operation,status,result,payload,finished_at&id=eq.'
            +consultaId+'&limit=1'
          );

          const consulta=consultas[0];

          if(!consulta||
             consulta.operation!=='recepcao_manual_consultar_ss'||
             consulta.payload?.__siscom_identity?.sid!==usuario.sid||
             consulta.payload?.__recepcao_scope!==divisao||
             consulta.payload?.numero_ss!==ss||
             Number(consulta.payload?.contrato)!==contratos[divisao])
            return res.status(403).json({
              ok:false,
              error:'Consulta nao pertence a sessao ou divisao.'
            });

          const idade=Date.now()-
            Date.parse(consulta.finished_at);

          if(!Number.isFinite(idade)||
             idade<0||idade>300000)
            return res.status(409).json({
              ok:false,
              error:'Consulte novamente a SS.'
            });

          const resultado=consulta.result;

          if(resultado?.preparacaoUmov?.confirmacaoHabilitada!==true)
            return res.status(409).json({
              ok:false,
              error:'Gravacao ainda nao autorizada.'
            });



          if(consulta.status!=='concluido'||
             resultado?.ss!==ss||
             resultado?.recepcaoOficial?.elegivel!==true||
             resultado?.recepcaoOficial?.contrato!==contratos[divisao]||
             resultado?.preparacaoUmov?.status!=='PREPARADO_SEM_GRAVACAO')
            return res.status(409).json({
              ok:false,
              error:'SS nao aprovada para recepcao.'
            });

        }

        const operacao=confirmar
          ?'recepcao_manual_criar_ss'
          :'recepcao_manual_consultar_ss';


        const payload=signedTask(
            operacao,
            {
                numero_ss:ss,
                contrato:contratos[divisao],
                __recepcao_scope:divisao,
                ...(confirmar?{
                  confirmacao:'RECEPCIONAR '+ss,
                  consulta_id:req.body.consultaId
                }:{})

            },
            usuario.sid
        );

        const job=await siscomCreateJob(
            operacao,payload
        );

        return res.status(202).json({
            ok:true,
            id:job.id,
            status:job.status,
            ss,
            divisao
        });

    }catch{
        return res.status(503).json({
            ok:false,
            error:'Consulta de recepcao indisponivel.'
        });
    }
});

app.get('/api/siscom-gateway/jobs/:id', async (req,res) => {
 if (!gatewayAuthorized(req)) return res.status(401).json({error:'NÃ£o autorizado'});
 if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(req.params.id))
  return res.status(400).json({error:'ID invÃ¡lido'});
 try {
  const jobs=await gatewayRest('siscom_gateway_jobs?select=id,operation,status,result,error_message,created_at,finished_at,payload&id=eq.'+req.params.id+'&limit=1');
  if (!jobs.length) return res.status(404).json({error:'Tarefa nÃ£o encontrada'});
  const individual=siscomIndividual(req);
  if(jobs[0].operation==='rejeitar_ss_lote'&&
     (!individual||
      jobs[0].payload?.__siscom_identity?.sid!==individual.sid))
   return res.status(403).json({error:'Job pertence a outra sessao'});

  if(individual&&jobs[0].payload?.__siscom_identity?.sid!==individual.sid)return res.status(403).json({error:'Tarefa pertence a outra sessÃ£o'});
  if(individual&&jobs[0].operation==='siscom_login_individual')return res.status(403).json({error:'Use o endpoint de autenticaÃ§Ã£o'});
     // CGM_TRAM_V2_SESSION_GUARD
   if(String(jobs[0].operation||'').startsWith('tram_')){
     const owner=jobs[0].payload?.__siscom_identity?.sid;

if(jobs[0].payload?.__tram_scope!==cgmTramScope(req)){
 return res.status(403).json({
   error:'Consulta pertence a outra divisao.'
 });
}
     if(!individual||!owner||owner!==individual.sid){
       return res.status(403).json({
         error:'Consulta restrita a sessao individual de origem'
       });
     }
   }
   if([
      'recepcao_manual_consultar_ss',
      'recepcao_manual_criar_ss'
    ].includes(jobs[0].operation)){
      const owner=jobs[0].payload?.__siscom_identity?.sid;
      const scope=jobs[0].payload?.__recepcao_scope;

      if(!individual ||
         !owner ||
         owner!==individual.sid ||
         !['ODVT','ODLN'].includes(scope) ||
         req.divisaoSS?.lote1!==true ||
         req.divisaoSS?.codigo!==scope){
        return res.status(403).json({
          error:'Consulta restrita a sessao e divisao de origem.'
        });
      }
    }

    const {payload,...publicJob}=jobs[0];
  if(publicJob.operation==='tram_consultar_medicao_lote')publicJob.consulta={contrato:payload?.params?.contrato,ss:payload?.params?.ss};
  res.set('Cache-Control','no-store').json(publicJob);
 } catch (e) { console.error('Gateway:',e.message);res.status(502).json({error:'Falha ao consultar tarefa'}); }
});

// Modo SSO de teste: bloquear todas as rotas de negÃ³cio atÃ© as permissÃµes do uMov serem verificadas.
// Mesmo um login vÃ¡lido NÃƒO libera dados ou aÃ§Ãµes administrativas.
app.use('/api',(req,res,next)=>{if(!OIDC_ENABLED)return next();const x=verified(cookies(req)[OIDC_COOKIE]);if(!x)return res.status(401).json({ok:false,error:'FaÃ§a login com uMov.'});return res.status(403).json({ok:false,error:'Login validado. Aguardando integraÃ§Ã£o de permissÃµes do uMov; acesso Ã s SS bloqueado por seguranÃ§a.'})});


// CGM_OPERACIONAL_DIVISAO_V1
require('./cgm-operacional.cjs').install({app,pool:poolPrincipal,individual:siscomIndividual,oidcEnabled:()=>OIDC_ENABLED,getAgent:getUmovXml,postAgent:(id,xml,audit)=>postUmovXml('agent',id,xml,audit),canEdit:individualWriteAllowed,sameOrigin:siscomSameOrigin});
// FIM CGM_OPERACIONAL_DIVISAO_V1

// CGM RELATORIOS - Gateway Linux
if (process.env.CGM_RELATORIOS_ENABLED === 'true') {


    // CGM_PERMISSOES_RELATORIOS_V15
    function permissaoRelatorios(user){
        const login=String(user?.login||'').trim().toLowerCase();

        const mapa={
            'dg99.cgm':'TODAS',
            'amdp09.cgm':'O-DCV',
            'rdsv70.cgm':'O-DLN'
        };

        const divisao=Object.prototype.hasOwnProperty.call(mapa,login)
            ?mapa[login]:null;

        return {
            permitido:!!divisao,
            divisao,
            monitoramento:login==='dg99.cgm'
        };
    }

    function acessoRelatorios(req,res,next){
        res.set('Cache-Control','private, no-store');

        const user=siscomIndividual(req);

        if(!user)
            return res.status(401).json({
                ok:false,error:'Login SISCOM necessario'
            });

        const acesso=permissaoRelatorios(user);

        if(!acesso.permitido)
            return res.status(403).json({
                ok:false,error:'Acesso restrito'
            });

        req.cgmAcessoRelatorios=acesso;

        if(acesso.divisao!=='TODAS' &&
           req.path.startsWith('/api/relatorios/')){

            const solicitada=req.query.divisao;

            if(solicitada!==undefined &&
               solicitada!==acesso.divisao)
                return res.status(403).json({
                    ok:false,error:'Divisao nao autorizada'
                });
        }

        next();
    }

    app.get('/api/relatorios/permissao',(req,res)=>{
        res.set('Cache-Control','private, no-store');
        // CGM_IDENTIDADE_RELATORIOS_V17
        const user=siscomIndividual(req);
        res.json({
            ...permissaoRelatorios(user),
            login:user?String(user.login||''):'',
            nome:user?String(user.name||user.login||''):''
        });
    });

    app.get('/relatorios',acessoRelatorios,(req,res)=>{
        res.sendFile(require('path').join(
            __dirname,'views','relatorios.html'
        ));
    });

    app.get([
        '/api/relatorios/produtividade',
        '/api/relatorios/detalhes',
        '/api/relatorios/tramitacoes',
        '/api/relatorios/divergencias'
    ],
        acessoRelatorios,async(req,res)=>{

        const geral=process.env.CGM_GATEWAY_SECRET||'';
        const exclusivo=process.env.CGM_RELATORIOS_SECRET||'';

        if(!/^[a-f0-9]{64}$/.test(geral) ||
           !/^[a-f0-9]{64}$/.test(exclusivo)){
            return res.status(503).json({
                ok:false,error:'Relatorios indisponiveis'
            });
        }


        if(req.cgmAcessoRelatorios.divisao!=='TODAS' &&
           req.path==='/api/relatorios/tramitacoes' &&
           req.query.modo==='programadores'){
            return res.status(403).json({
                ok:false,
                error:'Utilize a lista de programadores da divisao'
            });
        }

        const tram=req.path==='/api/relatorios/tramitacoes';

        const diverg=req.path==='/api/relatorios/divergencias';
        const detalhes=diverg||tram||req.path==='/api/relatorios/detalhes';

        const url=new URL(
            diverg
                ?'/v1/relatorios/divergencias'
                :tram
                ?'/v1/relatorios/tramitacoes'
                :detalhes
                ?'/v1/relatorios/detalhes'
                :'/v1/relatorios/produtividade',
            'https://cgm.tail03048b.ts.net:10000'
        );


const filtrosAutorizados={...req.query};

if(req.cgmAcessoRelatorios.divisao!=='TODAS')
    filtrosAutorizados.divisao=req.cgmAcessoRelatorios.divisao;

for(const [k,v] of Object.entries(filtrosAutorizados))
{
            if(!(detalhes
                ?['inicio','fim','divisao','login','cidade',
                  'situacao','modo','pagina','limite']
                :['inicio','fim','divisao']
            ).includes(k) ||
               typeof v!=='string' || v.length>(detalhes?120:30)){
                return res.status(400).json({
                    ok:false,error:'Parametro invalido'
                });
            }

            url.searchParams.set(k,v);
        }

        try{
            const r=await fetch(url,{
                headers:{
                    Authorization:'Bearer '+geral,
                    'x-cgm-relatorios-secret':exclusivo
                },
                redirect:'error',
                signal:AbortSignal.timeout(20000)
            });

            if(r.status===400){
                return res.status(400).json({
                    ok:false,error:'Filtros invalidos'
                });
            }

            if(!r.ok)throw Error('Gateway indisponivel');

            const data=await r.json();

            if(data.ok!==true || !Array.isArray(data.rows)){
                throw Error('Resposta invalida');
            }

            res.set('X-CGM-Backend','linux');

            return res.json(data);

        }catch{
            return res.status(503).json({
                ok:false,error:'Relatorios temporariamente indisponiveis'
            });
        }
    });
}


// CGM_PERMISSOES_RELATORIOS_V16
app.use(['/cp','/api/cp','/central-operacoes.html'],(req,res,next)=>{
    res.set('Cache-Control','private, no-store');

    const user=siscomIndividual(req);

    if(!user)
        return res.status(401).json({
            ok:false,error:'Login SISCOM necessario'
        });

    if(String(user.login||'').trim().toLowerCase()!=='dg99.cgm')
        return res.status(403).json({
            ok:false,error:'Monitoramento restrito'
        });

    next();
});


// CGM_MONITORAMENTO_V09_INICIO

app.get(
 '/api/cp/inteligencia/assets/:arquivo',
 (req,res)=>{
  const permitidos=new Set([
   'leaflet.js',
   'leaflet.css',
   'ruas.json'
  ]);

  const arquivo=req.params.arquivo;

  if(!permitidos.has(arquivo)){
   return res.status(404).json({ok:false});
  }

  res.set('Cache-Control','private, no-store');
  res.set('X-Content-Type-Options','nosniff');

  return res.sendFile(
   path.join(__dirname,'private-monitoramento',arquivo)
  );
 }
);

app.get(
 '/api/cp/inteligencia/:acao',
 async(req,res)=>{
  const acao=req.params.acao;

  if(!['health','datas','consolidado','equipe'].includes(acao)){
   return res.status(404).json({ok:false});
  }

  const url=new URL(
   'http://127.0.0.1:3195/'+acao
  );

  if(['consolidado','equipe'].includes(acao)){
   const data=req.query.data;

   if(typeof data!=='string'||
      !/^\d{4}-\d{2}-\d{2}$/.test(data)){
    return res.status(400).json({
     ok:false,error:'Data invalida'
    });
   }

   url.searchParams.set('data',data);
  }

  if(acao==='equipe'){
   const id=req.query.id;

   if(typeof id!=='string'||
      !/^\d{1,20}$/.test(id)){
    return res.status(400).json({
     ok:false,error:'Equipe invalida'
    });
   }

   url.searchParams.set('id',id);
  }

  try{
   const r=await fetch(url,{
    method:'GET',
    redirect:'error',
    signal:AbortSignal.timeout(15000)
   });

   const dados=await r.json();

   res.set('Cache-Control','private, no-store');

   return res.status(r.status).json(dados);

  }catch{
   return res.status(503).json({
    ok:false,
    error:'Motor de rastreamento indisponivel'
   });
  }
 }
);

// CGM_MONITORAMENTO_V09_FIM

require('./cp-routes')(app,pool,{getScope:cacheScope});
app.get('/cm', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'cm.html'));
});
// SANIFLOW_HOME_GERAL_V1 — portal institucional, sem alterar rotas das divisoes
app.get(['/','/home-geral'],(req,res,next)=>{
 const host=String(req.get('host')||'').split(':')[0].toLowerCase();
 if(req.path==='/'&&!['saniflow.app','www.saniflow.app'].includes(host))return next();
 const user=siscomIndividual(req);
 res.set('Cache-Control','private, no-store, max-age=0');
 res.set('Vary','Cookie');
 res.set('X-Content-Type-Options','nosniff');
 res.set('Referrer-Policy','no-referrer');
 res.set('Content-Security-Policy',user ? "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: https://lh3.googleusercontent.com; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'" : "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'");
 return res.sendFile(path.join(__dirname,'views','saniflow',user?'home.html':'login.html'));
});
// FIM SANIFLOW_HOME_GERAL_V1
app.use(express.static(path.join(__dirname,'public'),{maxAge:'1h',setHeaders(res,file){if(file.endsWith('.html'))res.setHeader('Cache-Control','no-cache');}}));
const cache=new performance.BoundedMap(500),cacheKey=k=>cacheScope()+':'+k,getCache=(k,ttl)=>{const x=cache.get(cacheKey(k));return x&&Date.now()-x.ts<ttl?x.data:null},setCache=(k,v)=>(cache.set(cacheKey(k),{ts:Date.now(),data:v}),v);
const catalogueFlight=performance.singleFlight();
async function cachedRead(key,ttl,load){
 const hit=getCache(key,ttl);if(hit!==null)return hit;
 const generation=performance.getGeneration();
 return catalogueFlight(cacheKey(key)+':'+generation,async()=>{
  const value=await load();
  if(performance.getGeneration()===generation)setCache(key,value);
  return value;
 });
}
async function extrasLocal(ids){const u=[...new Set(ids.filter(Boolean).map(Number).filter(Number.isFinite))],m=new Map();if(!u.length)return m;const r=await pool.query({text:`SELECT loc_id,loc_integrationid AS ss,e_localidade AS cidade,e_bairro AS bairro,e_setor AS setor,e_reflocalizacao AS referencia_localizacao,loc_description AS localizacao,loc_street AS logradouro,loc_streetnumber AS numero,e_hidrometro AS hidrometro,e_situacao AS status_integracao,e_servicoexecutadosiscom AS servico_executado,e_informacaoexecucaosiscom AS informacao_bombeiro,e_informacaosolicitante AS informacao_solicitante,e_esclarecimentosolicitante AS esclarecimento_solicitante,to_jsonb(dbout_local) AS campos FROM u45468.dbout_local WHERE loc_id=ANY($1::bigint[])`,values:[u],query_timeout:5000});r.rows.forEach(x=>m.set(String(x.loc_id),x));return m}
async function extrasTask(ids){const u=[...new Set(ids.filter(Boolean).map(Number).filter(Number.isFinite))],m=new Map();if(!u.length)return m;const r=await pool.query({text:`SELECT d.tsk_id,d.tss_id,d.tsk_accesstoken,d.tsk_situation AS situacao_campo,d.e_tag AS tags,d.e_situacao AS status_integracao,d.tsk_realinitialdatehour AS inicio_atividade_raw,d.tsk_lastexecutiondatehour AS ultima_atividade_raw,d.tsk_realfinaldatehour AS fim_real_raw,to_jsonb(d) AS campos FROM u45468.dbout_task d WHERE d.tsk_id=ANY($1::bigint[])`,values:[u],query_timeout:5000});r.rows.forEach(x=>m.set(String(x.tsk_id),x));return m}
const campo=(row,...nomes)=>{const dados=row?.campos||{};for(const nome of nomes){const valor=dados[nome];if(valor!==null&&valor!==undefined&&String(valor).trim()!=='')return String(valor)}return ''};
// RecepÃ§Ã£o Ã© buscada em blocos pequenos pela tabela task. Assim a tabela de
// integraÃ§Ã£o nunca Ã© varrida inteira para descobrir as SS pendentes.
async function paginaRecepcaoRapida({inicio,fim,limit,offset,equipeBusca,macroBusca,cidadeBusca}){
 const idsEquipe=equipeBusca?(await pool.query({text:'SELECT age_id FROM u45468.agent WHERE age_name ILIKE $1',values:['%'+equipeBusca+'%'],query_timeout:4000})).rows.map(x=>String(x.age_id)):null;
 const idsMacro=macroBusca.length?(await pool.query({text:'SELECT tty_id FROM u45468.tasktype WHERE TRIM(tty_description)=ANY($1::text[])',values:[macroBusca],query_timeout:4000})).rows.map(x=>String(x.tty_id)):null;
 if((idsEquipe&& !idsEquipe.length)||(idsMacro&&!idsMacro.length))return{rows:[],hasMore:false};
 const equipeSet=idsEquipe&&new Set(idsEquipe),macroSet=idsMacro&&new Set(idsMacro),selecionadas=[],chunk=500,maxBlocos=80;let cursorData=null,cursorId=null,encontradas=0,acabou=false;
 for(let bloco=0;bloco<maxBlocos&&selecionadas.length<=limit;bloco++){
  const cursor=cursorData?'AND (t.tsk_insertdatehour,t.tsk_id)<($3::timestamp,$4::bigint)':'';
  const valores=cursorData?[inicio,fim,cursorData,cursorId,chunk]:[inicio,fim,chunk];
  const limite=cursorData?'$5':'$3';
  const candidatas=await pool.query({text:`SELECT t.tsk_id,t.loc_id,t.age_id,t.tty_id,t.tsk_insertdatehour FROM u45468.task t WHERE t.tsk_insertdatehour >= $1::date AND t.tsk_insertdatehour < ($2::date + INTERVAL '1 day') ${cursor} ORDER BY t.tsk_insertdatehour DESC,t.tsk_id DESC LIMIT ${limite}`,values:valores,query_timeout:4000});
  if(!candidatas.rows.length){acabou=true;break}
  const ultima=candidatas.rows[candidatas.rows.length-1];cursorData=ultima.tsk_insertdatehour;cursorId=ultima.tsk_id;
  const ids=candidatas.rows.map(x=>x.tsk_id);
  const situacoes=await pool.query({text:`SELECT tsk_id,tsk_situation,e_situacao FROM u45468.dbout_task WHERE tsk_id=ANY($1::bigint[])`,values:[ids],query_timeout:4000});
  const porId=new Map(situacoes.rows.map(x=>[String(x.tsk_id),x]));
  let cidadesOk=null;
  if(cidadeBusca.length){const locais=await pool.query({text:`SELECT l.loc_id FROM u45468.local l LEFT JOIN u45468.dbout_local dl ON dl.loc_id=l.loc_id WHERE l.loc_id=ANY($1::bigint[]) AND translate(UPPER(TRIM(COALESCE(NULLIF(TRIM(dl.e_localidade),''),l.loc_city))),'ÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇ','AAAAEEEIIIOOOOUUUC')=ANY($2::text[])`,values:[candidatas.rows.map(x=>x.loc_id),cidadeBusca],query_timeout:4000});cidadesOk=new Set(locais.rows.map(x=>String(x.loc_id)))}
  for(const t of candidatas.rows){const d=porId.get(String(t.tsk_id));if(!d||String(d.tsk_situation||'').trim().toLowerCase()!=='pendente de envio para campo')continue;if(equipeSet&&!equipeSet.has(String(t.age_id)))continue;if(macroSet&&!macroSet.has(String(t.tty_id)))continue;if(cidadesOk&&!cidadesOk.has(String(t.loc_id)))continue;if(encontradas++>=offset)selecionadas.push({...t,situacao_campo:d.tsk_situation,status_integracao:d.e_situacao});if(selecionadas.length>limit)break}
  if(candidatas.rows.length<chunk){acabou=true;break}
 }
 const servicos=selecionadas.length?await pool.query({text:`SELECT tty_id,tty_description FROM u45468.tasktype WHERE tty_id=ANY($1::bigint[])`,values:[selecionadas.map(x=>x.tty_id)],query_timeout:4000}):{rows:[]};
 const tecnicos=selecionadas.length?await pool.query({text:`SELECT age_id,age_name FROM u45468.agent WHERE age_id=ANY($1::bigint[])`,values:[selecionadas.map(x=>x.age_id)],query_timeout:4000}):{rows:[]};
 const servicoPorId=new Map(servicos.rows.map(x=>[String(x.tty_id),x.tty_description])),tecnicoPorId=new Map(tecnicos.rows.map(x=>[String(x.age_id),x.age_name]));
 return{rows:selecionadas.slice(0,limit).map(x=>({...x,servico:servicoPorId.get(String(x.tty_id))||'',tecnico:tecnicoPorId.get(String(x.age_id))||''})),hasMore:selecionadas.length>limit||!acabou};
}
// Busca por SS sem limite de datas; paginaÃ§Ã£o feita no banco antes do enriquecimento.
app.get('/api/busca-ss',async(req,res)=>{try{
 const ss=String(req.query.ss||'').trim();if(ss.length<3)return res.json({ok:true,rows:[],total:0,hasMore:false});
 const tela=String(req.query.tela||'recepcao'),limit=Math.min(Math.max(Number(req.query.limit)||25,1),100),offset=Math.max(Number(req.query.offset)||0,0);
 const cond={recepcao:"LOWER(TRIM(COALESCE(d.tsk_situation,'')))='pendente de envio para campo'",campo:"LOWER(TRIM(COALESCE(d.tsk_situation,'')))='em campo'",baixar:"LOWER(TRIM(COALESCE(d.tsk_situation,'')))='retornada de campo' AND NULLIF(TRIM(COALESCE(d.e_situacao,'')),'') IS NULL AND d.tsk_lastexecutiondatehour IS NOT NULL",encerradas:"NULLIF(TRIM(COALESCE(d.e_situacao,'')),'') IS NOT NULL",tramitacao:"LOWER(TRIM(COALESCE(d.e_situacao,''))) LIKE 'baixad%'"};
 if(!cond[tela])return res.status(400).json({ok:false,error:'Aba invÃ¡lida'});
 const base=`FROM u45468.local l JOIN u45468.task t ON t.loc_id=l.loc_id JOIN u45468.dbout_task d ON d.tsk_id=t.tsk_id LEFT JOIN u45468.agent a ON a.age_id=t.age_id LEFT JOIN u45468.tasktype tt ON tt.tty_id=t.tty_id WHERE l.loc_integrationid ILIKE $1 AND ${cond[tela]}`;
 const values=['%'+ss+'%'];
 // Sem COUNT(*) global: busca apenas a pÃ¡gina solicitada e um registro extra.
 const total=null;
 const q=await pool.query({text:`SELECT t.tsk_id,t.loc_id,t.age_id,t.tty_id,t.tsk_insertdatehour,d.tsk_lastexecutiondatehour,d.tsk_situation AS situacao_campo,d.e_situacao AS status_integracao,l.loc_integrationid AS ss,l.loc_city AS cidade_base,l.loc_neighborhood AS bairro_base,l.loc_street AS logradouro_base,l.loc_streetnumber AS numero_base,a.age_name AS tecnico,tt.tty_description AS servico ${base} ORDER BY ${tela==='recepcao'?'t.tsk_insertdatehour':'d.tsk_lastexecutiondatehour'} DESC NULLS LAST,t.tsk_id DESC LIMIT $2 OFFSET $3`,values:[...values,limit+1,offset],query_timeout:9000});
 const hasMore=q.rows.length>limit; q.rows=q.rows.slice(0,limit);
 const [locals,tasks]=await Promise.all([extrasLocal(q.rows.map(x=>x.loc_id)),extrasTask(q.rows.map(x=>x.tsk_id))]);
 const fmt=v=>v?performance.formatDate(v):'';
 const rows=q.rows.map(x=>{const l=locals.get(String(x.loc_id))||{},t=tasks.get(String(x.tsk_id))||{};return {ss:x.ss||l.ss||'',tarefa:x.tsk_id,local:x.loc_id,cidade:l.cidade||x.cidade_base||'',bairro:l.bairro||x.bairro_base||'',setor:l.setor||'',logradouro:l.logradouro||x.logradouro_base||'',numero:l.numero||x.numero_base||'',servico:x.servico||'',tecnico:x.tecnico||'',equipe_executou:x.tecnico||'',tags:t.tags||'',situacao_campo:x.situacao_campo||'',status_integracao:x.status_integracao||'',tss_id:t.tss_id||'',hidrometro:l.hidrometro||'',referencia_localizacao:l.referencia_localizacao||'',informacao_solicitante:l.informacao_solicitante||'',esclarecimento_solicitante:l.esclarecimento_solicitante||'',servico_executado:l.informacao_bombeiro||l.servico_executado||'',materiais_bombeiro:campo(l,'e_material','e_materialusado')||'',inicio_atividade:fmt(t.inicio_atividade_raw),fim_atividade:fmt(t.fim_real_raw),fim_real:fmt(t.fim_real_raw),ultima_atividade:fmt(t.ultima_atividade_raw),data_finalizacao:fmt(t.ultima_atividade_raw),periodo_execucao:[fmt(t.inicio_atividade_raw),fmt(t.fim_real_raw||t.ultima_atividade_raw)].filter(Boolean).join(" â€“ "),criado_em:fmt(x.tsk_insertdatehour),link:hostRelatorioUmov()&&Number(t.tss_id)===50&&t.tsk_accesstoken?`https://${hostRelatorioUmov()}/CenterWeb/report/schedule/${x.tsk_id}/${t.tsk_accesstoken}`:''}});
 res.json({ok:true,rows,total,count:rows.length,limit,offset,hasMore});
 }catch(e){console.error('Busca SS:',e);res.status(500).json({ok:false,error:e.message})}});
// Acelerador opcional de pesquisa por endereco: Supabase seleciona IDs, uMov valida
// os dados atuais e a situacao. Nunca usa indice parcial/antigo como fonte oficial.
const cpBuscaIndiceCache=new Map();
async function cpCandidatosEndereco({tela,filters,cidades,offset}){
 if(emLote1())return null; // O indice pertence somente ao banco principal.
 const url=String(process.env.SUPABASE_URL||'').replace(/\/$/,'');
 const key=process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.SUPABASE_SECRET_KEY||'';
 const dupLocal=process.env.CGM_DUPLICIDADES_BACKEND==='local';
 if(!dupLocal&&(!url||!key))return null;
 const colunas={bairro:'bairro',logradouro:'logradouro',cidade:'cidade'};
 const criterios=Object.entries(colunas).filter(([k])=>filters[k]&&String(filters[k]).trim().length>=3);
 // A pesquisa de SS usa outra rota dedicada. Para pesquisas muito amplas, usar uMov.
 if(!criterios.length&&!cidades.length)return null;
 if(offset>10000)return null;
 const headers={apikey:key};
 if(/^eyJ/.test(key))headers.Authorization='Bearer '+key;
 const controller=new AbortController();
 const timeout=setTimeout(()=>controller.abort(),2300);
 try{
  const estado=dupLocal?await gatewayRest('ss_duplicidades_controle?select=varredura_concluida,atualizado_em&fonte=eq.umov&limit=1',{signal:controller.signal}):await fetch(url+'/rest/v1/ss_duplicidades_controle?select=varredura_concluida,atualizado_em&fonte=eq.umov&limit=1',{headers,signal:controller.signal}).then(r=>r.ok?r.json():[]);
  const controle=estado[0];
  if(!controle?.varredura_concluida||!controle.atualizado_em||Date.now()-Date.parse(controle.atualizado_em)>10*60*1000)return null;
  const qs=new URLSearchParams({select:'tsk_id',limit:'2001',order:'tsk_id.desc'});
  for(const [campo,coluna] of criterios){
   const valor=String(filters[campo]).trim().replace(/[*,()]/g,' ').slice(0,80);
   qs.set(coluna,'ilike.*'+valor+'*');
  }
  if(cidades.length){
   // Evita interpretar entrada do usuario como sintaxe de filtro PostgREST.
   const lista=cidades.filter(v=>/^[\p{L}\p{M} \-]{2,70}$/u.test(v)).slice(0,30);
   if(lista.length!==cidades.length)return null;
   qs.set('cidade','in.('+lista.map(x=>'"'+x.replace(/"/g,'')+'"').join(',')+')');
  }
  if(dupLocal)qs.set('origem','eq.umov');
  let dados;
  if(dupLocal)dados=await gatewayRest('ss_duplicidades_indice?'+qs,{signal:controller.signal});
  else {
   const resposta=await fetch(url+'/rest/v1/ss_duplicidades_indice?'+qs,{headers,signal:controller.signal});
   if(!resposta.ok)return null;
   dados=await resposta.json();
  }
  // Se vazio ou truncado, voltamos ao uMov para nao esconder SS.
  if(!Array.isArray(dados)||!dados.length||dados.length>2000)return null;
  const ids=[...new Set(dados.map(x=>Number(x.tsk_id)).filter(Number.isSafeInteger))];
  return ids.length?ids:null;
 }catch(_erro){return null}finally{clearTimeout(timeout)}
}
// Pesquisa global: filtros no PostgreSQL ANTES de LIMIT/OFFSET.
// Pesquisa por coluna: cada campo tem seu predicado prÃ³prio, sem busca OR global.
// Evita JOIN permanente com dbout_local/agent/tasktype; consulta essas tabelas
// somente quando o respectivo filtro estiver preenchido.
const CP_PESQUISA_CACHE=new Map();
app.get('/api/pesquisa-global',async(req,res)=>{
 if(process.env.CP_PESQUISA_V6 !== 'false') return require('./cp-pesquisa-v6').handler(req,res,{pool,hostRelatorioUmov,scope:cacheScope()});
 if(process.env.CP_PESQUISA_V4 !== 'false') return require('./cp-pesquisa-v4').handler(req,res,{pool,extrasLocal,extrasTask,campo,hostRelatorioUmov});
 try{
 const inicioConsulta=Date.now();
 const chavePesquisa=req.originalUrl||req.url||'';
 const cacheHit=!req.query._refresh&&CP_PESQUISA_CACHE.get(chavePesquisa);
 if(cacheHit&&inicioConsulta-cacheHit.ts<45000){
   res.set('X-CP-Search-Plan','cache-45s/'+cacheHit.plano);
   res.set('X-Cache','HIT');
   res.set('Server-Timing','banco;dur=0,detalhes;dur=0');
   return res.json({...cacheHit.dados,ms:Date.now()-inicioConsulta,tempos:{banco_ms:0,detalhes_ms:0,cache:true}});
 }
 const tela=String(req.query.tela||'recepcao');
 const status={recepcao:"LOWER(TRIM(COALESCE(d.tsk_situation,'')))='pendente de envio para campo'",campo:"LOWER(TRIM(COALESCE(d.tsk_situation,'')))='em campo'",baixar:"LOWER(TRIM(COALESCE(d.tsk_situation,'')))='retornada de campo' AND NULLIF(TRIM(COALESCE(d.e_situacao,'')),'') IS NULL AND d.tsk_lastexecutiondatehour IS NOT NULL",encerradas:"NULLIF(TRIM(COALESCE(d.e_situacao,'')),'') IS NOT NULL",tramitacao:"LOWER(TRIM(COALESCE(d.e_situacao,''))) LIKE 'baixad%'"};
 if(!status[tela])return res.status(400).json({ok:false,error:'Aba invÃ¡lida'});
 const limit=Math.min(Math.max(Number(req.query.limit)||25,1),100),offset=Math.max(Number(req.query.offset)||0,0);
 const allowed={ss:'l.loc_integrationid',logradouro:'l.loc_street',bairro:'l.loc_neighborhood',cidade:'l.loc_city',setor:'dl.e_setor',servico:'tt.tty_description',tags:'d.e_tag',equipe_executou:'a.age_name',status_integracao:'d.e_situacao',criado_em:"TO_CHAR(t.tsk_insertdatehour,'DD/MM/YYYY HH24:MI')",data_finalizacao:"TO_CHAR(d.tsk_realinitialdatehour,'DD/MM/YYYY HH24:MI')"};
 const values=[],where=[status[tela]];
 // Cada campo consulta SOMENTE a sua coluna. Bairro tambÃ©m contempla o bairro enriquecido.
 const keys=tela==='recepcao'?['ss','equipe_executou','logradouro','bairro','cidade','setor','servico','tags','criado_em']:tela==='campo'?['ss','logradouro','bairro','cidade','setor','servico','tags','equipe_executou']:tela==='baixar'?['ss','logradouro','bairro','cidade','setor','servico','tags','equipe_executou','data_finalizacao']:Object.keys(allowed);
 const filters={};for(const k of keys){const q=String(req.query[k]||'').trim().slice(0,100);if(q)filters[k]=q}
 const localPredicates=[];
 const add=(expr,val)=>{values.push(val);where.push(`${expr} ILIKE $${values.length}`)};
 // Campos da tabela pesquisam tanto a origem uMov quanto os valores enriquecidos
 // usados na tela (dbout_local). Sem isso a tabela mostra um bairro que nao e encontrado.
 const addLocal=(predicate)=>{where.push(predicate);localPredicates.push(predicate)};
 for(const [key,q] of Object.entries(filters)){
   const v='%'+q+'%';
   if(key==='ss'){
     values.push(v);addLocal(`l.loc_integrationid ILIKE $${values.length}`);
   }else if(key==='logradouro'){
     values.push(v);
     addLocal(`(l.loc_street ILIKE $${values.length} OR EXISTS (SELECT 1 FROM u45468.dbout_local dlf WHERE dlf.loc_id=l.loc_id AND dlf.loc_street ILIKE $${values.length}))`);
   }else if(key==='bairro'){
     values.push(v);
     addLocal(`(l.loc_neighborhood ILIKE $${values.length} OR EXISTS (SELECT 1 FROM u45468.dbout_local dlf WHERE dlf.loc_id=l.loc_id AND dlf.e_bairro ILIKE $${values.length}))`);
   }else if(key==='cidade'){
     values.push(v);
     addLocal(`(l.loc_city ILIKE $${values.length} OR EXISTS (SELECT 1 FROM u45468.dbout_local dlf WHERE dlf.loc_id=l.loc_id AND dlf.e_localidade ILIKE $${values.length}))`);
   }else if(key==='setor'){
     values.push(v);
     where.push(`EXISTS (SELECT 1 FROM u45468.dbout_local sx WHERE sx.loc_id=t.loc_id AND sx.e_setor ILIKE $${values.length})`);
   }else if(key==='servico'){
     values.push(v);
     where.push(`EXISTS (SELECT 1 FROM u45468.tasktype tt WHERE tt.tty_id=t.tty_id AND tt.tty_description ILIKE $${values.length})`);
   }else if(key==='equipe_executou'){
     values.push(v);
     where.push(`EXISTS (SELECT 1 FROM u45468.agent ag WHERE ag.age_id=t.age_id AND ag.age_name ILIKE $${values.length})`);
   }else if(key==='data_finalizacao'){
     values.push(v);
     where.push(`(TO_CHAR(d.tsk_realinitialdatehour,'DD/MM/YYYY HH24:MI') ILIKE $${values.length} OR TO_CHAR(d.tsk_realfinaldatehour,'DD/MM/YYYY HH24:MI') ILIKE $${values.length} OR TO_CHAR(d.tsk_lastexecutiondatehour,'DD/MM/YYYY HH24:MI') ILIKE $${values.length})`);
   }else if(key==='criado_em'&&tela!=='recepcao'){
     values.push(v);where.push(`TO_CHAR(d.tsk_realinitialdatehour,'DD/MM/YYYY HH24:MI') ILIKE $${values.length}`);
   }else add(allowed[key],v);
 }
 const macros=String(req.query.macro||'').split('\u001f').map(x=>x.trim()).filter(Boolean);
 const cidades=String(req.query.municipios||'').split('\u001f').map(x=>x.trim().toUpperCase()).filter(Boolean);
 const equipeSuperior=String(req.query.equipe||'').trim().slice(0,100);
 if(macros.length){values.push(macros);where.push(`EXISTS (SELECT 1 FROM u45468.tasktype tm WHERE tm.tty_id=t.tty_id AND TRIM(tm.tty_description)=ANY($${values.length}::text[]))`)}
 if(cidades.length){
   values.push(cidades);
   addLocal(`(UPPER(TRIM(l.loc_city))=ANY($${values.length}::text[]) OR EXISTS (SELECT 1 FROM u45468.dbout_local dc WHERE dc.loc_id=l.loc_id AND UPPER(TRIM(dc.e_localidade))=ANY($${values.length}::text[])))`);
 }
 if(equipeSuperior){
   values.push('%'+equipeSuperior+'%');
   where.push(`EXISTS (SELECT 1 FROM u45468.agent ae WHERE ae.age_id=t.age_id AND ae.age_name ILIKE $${values.length})`);
 }
 const inicio=String(req.query.inicio||''),fim=String(req.query.fim||'');
 let parametroDataInicial=0,parametroDataFinal=0;
 if(!filters.ss&&/^\d{4}-\d{2}-\d{2}$/.test(inicio)&&/^\d{4}-\d{2}-\d{2}$/.test(fim)){
   values.push(inicio,fim);parametroDataInicial=values.length-1;parametroDataFinal=values.length;
   const dateCol=tela==='recepcao'?'t.tsk_insertdatehour':'d.tsk_lastexecutiondatehour';
   where.push(`${dateCol} >= $${parametroDataInicial}::date AND ${dateCol} < ($${parametroDataFinal}::date + INTERVAL '1 day')`);
 }
 // Filtrar a tabela local primeiro reduz a quantidade de tarefas que precisam consultar dbout_task.
 // O status continua sendo aplicado antes da paginaÃ§Ã£o, preservando as abas.
 // Indice Supabase so pode antecipar buscas cujas colunas correspondem
 // fielmente ao valor exibido; bairro/cidade enriquecidos seguem direto ao uMov.
 const usarIndice=!!filters.logradouro&&!filters.bairro&&!filters.cidade&&!cidades.length;
 const idsIndice=usarIndice?await cpCandidatosEndereco({tela,filters,cidades:[],offset}):null;
 if(idsIndice){values.push(idsIndice);where.push(`t.tsk_id=ANY($${values.length}::bigint[])`)}
 const localFirst=localPredicates.length>0&&!idsIndice;
 // CORRECAO CP 2026-11-02: com filtro por local + periodo curto, filtre
 // primeiro o conjunto de tarefas do periodo. A CTE antiga materializava
 // praticamente toda a tabela local e podia ultrapassar 12 segundos ao
 // buscar por bairro/cidade/logradouro. O filtro permanece exato no uMov.
 const diasPeriodo=parametroDataInicial&&parametroDataFinal
   ?(Date.parse(fim+'T00:00:00Z')-Date.parse(inicio+'T00:00:00Z'))/86400000:NaN;
 const temFiltro=Object.keys(filters).length>0||macros.length>0||cidades.length>0||!!equipeSuperior;
 const periodoPrimeiro=!idsIndice&&temFiltro&&Number.isFinite(diasPeriodo)&&diasPeriodo>=0&&diasPeriodo<=45;
 const taskPredicates=where.filter(x=>!localPredicates.includes(x));
 const localCte=localFirst&&!periodoPrimeiro
   ?`WITH locais_filtrados AS MATERIALIZED (SELECT loc_id,loc_integrationid,loc_city,loc_neighborhood,loc_street,loc_streetnumber FROM u45468.local l WHERE ${localPredicates.join(' AND ')}) `:'';
 const periodoCte=periodoPrimeiro
   ?(tela==='recepcao'
     ?`WITH tarefas_periodo AS MATERIALIZED (SELECT tsk_id,loc_id,age_id,tty_id,tsk_insertdatehour FROM u45468.task WHERE tsk_insertdatehour >= $${parametroDataInicial}::date AND tsk_insertdatehour < ($${parametroDataFinal}::date + INTERVAL '1 day')) `
     :`WITH situacoes_periodo AS MATERIALIZED (SELECT tsk_id,tsk_situation,e_situacao,e_tag,tsk_lastexecutiondatehour,tsk_realinitialdatehour,tsk_realfinaldatehour FROM u45468.dbout_task WHERE tsk_lastexecutiondatehour >= $${parametroDataInicial}::date AND tsk_lastexecutiondatehour < ($${parametroDataFinal}::date + INTERVAL '1 day')) `)
   :'';
 const fromSql=periodoPrimeiro
   ?(tela==='recepcao'
      ?'FROM tarefas_periodo t JOIN u45468.dbout_task d ON d.tsk_id=t.tsk_id JOIN u45468.local l ON l.loc_id=t.loc_id'
      :'FROM situacoes_periodo d JOIN u45468.task t ON t.tsk_id=d.tsk_id JOIN u45468.local l ON l.loc_id=t.loc_id')
   :`FROM u45468.task t JOIN u45468.dbout_task d ON d.tsk_id=t.tsk_id JOIN ${localFirst?'locais_filtrados':'u45468.local'} l ON l.loc_id=t.loc_id`;
 const predicadosSql=periodoPrimeiro?where.join(' AND '):(localFirst?taskPredicates.join(' AND '):where.join(' AND '));
 const sql=`${periodoCte||localCte}SELECT t.tsk_id,t.loc_id,t.tsk_insertdatehour,d.tsk_situation AS situacao_campo,d.e_situacao AS status_integracao,l.loc_integrationid AS ss,l.loc_city AS cidade_base,l.loc_neighborhood AS bairro_base,l.loc_street AS logradouro_base,l.loc_streetnumber AS numero_base,t.age_id,t.tty_id ${fromSql} WHERE ${predicadosSql} ORDER BY ${tela==='recepcao'?'t.tsk_insertdatehour':'d.tsk_lastexecutiondatehour'} DESC NULLS LAST,t.tsk_id DESC LIMIT $${values.length+1} OFFSET $${values.length+2}`;
 const plano=periodoPrimeiro?'umov-periodo-primeiro-v3':(idsIndice?'supabase-candidates+umov-verified':'umov-cte-anterior');
 res.set('X-CP-Search-Plan',plano);
 const inicioBanco=Date.now();const r=await pool.query({text:sql,values:[...values,limit+1,offset],query_timeout:12000});
 const msBanco=Date.now()-inicioBanco;const inicioExtras=Date.now();
 const hasMore=r.rows.length>limit,items=r.rows.slice(0,limit);
 const [locals,tasks,agents,types]=await Promise.all([extrasLocal(items.map(x=>x.loc_id)),extrasTask(items.map(x=>x.tsk_id)),pool.query({text:'SELECT age_id,age_name FROM u45468.agent WHERE age_id=ANY($1::bigint[])',values:[items.map(x=>x.age_id).filter(Boolean)],query_timeout:5000}),pool.query({text:'SELECT tty_id,tty_description FROM u45468.tasktype WHERE tty_id=ANY($1::bigint[])',values:[items.map(x=>x.tty_id).filter(Boolean)],query_timeout:5000})]);
 const msExtras=Date.now()-inicioExtras;
 const agentMap=new Map(agents.rows.map(x=>[String(x.age_id),x.age_name]));const typeMap=new Map(types.rows.map(x=>[String(x.tty_id),x.tty_description]));
 const fmt=v=>v?performance.formatDate(v):'';
 const rows=items.map(x=>{const l=locals.get(String(x.loc_id))||{},t=tasks.get(String(x.tsk_id))||{};return{ss:x.ss||l.ss||'',tarefa:x.tsk_id,local:x.loc_id,cidade:l.cidade||x.cidade_base||'',bairro:l.bairro||x.bairro_base||'',setor:l.setor||'',logradouro:l.logradouro||x.logradouro_base||'',numero:l.numero||x.numero_base||'',servico:typeMap.get(String(x.tty_id))||'',tecnico:agentMap.get(String(x.age_id))||'',equipe_executou:agentMap.get(String(x.age_id))||'',tags:t.tags||'',situacao_campo:x.situacao_campo||'',status_integracao:x.status_integracao||'',tss_id:t.tss_id||'',hidrometro:l.hidrometro||'',referencia_localizacao:l.referencia_localizacao||'',informacao_solicitante:l.informacao_solicitante||'',esclarecimento_solicitante:l.esclarecimento_solicitante||'',servico_executado:l.informacao_bombeiro||l.servico_executado||'',materiais_bombeiro:campo(l,'e_material','e_materialusado')||'',inicio_atividade:fmt(t.inicio_atividade_raw),fim_atividade:fmt(t.fim_real_raw),fim_real:fmt(t.fim_real_raw),ultima_atividade:fmt(t.ultima_atividade_raw),data_finalizacao:fmt(t.ultima_atividade_raw),periodo_execucao:[fmt(t.inicio_atividade_raw),fmt(t.fim_real_raw||t.ultima_atividade_raw)].filter(Boolean).join(' â€“ '),criado_em:fmt(x.tsk_insertdatehour),link:hostRelatorioUmov()&&Number(t.tss_id)===50&&t.tsk_accesstoken?`https://${hostRelatorioUmov()}/CenterWeb/report/schedule/${x.tsk_id}/${t.tsk_accesstoken}`:''}});
 res.set('Server-Timing',`banco;dur=${msBanco},detalhes;dur=${msExtras}`);
 const dados={ok:true,rows,total:null,count:rows.length,limit,offset,hasMore,ms:Date.now()-inicioConsulta,tempos:{banco_ms:msBanco,detalhes_ms:msExtras}};
 if(CP_PESQUISA_CACHE.size>100)CP_PESQUISA_CACHE.clear();
 CP_PESQUISA_CACHE.set(chavePesquisa,{ts:Date.now(),plano,dados});
 res.set('X-Cache','MISS');res.json(dados);
 }catch(e){console.error('Pesquisa por coluna:',e);const timeout=/timeout|timed out|canceling statement/i.test(String(e.message||''));res.status(timeout?504:500).json({ok:false,error:e.message})}});
// Pesquisa independente por numero de SS, sem filtros de tela ou data.
// Restringe a busca na tabela local antes de acessar as tarefas.
app.get('/api/localizar-ss', async (req,res)=>{
 try {
  const termo=String(req.query.ss||'').trim().slice(0,40);
  if(termo.length<4)return res.json({ok:true,rows:[],message:'Digite pelo menos 4 caracteres.'});
  const exata=/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(termo);
  const sql=`WITH locais AS MATERIALIZED (
    SELECT loc_id,loc_integrationid,loc_city,loc_neighborhood,loc_street
    FROM u45468.local WHERE loc_integrationid = $1 LIMIT 30
  ) SELECT l.loc_integrationid AS ss,l.loc_city AS cidade,l.loc_neighborhood AS bairro,
     l.loc_street AS rua,l.loc_id,t.tsk_id AS tarefa,t.tsk_insertdatehour AS criado_em,a.age_name AS tecnico,tt.tty_description AS servico,d.tsk_situation AS situacao,
     d.e_situacao AS status_integracao
    FROM locais l JOIN u45468.task t ON t.loc_id=l.loc_id
    LEFT JOIN u45468.dbout_task d ON d.tsk_id=t.tsk_id
    LEFT JOIN u45468.agent a ON a.age_id=t.age_id
    LEFT JOIN u45468.tasktype tt ON tt.tty_id=t.tty_id
    ORDER BY t.tsk_id DESC LIMIT 30`;
  const query=exata?sql:sql.replace('loc_integrationid = $1','loc_integrationid ILIKE $1');
  const r=await pool.query({text:query,values:[exata?termo:termo+'%'],query_timeout:7000});
  const encontrados=r.rows;
  const [locaisExtras,tarefasExtras]=await Promise.all([
    extrasLocal(encontrados.map(x=>x.loc_id).filter(Boolean)),
    extrasTask(encontrados.map(x=>x.tarefa))
  ]);
  const fmt=v=>v?performance.formatDate(v):'';
  const rows=encontrados.map(x=>{
    const l=locaisExtras.get(String(x.loc_id))||{},t=tarefasExtras.get(String(x.tarefa))||{};
    return {ss:x.ss||'',tarefa:x.tarefa,local:x.loc_id,cidade:l.cidade||x.cidade||'',bairro:l.bairro||x.bairro||'',logradouro:l.logradouro||x.rua||'',numero:l.numero||'',setor:l.setor||'',servico:x.servico||'',tags:t.tags||'',situacao_campo:x.situacao||'',status_integracao:x.status_integracao||'',tecnico:x.tecnico||'',equipe_executou:t.equipe_executou||x.tecnico||'',tss_id:t.tss_id||'',link:hostRelatorioUmov()&&Number(t.tss_id)===50&&t.tsk_accesstoken?`https://${hostRelatorioUmov()}/CenterWeb/report/schedule/${x.tarefa}/${t.tsk_accesstoken}`:'',hidrometro:l.hidrometro||'',referencia_localizacao:l.referencia_localizacao||'',informacao_solicitante:l.informacao_solicitante||'',esclarecimento_solicitante:l.esclarecimento_solicitante||'',inicio_atividade:fmt(t.inicio_atividade_raw),fim_atividade:fmt(t.fim_real_raw),fim_real:fmt(t.fim_real_raw),ultima_atividade:fmt(t.ultima_atividade_raw),data_finalizacao:fmt(t.ultima_atividade_raw),periodo_execucao:[fmt(t.inicio_atividade_raw),fmt(t.fim_real_raw||t.ultima_atividade_raw)].filter(Boolean).join(' â€“ '),criado_em:fmt(x.criado_em)};
  });
  res.json({ok:true,rows});
 }catch(e){console.error('Localizar SS:',e);res.status(500).json({ok:false,error:'Falha ao consultar SS no banco: '+e.message})}
});
app.get('/api/health',async(req,res)=>{try{res.json({ok:true,...(await pool.query('SELECT current_database() banco,NOW() agora')).rows[0]})}catch(e){res.status(500).json({ok:false,error:e.message})}});
// Consulta rÃ¡pida: limita task primeiro e sÃ³ consulta dbout_local para atÃ© 100 SS.
// CGM_NOTAS_BAIXAR_TOTAL_REAL_V1 - contagem independente, somente leitura.
// Nao atrasa a listagem nem informa um total estimado como se fosse exato.
// CGM_TOTAL_V6: consulta auxiliar, isolada da listagem e dos comandos de escrita.
async function totalPendenciasV6(req,res){
 const cp=require('./cp-pesquisa-v6');
 let params;
 try{params=cp.parse({...req,query:{...req.query,tela:'baixar'},divisaoSS:req.divisaoSS});}
 catch(e){return res.status(e.status||400).json({ok:false,error:e.message});}
 if(!params.municipios.length)return res.status(403).json({ok:false,error:'Divisao sem municipios permitidos.'});
 const {limit,offset,...filtros}=params;
 const key='ss:total-v6:'+cacheScope()+':'+JSON.stringify(filtros);
 // Armazena inclusive falhas durante 60s, para evitar repeticao de consultas caras.
 const resultado=await cachedRead(key,60000,async()=>{
  let cliente,descartar=false;
  try{
   const ids=await cp.fieldIds(pool,emLote1()?'lote1':'principal');
   if(params.filters.tags&&!ids.tags.length)throw Error('Campo TAG nao localizado.');
   if(params.filters.setor&&!ids.setor.length)throw Error('Campo setor nao localizado.');
   const stmt=cp.countStatement(params,ids);
   if(emLote1()&&(!nomeBancoLote1||nomeBancoLote1===process.env.DB_NAME))throw Error('Banco Lote 1 nao isolado');
   const banco=emLote1()?poolLote1:poolPrincipal;
   cliente=await banco.connect();
   await cliente.query({text:'BEGIN READ ONLY',query_timeout:2000});
   await cliente.query({text:"SET LOCAL statement_timeout='5000ms'",query_timeout:2000});
   const text=emLote1()?stmt.text.replace(/\bu45468\./g,'"'+schemaLote1+'".'):stmt.text;
   const q=await cliente.query({text,values:stmt.values,query_timeout:6500});
   const total=Number(q.rows[0]?.total),ss_unicas=Number(q.rows[0]?.ss_unicas);
   if(!Number.isSafeInteger(total)||total<0||!Number.isSafeInteger(ss_unicas)||ss_unicas<0||ss_unicas>total)throw Error('Contagem invalida.');
   return {ok:true,total,ss_unicas,criterio:'mesmo-filtro-fisico-v6'};
  }catch(e){
   console.warn('[CGM] contagem notas para baixar V6:',e.code||'',e.message);
   return {ok:false,total:null,error:'Contagem da listagem temporariamente indisponivel.'};
  }finally{
   if(cliente){try{await cliente.query({text:'ROLLBACK',query_timeout:2000});}catch(e){descartar=true;}
   cliente.release(descartar);}
  }
 });
 return res.status(resultado.ok?200:503).json(resultado);
}
app.get('/api/recepcao-total-baixar',async(req,res)=>{
 res.set('Cache-Control','private, no-store');
 if(req.divisaoSS&&process.env.CP_PESQUISA_V6!=='false')return totalPendenciasV6(req,res);
 const ini=String(req.query.inicio||'').trim(),fim=String(req.query.fim||'').trim();
 if((ini&&!/^\d{4}-\d{2}-\d{2}$/.test(ini))||(fim&&!/^\d{4}-\d{2}-\d{2}$/.test(fim)))
  return res.status(400).json({ok:false,error:'Periodo invalido.'});
 const equipe=String(req.query.equipe||'').trim().slice(0,100);
 const macros=String(req.query.macro||'').split('\u001f').map(v=>v.trim()).filter(Boolean).slice(0,30);

 const cidades=(
  Array.isArray(req.divisaoSS?.cidades)
   ?req.divisaoSS.cidades
   :String(req.query.municipios||req.query.cidade||'')
     .split('\u001f')
 ).map(normalizarCidade).filter(Boolean).slice(0,30);
 const cacheKey='ss:contagem:baixar:'+String(req.divisaoSS?.codigo||'geral')+':'+JSON.stringify([ini,fim,equipe,macros,cidades]);

 const values=[];
 const param=v=>{values.push(v);return '$'+values.length};
 const where=["LOWER(TRIM(COALESCE(d.tsk_situation,'')))='retornada de campo'",
              "NULLIF(TRIM(COALESCE(d.e_situacao,'')),'') IS NULL",
              'd.tsk_lastexecutiondatehour IS NOT NULL'];
 if(ini||fim){
  const a=param(ini||fim),b=param(fim||ini);
  where.push(`d.tsk_lastexecutiondatehour >= ${a}::date AND d.tsk_lastexecutiondatehour < (${b}::date + INTERVAL '1 day')`);
 }
 try{
  const resultado=await cachedRead(cacheKey,60000,async()=>{
  if(equipe){
   const ag=await pool.query({text:'SELECT age_id FROM u45468.agent WHERE age_name ILIKE $1 OR CAST(age_id AS TEXT) ILIKE $1',values:['%'+equipe+'%'],query_timeout:3500});
   if(!ag.rows.length)return {ok:true,total:0};
   where.push(`t.age_id=ANY(${param(ag.rows.map(r=>String(r.age_id)))}::bigint[])`);
  }
  if(macros.length)where.push(`EXISTS(SELECT 1 FROM u45468.tasktype mt WHERE mt.tty_id=t.tty_id AND TRIM(mt.tty_description)=ANY(${param(macros)}::text[]))`);
  if(cidades.length)where.push(`EXISTS(SELECT 1 FROM u45468.local cl LEFT JOIN u45468.dbout_local dl ON dl.loc_id=cl.loc_id WHERE cl.loc_id=t.loc_id AND translate(UPPER(TRIM(COALESCE(NULLIF(TRIM(dl.e_localidade),''),cl.loc_city))),'ÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇ','AAAAEEEIIIOOOOUUUC')=ANY(${param(cidades)}::text[]))`);
  const sql=`SELECT COUNT(*)::bigint AS total FROM u45468.task t INNER JOIN u45468.dbout_task d ON d.tsk_id=t.tsk_id WHERE ${where.join(' AND ')}`;
  const banco=emLote1()?poolLote1:poolPrincipal;

  if(emLote1()&&nomeBancoLote1===process.env.DB_NAME)
   throw Error('Banco Lote 1 nao isolado');

  const cliente=await banco.connect();

  let descartar=false,q;

  try{
   await cliente.query({
    text:'BEGIN READ ONLY',query_timeout:2000
   });

   await cliente.query({
    text:"SET LOCAL statement_timeout='5000ms'",
    query_timeout:2000
   });

   const texto=emLote1()
    ?sql.replace(/\bu45468\./g,'"'+schemaLote1+'".')
    :sql;

   q=await cliente.query({
    text:texto,values,query_timeout:6500
   });

  }finally{
   try{
    await cliente.query({
     text:'ROLLBACK',query_timeout:2000
    });
   }catch(e){
    descartar=true;
   }

   cliente.release(descartar);
  }
  const total=Number(q.rows[0]?.total);
  if(!Number.isSafeInteger(total)||total<0)throw Error('Contagem invalida.');
  return {ok:true,total};
  });

  return res.json(resultado);
 }catch(e){console.warn('[CGM] contagem notas para baixar:',e.message);
  return res.status(503).json({ok:false,total:null,error:'Contagem exata temporariamente indisponivel.'});}
});


// CGM_HOME_PAGINA_PROTEGIDA
app.get('/home-stitch-original',(req,res)=>{
    res.set('Cache-Control','private, no-store');

    if(!siscomIndividual(req))
        return res.status(401).send('Login SISCOM obrigatorio');

    return res.sendFile(
        path.join(__dirname,'public','home-stitch-original.html')
    );
});


// CGM_HOME_INDICADORES_V24 — V25 transport through the existing authenticated gateway.
app.get('/api/home-indicadores-v24',async(req,res)=>{
 res.set('Cache-Control','private, no-store');
 if(!siscomIndividual(req))return res.status(401).json({error:'Login obrigatorio'});
 const c=req.divisaoSS;
 const cfg={ODVV:['O-DVV',270],ODCV:['O-DCV',271],ODLS:['O-DLS',272],ODVT:['O-DVT',355],ODLN:['O-DLN',356],ODCN:['O-DCN',357],ODNO:['O-DNO',360]};
 if(!c||!Object.hasOwn(cfg,c.codigo)||!Array.isArray(c.cidades))return res.status(403).json({error:'Divisao obrigatoria'});
 const norm=s=>String(s||'').normalize('NFD').replace(/\p{M}/gu,'').trim().toUpperCase();
 const allowed=c.cidades.map(norm),[div,ct]=cfg[c.codigo],a=String(req.query.inicio||''),b=String(req.query.fim||''),city=norm(req.query.municipio);
 if([a,b].some(x=>x&&!/^\d{4}-\d{2}-\d{2}$/.test(x))||(a&&b&&a>b))return res.status(400).json({error:'Periodo invalido'});
 if(city&&!allowed.includes(city))return res.status(403).json({error:'Localidade nao autorizada'});
 try{
  const base=String(process.env.CGM_GATEWAY_URL||'').replace(/\/$/,'');const secret=String(process.env.CGM_GATEWAY_SECRET||'');
  if(!/^https:\/\/(?:[a-z0-9-]+\.ngrok-free\.dev|cgm\.tail03048b\.ts\.net:10000)$/i.test(base)||! /^[a-f0-9]{64}$/.test(secret))throw Error('Gateway nao configurado');
  const url=new URL(base+'/v1/home-indicadores-v25/'+c.codigo.toLowerCase());url.search=new URLSearchParams({inicio:a,fim:b,municipio:city});
  const r=await fetch(url,{headers:{Authorization:'Bearer '+secret,'ngrok-skip-browser-warning':'true'},redirect:'error',signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error('Fonte indisponivel');const d=await r.json();
  if(d.divisao!==div||d.contrato!==ct||!Array.isArray(d.localidades)||d.localidades.some(x=>!allowed.includes(x))||!Array.isArray(d.municipios)||d.municipios.some(x=>!allowed.includes(x.nome)))throw Error('Escopo divergente');
  return res.json(d);
 }catch{return res.status(503).json({error:'Fonte adicional indisponivel'});}
});

// CGM_HOME_CACHE_ODVV

// CGM_INSTITUCIONAL_V42
app.get('/api/home-institucional',async(req,res)=>{
    res.set('Cache-Control','private, no-store');

    const user=siscomIndividual(req);

    if(!user){
        return res.status(401).json({
            error:'Sessao necessaria'
        });
    }

    if(!String(user.uid||'').trim() ||
       String(user.login||'').trim().toLowerCase()!=='dg99.cgm'){
        return res.status(403).json({
            error:'Acesso restrito'
        });
    }

    const url=String(
        process.env.CGM_GATEWAY_URL||''
    ).replace(/\/+$/,'');

    const token=String(
        process.env.CGM_GATEWAY_SECRET||''
    );

    if(!url || !token){
        return res.status(503).json({
            error:'Integracao indisponivel'
        });
    }

    try{
        const r=await fetch(
            url+'/v1/home-cache/institucional',
            {
                headers:{
                    Authorization:'Bearer '+token
                },
                signal:AbortSignal.timeout(5000)
            }
        );

        if(!r.ok) throw Error('Gateway indisponivel');

        const j=await r.json();

        if(j.versao!==1) throw Error('Cache invalido');

        return res.json(j);

    }catch(e){
        return res.status(503).json({
            error:'Indicadores indisponiveis'
        });
    }
});

app.get('/api/home-cache-odvv',async(req,res)=>{
    res.set('Cache-Control','private, no-store');

    if(!siscomIndividual(req))
        return res.status(401).json({
            error:'Login SISCOM obrigatorio'
        });

    const divisoes={
        odvv:'O-DVV',
        odcv:'O-DCV',
        odls:'O-DLS', odln:'O-DLN', odvt:'O-DVT', odno:'O-DNO', odcn:'O-DCN'
    };

    const slug=String(req.query.divisao||'')
        .toLowerCase().replace(/-/g,'');

    if(['odno','odcn'].includes(slug)){
        const user=siscomIndividual(req);

        if(String(user?.login||'').trim().toLowerCase()!=='dg99.cgm')
            return res.status(403).json({
                error:'Indicadores LOTE3 restritos durante homologacao'
            });
    }

    if(!Object.hasOwn(divisoes,slug))
        return res.status(403).json({
            error:'Divisao nao autorizada'
        });

    if(req.divisaoSS &&
       String(req.divisaoSS.codigo||'')
       .toLowerCase().replace(/-/g,'')!==slug)
        return res.status(403).json({
            error:'Divisao divergente'
        });

    try{
        const url=String(
            process.env.CGM_GATEWAY_URL||''
        ).replace(/\/$/,'');

        const secret=String(
            process.env.CGM_GATEWAY_SECRET||''
        );

        if(!/^https:\/\/(?:[a-z0-9-]+\.ngrok-free\.dev|cgm\.tail03048b\.ts\.net:10000)$/i.test(url) ||
           !/^[a-f0-9]{64}$/.test(secret))
            throw Error('Gateway nao configurado');

        const resposta=await fetch(
            url+'/v1/home-cache/'+slug,
            {
                headers:{
                    Authorization:'Bearer '+secret,
                    'ngrok-skip-browser-warning':'true'
                },
                redirect:'error',
                signal:AbortSignal.timeout(5000)
            }
        );

        if(!resposta.ok)
            return res.status(502).json({
                error:'Gateway HTTP '+resposta.status
            });

        const data=await resposta.json();

        if(data.divisao!==divisoes[slug])
            throw Error('Cache divergente');

        return res.json(data);

    }catch(e){
        return res.status(503).json({
            error:'Cache Linux indisponivel'
        });
    }
});


app.get('/api/recepcao',async(req,res)=>{try{
 const inicio=String(req.query.tela||'')==='baixar'?(req.query.inicio||''):(req.query.inicio||'2026-10-01'),fim=String(req.query.tela||'')==='baixar'?(req.query.fim||''):(req.query.fim||'2026-10-05'),limit=Math.min(Math.max(+req.query.limit||25,1),100),offset=Math.max(+req.query.offset||0,0),equipeBusca=String(req.query.equipe||'').trim(),macroBusca=String(req.query.macro||'').split('\u001f').map(x=>x.trim()).filter(Boolean),cidadeBusca=String(req.query.municipios||req.query.cidade||'').split('\u001f').map(x=>x.trim().toUpperCase()).filter(Boolean),consultaLimit=limit+1,telas=new Set(['campo','baixar','encerradas','tramitacao']),tela=telas.has(String(req.query.tela||''))?String(req.query.tela):'recepcao',key=`ss:${emLote1()?'lote1':'lote2'}:${req.divisaoSS?.codigo||'geral'}:${tela}:${inicio}:${fim}:${limit}:${offset}:${equipeBusca.toLowerCase()}:${macroBusca.join('|')}:${cidadeBusca.join('|')}`,hit=req.query._refresh?null:getCache(key,180000);if(hit){res.set('X-Cache','HIT');return res.json(hit)}const started=Date.now();
 const condicoes={campo:"LOWER(TRIM(COALESCE(d.tsk_situation,'')))='em campo'",baixar:"LOWER(TRIM(COALESCE(d.tsk_situation,'')))='retornada de campo' AND NULLIF(TRIM(COALESCE(d.e_situacao,'')),'') IS NULL AND d.tsk_lastexecutiondatehour IS NOT NULL",encerradas:"NULLIF(TRIM(COALESCE(d.e_situacao,'')),'') IS NOT NULL",tramitacao:"LOWER(TRIM(COALESCE(d.e_situacao,''))) LIKE 'baixad%'"};
 if(tela==='recepcao'){
  const pagina=await paginaRecepcaoRapida({inicio,fim,limit,offset,equipeBusca,macroBusca,cidadeBusca});
  const [locals,tasks]=await Promise.all([extrasLocal(pagina.rows.map(x=>x.loc_id)),extrasTask(pagina.rows.map(x=>x.tsk_id))]);
  const fmt=v=>v?performance.formatDate(v):'';
  const rows=pagina.rows.map(x=>{const l=locals.get(String(x.loc_id))||{},t=tasks.get(String(x.tsk_id))||{};return{ss:l.ss||'',cidade:l.cidade||'',bairro:l.bairro||'',setor:l.setor||'',logradouro:l.logradouro||'',numero:l.numero||'',referencia_localizacao:l.referencia_localizacao||'',localizacao:l.localizacao||'',servico:x.servico||'',tecnico:x.tecnico||'',equipe_executou:x.tecnico||'',tarefa:x.tsk_id,local:x.loc_id,tss_id:t.tss_id||'',link:(hostRelatorioUmov()&&Number(t.tss_id)===50&&t.tsk_accesstoken)?`https://${hostRelatorioUmov()}/CenterWeb/report/schedule/${x.tsk_id}/${encodeURIComponent(t.tsk_accesstoken)}`:'',situacao_campo:x.situacao_campo||'',tags:t.tags||'',status_integracao:x.status_integracao||l.status_integracao||'',hidrometro:l.hidrometro||'',servico_executado:'',informacao_bombeiro:'',informacao_solicitante:l.informacao_solicitante||'',esclarecimento_solicitante:l.esclarecimento_solicitante||'',inicio_atividade:'',fim_atividade:'',fim_real:'',ultima_atividade:'',data_finalizacao:'',periodo_execucao:'',criado_em:fmt(x.tsk_insertdatehour)}});
  const total=null; // PaginaÃ§Ã£o leve: sem COUNT(*) a cada pÃ¡gina.
  const data={ok:true,count:rows.length,total,hasMore:total===null?pagina.hasMore:offset+rows.length<total,offset,limit,ms:Date.now()-started,rows};setCache(key,data);res.set('X-Cache','MISS');return res.json(data);
 }
 // Resolve IDs da equipe antes da consulta principal, evitando subconsulta por SS.
 const equipesIds=equipeBusca?(await pool.query({text:'SELECT age_id FROM u45468.agent WHERE age_name ILIKE $1 OR CAST(age_id AS TEXT) ILIKE $1',values:['%'+equipeBusca+'%'],query_timeout:4000})).rows.map(x=>String(x.age_id)):[];
 if(equipeBusca&&!equipesIds.length){const vazio={ok:true,count:0,total:0,hasMore:false,offset,limit,ms:Date.now()-started,rows:[]};setCache(key,vazio);return res.json(vazio)}
 // SS_BAIXAR_SEM_FILTRO_DATA_V1
 const filtraPorUltimaAtividade=tela==='encerradas'||tela==='tramitacao';
 const proximoParametro=(tela==='baixar'?5:(filtraPorUltimaAtividade?5:3)),parametroEquipe=proximoParametro,parametroMacro=parametroEquipe+(equipeBusca?1:0),parametroCidade=parametroMacro+(macroBusca.length?1:0),equipeSql=equipeBusca?`AND t.age_id=ANY($${parametroEquipe}::bigint[])`:'',macroSql=macroBusca.length?`AND EXISTS (SELECT 1 FROM u45468.tasktype mt WHERE mt.tty_id=t.tty_id AND TRIM(mt.tty_description)=ANY($${parametroMacro}::text[]))`:'',cidadeSql=cidadeBusca.length?`AND EXISTS (SELECT 1 FROM u45468.local cl LEFT JOIN u45468.dbout_local dl ON dl.loc_id=cl.loc_id WHERE cl.loc_id=t.loc_id AND translate(UPPER(TRIM(COALESCE(NULLIF(TRIM(dl.e_localidade),''),cl.loc_city))),'ÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇ','AAAAEEEIIIOOOOUUUC')=ANY($${parametroCidade}::text[]))`:'';
 const sqlRecepcao=`WITH tarefas AS MATERIALIZED(SELECT t.tsk_id,t.loc_id,t.age_id,t.tty_id,t.tsk_insertdatehour,d.tsk_situation AS situacao_campo,d.e_situacao AS status_integracao FROM u45468.task t INNER JOIN u45468.dbout_task d ON d.tsk_id=t.tsk_id WHERE t.tsk_insertdatehour >= $1::date AND t.tsk_insertdatehour < ($2::date + INTERVAL '1 day') AND LOWER(TRIM(COALESCE(d.tsk_situation,'')))='pendente de envio para campo' ${equipeSql} ${macroSql} ${cidadeSql} ORDER BY t.tsk_insertdatehour DESC, t.tsk_id DESC LIMIT $3 OFFSET $4) SELECT t.tsk_id,t.loc_id,l.loc_integrationid AS ss,l.loc_city AS cidade_base,l.loc_neighborhood AS bairro_base,l.loc_street AS logradouro_base,l.loc_streetnumber AS numero_base,t.tsk_insertdatehour AS data_referencia,t.situacao_campo,t.status_integracao,a.age_name AS tecnico,tt.tty_description AS servico FROM tarefas t LEFT JOIN u45468.local l ON l.loc_id=t.loc_id LEFT JOIN u45468.agent a ON a.age_id=t.age_id LEFT JOIN u45468.tasktype tt ON tt.tty_id=t.tty_id ORDER BY data_referencia DESC,t.tsk_id DESC`;
 const sqlPorStatus='';
 // A tabela dbout_local Ã© enriquecida somente apÃ³s limitar a pÃ¡gina; juntÃ¡-la antes do LIMIT causava timeout.
 const limiteStatus=tela==='baixar'?'$3':(filtraPorUltimaAtividade?'$3':'$1'),
deslocamentoStatus=tela==='baixar'?'$4':(filtraPorUltimaAtividade?'$4':'$2'),
filtroDataStatus=tela==='baixar'
  ?"AND ($1::date IS NULL OR d.tsk_lastexecutiondatehour >= $1::date) AND ($2::date IS NULL OR d.tsk_lastexecutiondatehour < ($2::date + INTERVAL '1 day'))"
  :(filtraPorUltimaAtividade
    ?"AND d.tsk_lastexecutiondatehour >= $1::date AND d.tsk_lastexecutiondatehour < ($2::date + INTERVAL '1 day')"
    :'');

 // Consulta fisica exclusiva para Notas para Baixar - Global.
 const usarBaixarFisico=tela==='baixar'&&!emLote1()&&!emLote3();

 const cidadeBaixarFisico=cidadeBusca.length?`
   AND (
     COALESCE(x.id,'') IN (
       SELECT id FROM localidades WHERE escolhida
     )
     OR (
       COALESCE(x.id,'') NOT IN (
         SELECT id FROM localidades
       )
       AND translate(
         UPPER(TRIM(l.loc_city)),
         'ÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇ',
         'AAAAEEEIIIOOOOUUUC'
       )=ANY($${parametroCidade}::text[])
     )
   )`:'';

 const sqlBaixarFisico=`WITH localidades AS MATERIALIZED (
   SELECT cev_id::text AS id,
          ${cidadeBusca.length?`translate(
            UPPER(TRIM(cev_description)),
            'ÁÀÂÃÉÈÊÍÌÎÓÒÔÕÚÙÛÇ',
            'AAAAEEEIIIOOOOUUUC'
          )=ANY($${parametroCidade}::text[])`:'TRUE'} AS escolhida
   FROM u45468.customentityvalue
   WHERE cet_id=541779
     AND TRIM(cev_description)<>''
 ),
 situacoes AS MATERIALIZED (
   SELECT cev_id::text AS id
   FROM u45468.customentityvalue
   WHERE cet_id=541785
     AND TRIM(cev_description)<>''
 ),
 tarefas AS MATERIALIZED (
   SELECT t.tsk_id,t.loc_id,t.age_id,t.tty_id,
          t.tsk_insertdatehour,
          t.tsk_lastexecutiondatehour,
          t.tsk_situation AS situacao_campo
   FROM u45468.task t
   JOIN u45468.local l ON l.loc_id=t.loc_id
   LEFT JOIN LATERAL (
     SELECT v.cfv_internalvalue AS id
     FROM u45468.customfieldvalue v
     WHERE v.cfv_registerid=t.loc_id
       AND v.cfd_id='1629721'
     LIMIT 1
   ) x ON true
   WHERE t.tsk_situation='Retornada de Campo'
     AND t.tsk_lastexecutiondatehour >=
         COALESCE($1::date,'-infinity'::timestamp)
     AND t.tsk_lastexecutiondatehour <
         COALESCE($2::date+INTERVAL '1 day',
                  'infinity'::timestamp)
     AND NOT EXISTS (
       SELECT 1
       FROM u45468.customfieldvalue s
       WHERE s.cfv_registerid=t.tsk_id
         AND s.cfd_id='1629734'
         AND s.cfv_internalvalue IN (
           SELECT id FROM situacoes
         )
     )
     ${equipeSql}
     ${macroSql}
     ${cidadeBaixarFisico}
   ORDER BY t.tsk_lastexecutiondatehour DESC,
            t.tsk_id DESC
   LIMIT $3 OFFSET $4
 )
 SELECT t.tsk_id,t.loc_id,
        l.loc_integrationid AS ss,
        l.loc_city AS cidade_base,
        l.loc_neighborhood AS bairro_base,
        l.loc_street AS logradouro_base,
        l.loc_streetnumber AS numero_base,
        t.tsk_insertdatehour AS data_referencia,
        t.situacao_campo,
        NULL::text AS status_integracao,
        a.age_name AS tecnico,
        tt.tty_description AS servico
 FROM tarefas t
 LEFT JOIN u45468.local l ON l.loc_id=t.loc_id
 LEFT JOIN u45468.agent a ON a.age_id=t.age_id
 LEFT JOIN u45468.tasktype tt ON tt.tty_id=t.tty_id
 ORDER BY t.tsk_lastexecutiondatehour DESC,t.tsk_id DESC`;

 const sqlPorStatusRapido=['WITH tarefas AS MATERIALIZED(SELECT t.tsk_id,t.loc_id,t.age_id,t.tty_id,t.tsk_insertdatehour,d.tsk_lastexecutiondatehour,d.tsk_situation AS situacao_campo,d.e_situacao AS status_integracao','FROM u45468.task t INNER JOIN u45468.dbout_task d ON d.tsk_id=t.tsk_id','WHERE '+condicoes[tela],filtroDataStatus,equipeSql,macroSql,cidadeSql,'ORDER BY d.tsk_lastexecutiondatehour DESC NULLS LAST,t.tsk_id DESC','LIMIT '+limiteStatus+' OFFSET '+deslocamentoStatus+')','SELECT t.tsk_id,t.loc_id,l.loc_integrationid AS ss,l.loc_city AS cidade_base,l.loc_neighborhood AS bairro_base,l.loc_street AS logradouro_base,l.loc_streetnumber AS numero_base,t.tsk_insertdatehour AS data_referencia,t.situacao_campo,t.status_integracao,a.age_name AS tecnico,tt.tty_description AS servico','FROM tarefas t LEFT JOIN u45468.local l ON l.loc_id=t.loc_id LEFT JOIN u45468.agent a ON a.age_id=t.age_id LEFT JOIN u45468.tasktype tt ON tt.tty_id=t.tty_id','ORDER BY t.tsk_lastexecutiondatehour DESC NULLS LAST,t.tsk_id DESC'].join(' ');
 const valoresExtras=[...(equipeBusca?[equipesIds]:[]),...(macroBusca.length?[macroBusca]:[]),...(cidadeBusca.length?[cidadeBusca]:[])];
 const valoresStatus=(tela==='baixar'?[/^\d{4}-\d{2}-\d{2}$/.test(inicio)?inicio:(/^\d{4}-\d{2}-\d{2}$/.test(fim)?fim:null),/^\d{4}-\d{2}-\d{2}$/.test(fim)?fim:(/^\d{4}-\d{2}-\d{2}$/.test(inicio)?inicio:null),consultaLimit,offset]:(filtraPorUltimaAtividade?[inicio,fim,consultaLimit,offset]:[consultaLimit,offset])).concat(valoresExtras);
 const valoresRecepcao=[inicio,fim,consultaLimit,offset].concat(valoresExtras);
 const tBanco=Date.now();const base=await pool.query({text:tela==='recepcao'?sqlRecepcao:(usarBaixarFisico?sqlBaixarFisico:sqlPorStatusRapido),values:tela==='recepcao'?valoresRecepcao:valoresStatus,query_timeout:9000});const msBanco=Date.now()-tBanco;const tExtras=Date.now();
 const registrosPagina=base.rows.slice(0,limit);
 const [locals,tasks]=await Promise.all([extrasLocal(registrosPagina.map(x=>x.loc_id)),extrasTask(registrosPagina.map(x=>x.tsk_id))]);
 const msExtras=Date.now()-tExtras;
 const rows=registrosPagina.map(x=>{const l=locals.get(String(x.loc_id))||{},t=tasks.get(String(x.tsk_id))||{},fmt=v=>v?performance.formatDate(v):'';const dataFinalizacao=fmt(t.ultima_atividade_raw);return{ss:x.ss||'',cidade:l.cidade||x.cidade_base||'',bairro:l.bairro||x.bairro_base||'',setor:l.setor||'',logradouro:l.logradouro||x.logradouro_base||'',numero:l.numero||x.numero_base||'',referencia_localizacao:l.referencia_localizacao||'',localizacao:l.localizacao||'',servico:x.servico||'',tecnico:x.tecnico||'',equipe_executou:t.equipe_executou||x.tecnico||'',tarefa:x.tsk_id,local:x.loc_id,tss_id:t.tss_id||'',link:(hostRelatorioUmov()&&Number(t.tss_id)===50&&t.tsk_accesstoken)?`https://${hostRelatorioUmov()}/CenterWeb/report/schedule/${x.tsk_id}/${t.tsk_accesstoken}`:'',situacao_campo:x.situacao_campo||t.situacao_campo||'',tags:t.tags||'',status_integracao:tela==='baixar'?(x.status_integracao||''):(x.status_integracao||l.status_integracao||t.status_integracao||''),hidrometro:l.hidrometro||'',servico_executado:l.informacao_bombeiro||l.servico_executado||campo(l,'e_informacaoexecucao','e_informacaoexecucaocampo','e_retornoexecucao','e_servicoexecutado','e_servicoexecutadoequipe')||campo(t,'e_informacaoexecucaosiscom','e_informacaoexecucao','e_informacaoexecucaocampo','e_retornoexecucao','e_servicoexecutado','e_servicoexecutadoequipe')||'',materiais_bombeiro:campo(l,'e_materialusado','e_material','e_materiais','e_materialutilizado','e_materiaisutilizados','e_materiaislancados')||campo(t,'e_materialusado','e_material','e_materiais','e_materialutilizado','e_materiaisutilizados','e_materiaislancados')||'',informacao_solicitante:l.informacao_solicitante||'',esclarecimento_solicitante:l.esclarecimento_solicitante||'',inicio_atividade:fmt(t.inicio_atividade_raw),fim_atividade:fmt(t.fim_real_raw),fim_real:fmt(t.fim_real_raw),ultima_atividade:dataFinalizacao,data_finalizacao:dataFinalizacao,periodo_execucao:[fmt(t.inicio_atividade_raw),fmt(t.fim_real_raw||t.ultima_atividade_raw)].filter(Boolean).join(" â€“ "),criado_em:fmt(x.data_referencia)}});
 const total=null; // PaginaÃ§Ã£o leve: sem varredura para contar todas as SS.
 const data={ok:true,count:rows.length,total,hasMore:total===null?base.rows.length>limit:offset+rows.length<total,offset,limit,ms:Date.now()-started,rows,tempos:{banco_ms:msBanco,detalhes_ms:msExtras}};setCache(key,data);res.set('X-Cache','MISS');res.set('Server-Timing',`banco;dur=${msBanco},detalhes;dur=${msExtras}`);res.json(data);
}catch(e){console.error('RecepÃ§Ã£o:',e);res.status(500).json({ok:false,error:e.message})}});

// CGM - catalogos processados no Linux.
async function catalogoLinux(req,res,next){
 if(process.env.VERCEL!=='1' || OIDC_ENABLED)return next();

 const secret=process.env.CGM_GATEWAY_SECRET||'';
 if(!/^[a-f0-9]{64}$/.test(secret))return next();

 const equipe=req.path==='/api/equipes';
 const rota=equipe
   ? (emLote1()?'lote1/equipes':'equipes')
   : 'macros';

 if(!equipe && emLote1())return next();

 const url=new URL(
   '/v1/ss-read/'+rota,
   'https://cgm.tail03048b.ts.net:10000'
 );

 if(equipe){
   const q=String(req.query.q||'').trim();
   if(q.length>120)return next();
   if(q)url.searchParams.set('q',q);
 }

 try{
   const r=await fetch(url,{
     headers:{Authorization:'Bearer '+secret},
     redirect:'error',
     signal:AbortSignal.timeout(4500)
   });
   if(!r.ok)return next();

   const data=await r.json();
   if(data.ok!==true || !Array.isArray(data.rows))return next();

   res.set('Cache-Control','no-store');
   res.set('X-CGM-Backend','linux');
   return res.json(data);
 }catch{
   return next();
 }
}

app.get('/api/macros',catalogoLinux,async(req,res)=>{try{
 const rows=await cachedRead('macros',300000,async()=> (await pool.query({text:`SELECT DISTINCT TRIM(tty_description) AS macro FROM u45468.tasktype WHERE tty_description IS NOT NULL AND TRIM(tty_description)<>'' ORDER BY 1`,query_timeout:6000})).rows);
 res.json({ok:true,rows});
}catch(e){res.status(500).json({ok:false,error:e.message})}});
app.get('/api/cidades',async(req,res)=>{try{
 const rows=await cachedRead('cidades',300000,async()=> (await pool.query({text:`SELECT DISTINCT TRIM(e_localidade) AS cidade FROM u45468.dbout_local WHERE e_localidade IS NOT NULL AND TRIM(e_localidade)<>'' ORDER BY 1`,query_timeout:6000})).rows);
 res.json({ok:true,rows});
}catch(e){res.status(500).json({ok:false,error:e.message})}});
app.get('/api/equipes',catalogoLinux,async(req,res)=>{try{
 const q=String(req.query.q||'').trim();
 const rows=await cachedRead('eq:'+q.toLowerCase(),60000,async()=>{
  const values=[],where=['age_name IS NOT NULL',"TRIM(age_name)<>''"];
  if(q){values.push('%'+q+'%');where.push('(age_name ILIKE $1 OR CAST(age_id AS TEXT) ILIKE $1)')}
  return (await pool.query({text:`SELECT DISTINCT age_id AS id,age_name AS nome FROM u45468.agent WHERE ${where.join(' AND ')} ORDER BY age_name LIMIT 80`,values,query_timeout:6000})).rows;
 });res.json({ok:true,rows});
}catch(e){res.status(500).json({ok:false,error:e.message})}});

// Envio de SS para equipe: grava no uMov, nunca apenas na interface.
app.post('/api/enviar-equipe',async(req,res)=>{
 try{
  const tarefas=[...new Set((Array.isArray(req.body?.tarefas)?req.body.tarefas:[]).map(Number))];
  const agente=Number(req.body?.agente);
  if(!tarefas.length||tarefas.length>100||tarefas.some(x=>!Number.isSafeInteger(x)||x<=0)||!Number.isSafeInteger(agente)||agente<=0)return res.status(400).json({ok:false,error:'Selecione uma equipe vÃ¡lida e atÃ© 100 SS.'});
  if(req.divisaoSS){
   const permitidas=new Set(req.divisaoSS.cidades.map(normalizarCidade));

   const [tarefasDb,agenteDb]=await Promise.all([
    pool.query({
     text:`SELECT t.tsk_id,l.loc_city AS cidade
           FROM u45468.task t
           JOIN u45468.local l ON l.loc_id=t.loc_id
           WHERE t.tsk_id=ANY($1::bigint[])`,
     values:[tarefas],
     query_timeout:7000
    }),
    pool.query({
     text:`SELECT age_id FROM u45468.agent
           WHERE age_id=$1 LIMIT 1`,
     values:[agente],
     query_timeout:5000
    })
   ]);

   if(!agenteDb.rows.length){
    return res.status(400).json({
     ok:false,
     error:'Equipe nao localizada no banco desta divisao.'
    });
   }

   const idsValidos=new Set(
    tarefasDb.rows
     .filter(x=>permitidas.has(normalizarCidade(x.cidade)))
     .map(x=>String(x.tsk_id))
   );

   if(idsValidos.size!==tarefas.length ||
      tarefas.some(id=>!idsValidos.has(String(id)))){
    return res.status(403).json({
     ok:false,
     error:'Uma ou mais SS nao pertencem a esta divisao. Nenhuma tarefa foi enviada.'
    });
   }
  }
  // A atribuiÃ§Ã£o do agente foi confirmada em uma requisiÃ§Ã£o real do VilaBoa.
  // ID de situaÃ§Ã£o Ã© opcional: nunca inventar um valor.
  const situacaoId=String(process.env.UMOV_EM_CAMPO_SITUATION_ID||'').trim();
  if(situacaoId&&!/^[0-9]+$/.test(situacaoId))return res.status(400).json({ok:false,error:'UMOV_EM_CAMPO_SITUATION_ID deve ser numÃ©rico quando configurado.'});
  // Sem consulta SQL bloqueante: a API uMov valida o agente na gravaÃ§Ã£o.
  // Envia ate 5 SS simultaneamente. Nao faz consulta SQL por SS apos o POST:
  // a confirmacao de situacao ocorre na sincronizacao normal do uMov.
  // CGM_PROTECAO_DESPACHO_RETROCESSO_V5

  let protecao;

  try{

   protecao=await cgmGatewayRetrocessoV5(req,{
    acao:'validar_despacho',
    tarefas:tarefas.map(String)
   });

  }catch(e){

   return res.status(503).json({
    ok:false,
    error:'Nao foi possivel validar a liberacao para campo. Nenhuma SS foi enviada.'
   });
  }

  if(protecao.permitido!==true){

   return res.status(409).json({
    ok:false,
    error:'Existem SS recuperadas aguardando regularizacao no SISCOM.',
    bloqueadas:protecao.bloqueadas||[]
   });
  }

  const resultados=[];
  const situacaoXml=situacaoId?`<situation><id>${xmlEscape(situacaoId)}</id></situation>`:'';
  for(let i=0;i<tarefas.length;i+=5){
   const lote=await Promise.all(tarefas.slice(i,i+5).map(async tarefa=>{
    try{
     await postUmovXml('schedule',tarefa,`<schedule><agent><id>${agente}</id></agent>${situacaoXml}</schedule>`);
     return {tarefa,ok:true,confirmado:false,situacaoAtual:null,situacaoSolicitada:!!situacaoId,aviso:'Equipe atribuida pela API uMov. A situacao Em Campo depende de sincronizacao.'};
    }catch(e){return {tarefa,ok:false,error:e.message}}
   }));
   resultados.push(...lote);
  }
  for(const k of [...cache.keys()])if(k.startsWith('ss:'))cache.delete(k);
  res.json({ok:resultados.every(x=>x.ok),equipe:String(agente),resultados,avisos:'A atribuiÃ§Ã£o e a mudanÃ§a de situaÃ§Ã£o sÃ£o operaÃ§Ãµes distintas. Somente confirmado=true comprova Em Campo no banco.'});
 }catch(e){res.status(500).json({ok:false,error:e.message})}
});

// Marca notas retornadas de campo no uMov. A chave fica exclusivamente nas
// variÃ¡veis da Vercel; ela nunca Ã© entregue ao navegador.
const integrationStatuses=new Set(['Baixada','Rejeitada','Duplicada']);
const xmlEscape=value=>String(value).replace(/[<>&'\"]/g,char=>({'<':'&lt;','>':'&gt;','&':'&amp;',"'":'&apos;','"':'&quot;'}[char]));
// A API XML do uMov recebe o alternativeIdentifier da opÃ§Ã£o cadastrada no
// campo de lista "situacao". O rÃ³tulo mostrado no painel pode ser diferente.
const hostRelatorioUmov=()=>{
 if(emLote3()){
   const host=String(
     process.env.UMOV_REPORT_HOST_LOTE3||''
   ).trim().toLowerCase();

   return /^[a-z0-9-]+\.umov\.me$/.test(host)
     ?host:'';
 }

 return emLote1()
   ?String(process.env.UMOV_REPORT_HOST_LOTE1||'').trim().toLowerCase()
   :'consglobalmetropole.umov.me';
};
const identificadorSituacao=status=>String(process.env[`UMOV_STATUS_${status.toUpperCase()}`]||(status==='Baixada'?'Baixada no Siscom':status)).trim();


// CGM_CANCELAMENTO_SITE_V4
async function cgmEnfileirarCancelamentoV4(req,item,origem){
 const identidade=cgmAuditIdentidade(req);

 const divisao=String(
  req.divisaoSS?.codigo||
  loteContext.getStore()?.divisao||''
 ).toUpperCase();

 const ambiente=emLote1()?'LOTE1':'GLOBAL';

 const url=String(process.env.CGM_GATEWAY_URL||'');
 const secret=String(process.env.CGM_GATEWAY_SECRET||'');

 if(!identidade.login)
  throw Error('Identidade individual obrigatoria');

 if(!['ODVV','ODCV','ODLS','ODVT','ODLN'].includes(divisao))
  throw Error('Divisao obrigatoria para cancelamento');

 if(!/^https:\/\/(?:[a-z0-9-]+\.ngrok-free\.dev|cgm\.tail03048b\.ts\.net:10000)\/?$/i.test(url)||
    !/^[a-f0-9]{64}$/.test(secret))
  throw Error('Gateway de cancelamento indisponivel');

 const resposta=await fetch(
  url.replace(/\/$/,'')+'/v1/umov-cancelamento-v4',
  {
   method:'POST',
   headers:{
    Authorization:'Bearer '+secret,
    'Content-Type':'application/json',
    'ngrok-skip-browser-warning':'true'
   },
   redirect:'error',
   signal:AbortSignal.timeout(6000),
   body:JSON.stringify({
    ambiente,
    divisao,
    tarefa:String(item.tarefa),
    ss:String(item.ss),
    login:identidade.login,
    nome:identidade.nome||'',
    origem
   })
  }
 );

 if(!resposta.ok)
  throw Error('Fila cancelamento HTTP '+resposta.status);

 const r=await resposta.json();

 if(!r.ok)
  throw Error('Cancelamento nao registrado');

 return r;
}

async function cgmSolicitarCancelamentoV4(req,item,origem){
 try{
  const r=await cgmEnfileirarCancelamentoV4(
   req,item,origem
  );

  return {
   cancelamento_registrado:true,
   cancelamento_status:r.status
  };

 }catch(e){
  console.error(
   '[CGM_CANCELAMENTO_V4]',
   String(item.tarefa),
   e.message
  );

  return {
   cancelamento_registrado:false,
   cancelamento_status:'FALHA_FILA'
  };
 }
}

function cgmAuditIdentidade(req){
 if(!req)return {};
 const s=siscomIndividual(req);
 if(s?.login)return {login:String(s.login),nome:String(s.name||'')};
 // OIDC only if the signed cookie really supplies an individual login/email.
 const o=ready()?verified(cookies(req)[OIDC_COOKIE]):null;
 return o&&(o.login||o.preferred_username||o.email)?{login:String(o.login||o.preferred_username||o.email),nome:String(o.name||'')}:{};
}

async function cgmAuditSnapshot(tarefa){
 const r=await pool.query({
    text:`SELECT
        l.loc_integrationid AS ss,
        t.age_id::text AS equipe,
        t.tsk_situation AS situacao_campo,
        CASE WHEN d.tsk_id IS NULL THEN NULL
             ELSE COALESCE(
                 TRIM(d.e_situacao::text),''
             )
        END AS situacao
        FROM u45468.task t
        JOIN u45468.local l
            ON l.loc_id=t.loc_id
        LEFT JOIN u45468.dbout_task d
            ON d.tsk_id=t.tsk_id
        WHERE t.tsk_id=$1
        LIMIT 1`,
    values:[tarefa],
    query_timeout:3000
 });

 const x=r.rows[0];

 return x?{
    ss:x.ss,
    anterior:{
        equipe:x.equipe,
        situacao_campo:x.situacao_campo,
        situacao:x.situacao
    }
 }:null;
}

async function postUmovXml(resource,id,xml,agentEdit=null){
 const token=emLote3()
  ?cgmLote3.token()
  :String(emLote1()?process.env.UMOV_API_TOKEN_LOTE1||'':process.env.UMOV_API_TOKEN||'').trim();
 const base=String(emLote3()
  ?process.env.UMOV_API_BASE_URL_LOTE3||'https://api.umov.me/CenterWeb/api'
  :(emLote1()?process.env.UMOV_API_BASE_URL_LOTE1||'https://api.umov.me/CenterWeb/api':process.env.UMOV_API_BASE_URL||'https://api.umov.me/CenterWeb/api')).replace(/\/$/,'');
 if(!token)throw new Error('IntegraÃ§Ã£o uMov nÃ£o configurada. Cadastre '+(emLote1()?'UMOV_API_TOKEN_LOTE1':'UMOV_API_TOKEN')+' na Vercel.');
 const response=await cgmUmovAudit.chamada(fetch,`${base}/${encodeURIComponent(token)}/${resource}/${encodeURIComponent(id)}.xml`,{
  method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:'data='+encodeURIComponent(xml),signal:AbortSignal.timeout(12000)
 },{resource,id,xml:xml,lote:emLote3()?'LOTE3':(emLote1()?'LOTE1':'PRINCIPAL'),identidade:cgmAuditIdentidade,snapshot:cgmAuditSnapshot,agentEdit});
 if(!response.ok){
  const texto=(await response.text()).replace(/\s+/g,' ').trim();
  const detalhe=texto?`: ${texto.slice(0,240)}`:'';
  throw new Error(`uMov respondeu ${response.status}${detalhe}`);
 }
 if(agentEdit)return response.text();
}
const normalizaCampo=v=>String(v||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
const textoXml=v=>String(v||'').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1').replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&#39;/g,"'").replace(/&quot;/g,'"').replace(/\s+/g,' ').trim();
async function getUmovXml(resource,id){
 const token=emLote3()
  ?cgmLote3.token()
  :String(emLote1()?process.env.UMOV_API_TOKEN_LOTE1||'':process.env.UMOV_API_TOKEN||'').trim();
 const base=String(emLote3()
  ?process.env.UMOV_API_BASE_URL_LOTE3||'https://api.umov.me/CenterWeb/api'
  :(emLote1()?process.env.UMOV_API_BASE_URL_LOTE1||'https://api.umov.me/CenterWeb/api':process.env.UMOV_API_BASE_URL||'https://api.umov.me/CenterWeb/api')).replace(/\/$/,'');
 if(!token)throw new Error('IntegraÃ§Ã£o uMov nÃ£o configurada. Cadastre '+(emLote1()?'UMOV_API_TOKEN_LOTE1':'UMOV_API_TOKEN')+' na Vercel.');
 const response=await cgmUmovAudit.chamada(fetch,`${base}/${encodeURIComponent(token)}/${resource}/${encodeURIComponent(id)}.xml`,{signal:AbortSignal.timeout(12000)},{resource,id,xml:null,lote:emLote3()?'LOTE3':(emLote1()?'LOTE1':'PRINCIPAL'),identidade:cgmAuditIdentidade,snapshot:cgmAuditSnapshot});
 const xml=await response.text();
 if(!response.ok)throw new Error(`uMov respondeu ${response.status}: ${xml.replace(/\s+/g,' ').trim().slice(0,240)}`);
 return xml;
}
// CGM_DUPLICAR_SS_UMOV_V1: cria nova programacao via API, sem modificar original.

require('./umov-duplicar-ss-cgm-v1').register({app,pool,emLote1,normalizarCidade,getUmovXml,postUmovXml,cache,gatewayAuthorized,gatewayCanWrite,siscomSameOrigin});
// Consulta o historico real do formulario de execucao; identifica a chave da tarefa
// pelo catalogo para nao assumir nomes de colunas entre versoes do uMov.
const historicosExecucao=[
 'dbout_history_1650496_at_execucaoservico',
 'dbout_history_1714185_at_execucaoservico',
 'dbout_history_at_execucaoservicoeteeta'
];
async function retornoHistorico(tarefa){
 const key='retorno:db:'+(emLote1()?'lote1:':'principal:')+tarefa,hit=getCache(key,60000);if(hit)return hit;
 const saida={servico_executado:'',materiais_bombeiro:'',pavimentacao:''};
 for(const tabela of historicosExecucao){
  try{
   const meta=await cachedRead('schema:'+tabela,300000,()=>pool.query({text:`SELECT column_name FROM information_schema.columns WHERE table_schema=$1 AND table_name=$2`,values:[emLote1()?schemaLote1:'u45468',tabela],query_timeout:4000}));
   const nomes=new Set(meta.rows.map(r=>r.column_name));
   const chave=['tsk_id','task_id','tsk_id_task','hts_tsk_id'].find(n=>nomes.has(n));
   if(!chave){console.warn('Historico sem chave de tarefa conhecida:',tabela);continue}
   const campos=['e_cp_servicoexecutado','e_cp_material','e_cp_pavimentacao'];
   const selecionados=campos.filter(n=>nomes.has(n));if(!selecionados.length)continue;
   const ordenacao=['hts_id','htr_id','his_id','id'].find(n=>nomes.has(n));
   const preenchidos=selecionados.map(n=>`NULLIF(BTRIM("${n}"::text),'') IS NOT NULL`).join(' OR ');
    const sql=`SELECT ${selecionados.map(n=>'"'+n+'"').join(',')} FROM ${emLote1()?schemaLote1:"u45468"}."${tabela}" WHERE "${chave}"=$1 AND (${preenchidos}) ${ordenacao?'ORDER BY "'+ordenacao+'" DESC':''} LIMIT 30`;
   const resultado=await pool.query({text:sql,values:[tarefa],query_timeout:6000});
   for(const r of resultado.rows){
    if(!saida.servico_executado&&r.e_cp_servicoexecutado?.trim())saida.servico_executado=r.e_cp_servicoexecutado;
    if(!saida.materiais_bombeiro&&r.e_cp_material?.trim())saida.materiais_bombeiro=r.e_cp_material;
    if(!saida.pavimentacao&&r.e_cp_pavimentacao?.trim())saida.pavimentacao=r.e_cp_pavimentacao;
   }
  }catch(err){console.warn('Consulta de retorno:',tabela,err.message)}
 }
 return setCache(key,saida);
}
// RelatÃ³rio gerado a partir dos dados da SS exibidos na aba Para Baixar.
// PDF autÃ´nomo, sem serviÃ§os externos ou dependÃªncias adicionais.
function relatorioPdf(dados){
 const clean=v=>String(v??'').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,2500);
 const rows=[
  ['RELATORIO AUTOMATICO DE SERVICO',''],
  ['SS',dados.ss],['Tarefa',dados.tarefa],['Abertura',dados.criado_em],
  ['Cidade',dados.cidade],['Bairro',dados.bairro],['Endereco',[dados.logradouro,dados.numero].filter(Boolean).join(', ')],
  ['Setor',dados.setor],['Macro / Servico',dados.servico],['Equipe',dados.equipe],
  ['Tag',dados.tags],['Situacao',dados.situacao],['Referencia',dados.referencia],
  ['Hidrometro',dados.hidrometro],['Inicio da atividade',dados.inicio],['Fim da atividade',dados.fim],
  ['SERVICO EXECUTADO',dados.servico_executado],['MATERIAIS UTILIZADOS',dados.materiais],
  ['PAVIMENTACAO',dados.pavimentacao],['INFORMACOES DO SOLICITANTE',dados.informacao_solicitante],
  ['ESCLARECIMENTOS',dados.esclarecimento]
 ];
 // Helvetica WinAnsi; replace glyphs unsupported by this base font.
 const win=v=>clean(v).replace(/[\u2013\u2014]/g,'-').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/[^\u0020-\u007e\u00a0-\u00ff]/g,'?');
 const escape=v=>win(v).replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)');
 const wrap=(v,max=92)=>{const words=win(v||'Nao informado').split(/\s+/);const out=[];let line='';for(const word of words){if(word.length>max){if(line){out.push(line);line=''}for(let k=0;k<word.length;k+=max)out.push(word.slice(k,k+max));continue}if((line+' '+word).trim().length>max){out.push(line);line=word}else line=(line+' '+word).trim()}if(line)out.push(line);return out.length?out:['Nao informado']};
 const pages=[];let commands=[],y=790;
 const add=(str,bold=false,size=10)=>{if(y<65){pages.push(commands.join('\n'));commands=[];y=790}commands.push(`BT /${bold?'F2':'F1'} ${size} Tf 44 ${y} Td (${escape(str)}) Tj ET`);y-=size+6};
 add('RELATORIO DE EXECUCAO - SS DE CAMPO',true,16);add('Gerado em '+new Date().toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}),false,9);y-=12;
 for(const [label,value] of rows.slice(1)){add(label+':',true,10);for(const line of wrap(value))add('   '+line,false,10);y-=5}
 add('Documento gerado a partir dos dados consultados no sistema SS de Campo.',false,8);
 pages.push(commands.join('\n'));
 const objects=[null];const put=body=>(objects.push(body),objects.length-1);
 const font=put('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
 const bold=put('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
 const pagesId=put('');const pageIds=[];
 for(const content of pages){const b=Buffer.from(content,'latin1');const streamId=put({stream:b});pageIds.push(put(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${font} 0 R /F2 ${bold} 0 R >> >> /Contents ${streamId} 0 R >>`))}
 objects[pagesId]=`<< /Type /Pages /Kids [${pageIds.map(x=>x+' 0 R').join(' ')}] /Count ${pageIds.length} >>`;
 const root=put(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);
 const buffers=[Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n','latin1')];const offsets=[0];let length=buffers[0].length;
 for(let i=1;i<objects.length;i++){offsets[i]=length;const o=objects[i];const header=Buffer.from(`${i} 0 obj\n`);let body;
 if(typeof o==='string')body=Buffer.from(o+'\nendobj\n','latin1');else body=Buffer.concat([Buffer.from(`<< /Length ${o.stream.length} >>\nstream\n`),o.stream,Buffer.from('\nendstream\nendobj\n')]);
 buffers.push(header,body);length+=header.length+body.length}
 const xref=length;let trailer=`xref\n0 ${objects.length}\n0000000000 65535 f \n`;
 for(let i=1;i<objects.length;i++)trailer+=String(offsets[i]).padStart(10,'0')+' 00000 n \n';
 trailer+=`trailer\n<< /Size ${objects.length} /Root ${root} 0 R >>\nstartxref\n${xref}\n%%EOF`;
 buffers.push(Buffer.from(trailer));return Buffer.concat(buffers);
}
async function gerarPdfOriginalUmov(link){
 let browser;
 try{
  const url=new URL(link);
  if(url.protocol!=='https:'||url.hostname!==hostRelatorioUmov()||!/^\/CenterWeb\/report\/schedule\/\d+\/[a-zA-Z0-9._~-]+\/?$/.test(url.pathname)||url.search||url.hash)throw Error('URL do relatÃ³rio uMov invÃ¡lida');
  const chromium=require('@sparticuz/chromium'),puppeteer=require('puppeteer-core');
  browser=await puppeteer.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true,defaultViewport:{width:1280,height:960,deviceScaleFactor:1}});
  const page=await browser.newPage();await page.setExtraHTTPHeaders({'Accept-Language':'pt-BR,pt;q=0.9'});
  await page.goto(link,{waitUntil:'domcontentloaded',timeout:30000});
  await page.evaluate(async()=>{await Promise.race([Promise.all(Array.from(document.images).map(img=>img.complete?Promise.resolve():new Promise(resolve=>{img.addEventListener('load',resolve,{once:true});img.addEventListener('error',resolve,{once:true})}))),new Promise(resolve=>setTimeout(resolve,14000))])});
  await page.emulateMediaType('print');
  return Buffer.from(await page.pdf({format:'A4',printBackground:true,preferCSSPageSize:true,margin:{top:'8mm',bottom:'8mm',left:'8mm',right:'8mm'}}));
 }finally{if(browser)await browser.close().catch(()=>{})}
}

// GLOBAL_SS_RELATORIO_AGRUPADO_V10_BEGIN
// V11: consulta localizada por SS; evita ordenar todas as tarefas do banco.
// Operacao exclusivamente de leitura. Nenhum dado e gravado no SISCOM ou uMov.
app.get('/api/relatorios-agrupados',async(req,res)=>{
 res.set('Cache-Control','no-store');
 const ss=String(req.query.ss||'').trim();
 const m=/^(\d{2}\/\d{2}-\d{6})-(\d{2})$/.exec(ss);
 if(!m)return res.status(400).json({ok:false,code:'SS_INVALIDA',error:'Selecione uma SS valida, incluindo a sequencia.'});
 const base=m[1];
 try{
  // Materializar primeiro os locais evita varrer e ordenar tarefas de outras SS.
  // LATERAL limita as tarefas pesquisadas por local, preservando a mais recente
  // com relatorio valido; o limite protege a API contra consultas sem fim.
  const r=await pool.query({
   text:`WITH locais AS MATERIALIZED (
     SELECT loc_id,loc_integrationid FROM u45468.local
     WHERE loc_integrationid LIKE $1
       AND loc_integrationid <= $2
     ORDER BY loc_integrationid,loc_id DESC LIMIT 201
    )
    SELECT l.loc_integrationid AS ss,t.tsk_id AS tarefa,
           d.tss_id,d.tsk_accesstoken
    FROM locais l
    LEFT JOIN LATERAL (
      SELECT tsk_id FROM u45468.task
      WHERE loc_id=l.loc_id ORDER BY tsk_id DESC LIMIT 40
    ) t ON TRUE
    LEFT JOIN u45468.dbout_task d ON d.tsk_id=t.tsk_id AND d.tss_id=50
    ORDER BY l.loc_integrationid,t.tsk_id DESC LIMIT 8040`,
   values:[base+'-%',ss],query_timeout:18000
  });
  // Preserva todos os relatorios concluÃ­dos de cada sequencia (nao so um por SS).
  const porSS=new Map();
  const tarefasIncluidas=new Set();
  const prefix=base+'-';
  const host=hostRelatorioUmov();
  for(const row of r.rows){
   const numero=String(row.ss||'').trim();
   if(!numero.startsWith(prefix)||!/^[0-9]{2}$/.test(numero.slice(prefix.length))||numero.length!==prefix.length+2)continue;
   if(!porSS.has(numero))porSS.set(numero,[]);
   const tarefa=Number(row.tarefa);
   const token=String(row.tsk_accesstoken||'').trim();
   const chave=numero+':'+tarefa;
   if(Number(row.tss_id)!==50||!Number.isSafeInteger(tarefa)||tarefa<=0||
      !/^[a-zA-Z0-9._~-]+$/.test(token)||!host||tarefasIncluidas.has(chave))continue;
   tarefasIncluidas.add(chave);
   porSS.get(numero).push({ss:numero,disponivel:true,tarefa,
    link:'https://'+host+'/CenterWeb/report/schedule/'+tarefa+'/'+token});
  }
  const sequencias=[...porSS.entries()]
    .sort((a,b)=>Number(a[0].slice(-2))-Number(b[0].slice(-2)))
    .flatMap(([numero,relatorios])=>relatorios.length?
      relatorios.sort((a,b)=>a.tarefa-b.tarefa):
      [{ss:numero,disponivel:false,tarefa:null,link:null}]);
  if(sequencias.length>200||r.rows.length>=8040)return res.status(413).json({ok:false,code:'LIMITE_CONSULTA',error:'Consulta excedeu o limite de seguranca. Entre em contato para ajustar o agrupamento desta SS.'});
  res.json({ok:true,base,consultada:ss,sequencias,total:sequencias.length,disponiveis:sequencias.filter(x=>x.disponivel).length,
   aviso:!sequencias.length?'Nenhum relatorio localizado para esta SS e suas sequencias anteriores. Confira se esta no lote correto.':!host?'Host dos relatorios uMov nao configurado para este lote.':null});
 }catch(e){
  const code=String(e.code||'');
  console.error('Consulta agrupada uMov (codigo/etapa):',code||'SEM_CODIGO','consulta sequencias');
  const erros={
   '42501':['PERMISSAO_BANCO','Usuario do PostgreSQL sem permissao para consultar as tabelas uMov deste lote.'],
   '42P01':['TABELA_AUSENTE','Tabela do uMov nao encontrada no schema configurado.'],
   '42703':['COLUNA_AUSENTE','Estrutura do banco uMov diferente da esperada.'],
   '57014':['TEMPO_ESGOTADO','A consulta demorou mais que o limite do banco.'],
   'ECONNREFUSED':['BANCO_INACESSIVEL','Conexao ao banco uMov recusada.'],
   'ETIMEDOUT':['BANCO_INACESSIVEL','Tempo de conexao ao banco uMov esgotado.'],
   '28P01':['LOGIN_BANCO','Credenciais de acesso ao banco uMov rejeitadas.'],
   '3D000':['BANCO_AUSENTE','Banco uMov configurado nao existe.']
  };
  const [tipo,mensagem]=erros[code]||['CONSULTA_FALHOU','Falha ao consultar as sequencias no banco uMov. Verifique os logs do servidor.'];
  res.status(502).json({ok:false,code:tipo,etapa:'consulta_sequencias',error:mensagem});
 }
});
const { consultarMateriais } = require('./umov-materiais');

    // CGM_UMOV_SEQUENCIAS_FOTOS_V1
    app.get('/api/umov/sequencias-fotos', async (req, res) => {
      if (!siscomIndividual(req)) return res.status(401).json({ok:false,error:'Login SISCOM necessario.'});
      res.set('Cache-Control', 'no-store');

      try {
        const ss = String(req.query.ss || '').trim();

        if (!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(ss)) {
          return res.status(400).json({
            ok: false,
            error: 'Numero de SS invalido.'
          });
        }

        const { consultarSequenciasFotos } = require('./umov-materiais');
        const inicioConsulta = Date.now();
        const sequencias = await consultarSequenciasFotos(pool, ss, String(req.query.todas||'')==='1');
        res.setHeader('Server-Timing', 'anteriores;dur=' + (Date.now() - inicioConsulta));

        return res.json({
          ok: true,
          numero_ss: ss,
          total: sequencias.length,
          sequencias
        });
      } catch (error) {
        const codigoBanco = String(error.code || '');
        console.error('[CGM FOTOS ANTERIORES]', codigoBanco || error.name, String(error.message || '').slice(0,200));
        const mensagemBanco = codigoBanco === '57014'
          ? 'Consulta de sequencias uMov excedeu o tempo limite.'
          : codigoBanco === '42P01'
          ? 'Tabela de sequencias uMov indisponivel.'
          : codigoBanco === '42501'
          ? 'Sem permissao de leitura no PostgreSQL uMov.'
          : 'Falha ao consultar sequencias anteriores no uMov.';

        return res.status(502).json({
          ok: false,
          code: codigoBanco || 'FALHA_CONSULTA', error: mensagemBanco
        });
      }
    });
// CGM_TRAM_MATERIAIS_V7
app.get('/api/umov/materiais', async (req, res) => {
  if(!siscomIndividual(req))
    return res.status(401).json({
      ok:false,error:'Login SISCOM obrigatorio.'
    });
  res.set('Cache-Control', 'no-store');

  try {
    const ss = String(req.query.ss || '').trim();

    if (!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(ss)) {
      return res.status(400).json({
        ok: false,
        error: 'Numero de SS invalido.'
      });
    }

    const materiais = await consultarMateriais(pool, ss, String(req.query.todas||'')==='1');

    return res.json({
      ok: true,
      numero_ss: ss,
      total: materiais.length,
      materiais
    });

  } catch (error) {
    console.error('Consulta materiais uMov:', error.code || error.message);

    return res.status(502).json({
      ok: false,
      error: 'Falha ao consultar materiais no uMov.'
    });
  }
});

// GLOBAL_SS_RELATORIO_AGRUPADO_V10_END

// Converte a prÃ³pria pÃ¡gina original do relatÃ³rio uMov, inclusive imagens, em PDF.
// NÃ£o usa os campos resumidos da SS: renderiza o HTML original no Chromium.
async function validarPdfDivisao(req,res,next){
 if(!req.divisaoSS)return next();

 const tarefa=Number(req.body?.tarefa);
 const ss=String(req.body?.ss||'').trim();

 if(!Number.isSafeInteger(tarefa)||tarefa<=0||
    !/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(ss)){
  return res.status(400).json({
   ok:false,error:'SS ou tarefa invalida.'
  });
 }

 try{
  const schema=req.divisaoSS.lote1?'u46915':'u45468';

  const q=await pool.query({
   text:`SELECT l.loc_city AS cidade,
                l.loc_integrationid AS ss
         FROM ${schema}.task t
         JOIN ${schema}.local l ON l.loc_id=t.loc_id
         WHERE t.tsk_id=$1 LIMIT 1`,
   values:[tarefa],
   query_timeout:6000
  });

  const registro=q.rows[0];
  const cidades=req.divisaoSS.cidades.map(normalizarCidade);

  if(!registro ||
     String(registro.ss||'').trim()!==ss ||
     !cidades.includes(normalizarCidade(registro.cidade))){
   return res.status(403).json({
    ok:false,error:'SS nao pertence a esta divisao.'
   });
  }

  if(req.path==='/api/relatorio-original-pdf'){
   let url;
   try{url=new URL(String(req.body?.link||''))}
   catch(e){
    return res.status(400).json({
     ok:false,error:'Link do relatorio invalido.'
    });
   }

   const m=url.pathname.match(
    /^\/CenterWeb\/report\/schedule\/([0-9]+)\/[a-zA-Z0-9._~-]+\/?$/
   );

   if(!m || Number(m[1])!==tarefa){
    return res.status(403).json({
     ok:false,error:'Relatorio nao corresponde a tarefa.'
    });
   }
  }

  return next();
 }catch(e){
  console.error('[PDF DIVISAO]',e.message);
  return res.status(503).json({
   ok:false,error:'Falha ao validar o relatorio.'
  });
 }
}
app.post('/api/relatorio-original-pdf',validarPdfDivisao,async(req,res)=>{
 let browser;
 try{
  const link=String(req.body?.link||'');
  const url=new URL(link);
  if(url.protocol!=='https:'||url.hostname!==hostRelatorioUmov()||
    !/^\/CenterWeb\/report\/schedule\/\d+\/[a-zA-Z0-9._~-]+\/?$/.test(url.pathname)||url.search||url.hash){
    return res.status(400).json({ok:false,error:'EndereÃ§o do relatÃ³rio uMov invÃ¡lido.'});
  }
  const chromium=require('@sparticuz/chromium');
  const puppeteer=require('puppeteer-core');
  browser=await puppeteer.launch({
    args:chromium.args,executablePath:await chromium.executablePath(),
    headless:true,defaultViewport:{width:1280,height:960,deviceScaleFactor:1}
  });
  const page=await browser.newPage();
  await page.setExtraHTTPHeaders({'Accept-Language':'pt-BR,pt;q=0.9'});
  await page.goto(link,{waitUntil:'domcontentloaded',timeout:30000});
  // Aguarda imagens do relatÃ³rio original antes da impressÃ£o.
  await page.evaluate(async()=>{
    const imgs=Array.from(document.images);
    await Promise.race([Promise.all(imgs.map(img=>img.complete?Promise.resolve():new Promise(resolve=>{
      img.addEventListener('load',resolve,{once:true});img.addEventListener('error',resolve,{once:true});
    }))),new Promise(resolve=>setTimeout(resolve,14000))]);
  });
  await page.emulateMediaType('print');
  const pdf=await page.pdf({format:'A4',printBackground:true,preferCSSPageSize:true,
    margin:{top:'8mm',bottom:'8mm',left:'8mm',right:'8mm'}});
  res.setHeader('Content-Type','application/pdf');
  res.setHeader('Content-Disposition',`attachment; filename="relatorio_original_${String(req.body?.ss||'ss').replace(/[^a-zA-Z0-9_-]/g,'_')}.pdf"`);
  res.setHeader('Cache-Control','no-store');res.send(Buffer.from(pdf));
 }catch(e){
  console.error('PDF original uMov:',e.message);
  if(!res.headersSent)res.status(502).json({ok:false,error:'NÃ£o foi possÃ­vel converter o relatÃ³rio original. Verifique se o link abre normalmente e se a funÃ§Ã£o possui Chromium disponÃ­vel.'});
 }finally{if(browser)await browser.close().catch(()=>{});}
});
app.post('/api/relatorio-pdf',validarPdfDivisao,(req,res)=>{
 try{
  const d=req.body||{};if(!d.ss||!Number.isSafeInteger(Number(d.tarefa))||Number(d.tarefa)<=0)return res.status(400).json({ok:false,error:'SS invalida para o relatorio.'});
  const pdf=relatorioPdf(d);
  res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition',`attachment; filename="relatorio_ss_${String(d.ss).replace(/[^a-zA-Z0-9_-]/g,'_')}.pdf"`);
  res.setHeader('Cache-Control','no-store');res.send(pdf);
 }catch(e){res.status(500).json({ok:false,error:'Falha ao gerar relatorio PDF.'})}
});
app.get('/api/retorno-equipe/:tarefa',async(req,res)=>{try{
 const tarefa=Number(req.params.tarefa);if(!Number.isSafeInteger(tarefa)||tarefa<=0)return res.status(400).json({ok:false,error:'Tarefa invalida.'});
 if(req.divisaoSS){
 const schema=req.divisaoSS.lote1?'u46915':'u45468';
 const verificacao=await pool.query({
  text:`SELECT l.loc_city AS cidade FROM ${schema}.task t JOIN ${schema}.local l ON l.loc_id=t.loc_id WHERE t.tsk_id=$1 LIMIT 1`,
  values:[tarefa],
  query_timeout:4000
 });
 const normalizar=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();
 const cidade=normalizar(verificacao.rows[0]?.cidade);
 const permitidas=req.divisaoSS.cidades.map(normalizar);
 if(!cidade||!permitidas.includes(cidade)){
  return res.status(403).json({ok:false,error:'Tarefa nao pertence a esta divisao.'});
 }
}
const dados=await retornoHistorico(tarefa);
 // O banco e a fonte principal. API opcional apenas quando faltarem campos.
 if(!dados.servico_executado||!dados.materiais_bombeiro||!dados.pavimentacao){
  try{
   const xml=await getUmovXml('schedule',tarefa);
   const bloco=(xml.match(/<customFields\b[^>]*>([\s\S]*?)<\/customFields>/i)||[])[1]||xml;
   const campos={};let match;const re=/<([A-Za-z][\w.-]*)\b[^>]*>([\s\S]*?)<\/\1>/g;
   while((match=re.exec(bloco))){const valor=textoXml(match[2]);if(valor)campos[normalizaCampo(match[1])]=valor}
   const obter=(...nomes)=>nomes.map(normalizaCampo).map(nome=>campos[nome]||Object.entries(campos).find(([chave])=>chave.includes(nome))?.[1]).find(Boolean)||'';
   dados.servico_executado ||=obter('cp_servicoexecutado','servicoexecutado');
   dados.materiais_bombeiro ||=obter('cp_material','materialusado','materiais');
   dados.pavimentacao ||=obter('cp_pavimentacao','pavimentacao');
  }catch(err){console.warn('API uMov complementar:',err.message)}
 }
 res.json({ok:true,...dados});
}catch(error){res.status(500).json({ok:false,error:error.message})}});
const urlProgramacao=()=>emLote1()?String(process.env.PROGRAMACAO_API_URL_LOTE1||'').trim():String(process.env.PROGRAMACAO_API_URL||'https://vilaboa.net.br/vila_velha_programacao/server.php');
async function programacaoFetch(query='',form=null){
 const programacaoUrl=urlProgramacao();
 if(!programacaoUrl)throw Error('Configure PROGRAMACAO_API_URL_LOTE1 antes de consultar ou gravar itens do Lote 1.');
 const sep=programacaoUrl.includes('?')?'&':'?';
 const response=await fetch(programacaoUrl+(query?sep+query:''),{method:form?'POST':'GET',headers:form?{'Content-Type':'application/x-www-form-urlencoded; charset=UTF-8','X-Requested-With':'XMLHttpRequest'}:{'Accept':'application/json'},body:form?new URLSearchParams(form).toString():undefined,signal:AbortSignal.timeout(20000)});
 const texto=await response.text();let dados;try{dados=JSON.parse(texto)}catch{throw new Error(`Servidor de itens respondeu ${response.status}.`)}
 if(!response.ok)throw new Error(dados?.message||dados?.error||`Servidor de itens respondeu ${response.status}.`);
 return dados;
}
// CGM_CATALOGO_POSTGRES_V638
app.get('/api/materiais',async(req,res)=>{
 try{
  const chave=emLote1()
    ?'programacao:materiais:lote1'
    :(emLote3()?'postgres:materiais:lote3:v638':'postgres:materiais:lote2:v638');

  const hit=getCache(chave,300000);

  if(hit)return res.json({ok:true,rows:hit});

  let rows;

  if(emLote1()){
   rows=await programacaoFetch('materiais=1');
  }else{
   const resultado=await pool.query({
    text:`
     SELECT
       cev_id AS id,
       'postgres' AS origem_catalogo,
       cev_description AS nome,
       cev_integrationid AS ni,
       e_unidade AS unidade,
       e_valorunit AS valor_unitario,
       e_valorunit AS valor,
       e_valorunit AS valorunit,
       e_valorunit AS preco,
       e_valorunit AS preco_unitario
     FROM u45468.dbout_customentity_mc_cadastroni
     WHERE cev_active='1'
       AND e_visivel='1'
       AND NULLIF(BTRIM(cev_description),'') IS NOT NULL
     ORDER BY cev_description
    `,
    values:[],
    query_timeout:10000
   });

   rows=resultado.rows;
  }

  if(!Array.isArray(rows)){
   throw Error('Catalogo de materiais invalido.');
  }

  setCache(chave,rows);

  res.json({ok:true,rows});

 }catch(error){
  res.status(502).json({
   ok:false,
   error:error.message
  });
 }
});

// CGM_TRAM_NI_CADASTRO_V9B
function cgmCodigoMaterialV9B(v){
 const m=/^["']?([0-9]+(?:\.[0-9]+)*)\s*[-–—]\s*(.+)$/u.exec(String(v??'').trim());
 return m?m[1]:null;
}
function cgmCruzarNiV9B(rows,cadastro,indisponivel=false){
 const grupos=new Map();
 for(const c of cadastro){
  const codigo=cgmCodigoMaterialV9B(c.cev_description);
  if(!codigo)continue;
  if(!grupos.has(codigo))grupos.set(codigo,[]);
  grupos.get(codigo).push(c);
 }
 return rows.map(row=>{
  const codigo=cgmCodigoMaterialV9B(row.material??row.nome);
  const candidatos=grupos.get(codigo)||[];
  const nis=[...new Set(candidatos.map(c=>String(c.cev_integrationid??'').trim()).filter(n=>/^\d{10}$/.test(n)))];
  const todosValidos=candidatos.every(c=>/^\d{10}$/.test(String(c.cev_integrationid??'').trim()));
  const confirmado=nis.length===1&&todosValidos;
  const precos=[...new Set(candidatos.map(c=>String(c.e_valorunit??'').trim()).filter(v=>/^\d+(?:\.\d+)?$/.test(v)).map(Number))];
  const todosPrecos=candidatos.every(c=>/^\d+(?:\.\d+)?$/.test(String(c.e_valorunit??'').trim()));
  return {...row,ni_siscom:confirmado?nis[0]:null,
   ni_status:indisponivel?'INDISPONIVEL':confirmado?'OK':nis.length>1||candidatos.length?'AMBIGUO':'NAO_LOCALIZADO',
   ni_valor_unitario:confirmado&&todosPrecos&&precos.length===1?precos[0]:null};
 });
}
async function cgmEnriquecerNiV9B(rows,pool){
 const codigos=[...new Set(rows.map(x=>cgmCodigoMaterialV9B(x.material??x.nome)).filter(Boolean))];
 if(!codigos.length)return cgmCruzarNiV9B(rows,[]);
 if(codigos.length>200)return cgmCruzarNiV9B(rows,[],true);
 try{
  const q=await pool.query({text:"SELECT cev_description, cev_integrationid, e_valorunit FROM u45468.dbout_customentity_mc_cadastroni WHERE substring(btrim(cev_description) from '^([0-9]+([.][0-9]+)*)[[:space:]]*[-–—]')=ANY($1::text[]) LIMIT 5001",values:[codigos],query_timeout:12000});
  if(q.rows.length>=5001)throw Error('Catalogo excedeu limite seguro');
  return cgmCruzarNiV9B(rows,q.rows);
 }catch(e){console.error('Consulta NI uMov:',e.code||e.name);return cgmCruzarNiV9B(rows,[],true);}
}

app.get('/api/itens',async(req,res)=>{
 try{
  const ss=String(req.query.ss||'').trim();
  if(!ss)return res.status(400).json({ok:false,error:'Informe a SS.'});
  const incluirNi=String(req.query.incluirNi||'')==='1';
  if(incluirNi){
   res.set('Cache-Control','no-store');
   if(!siscomIndividual(req))return res.status(401).json({ok:false,error:'Login SISCOM obrigatorio.'});
   if(!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(ss))return res.status(400).json({ok:false,error:'SS invalida.'});
  }
  // CGM_MATERIAIS_POSTGRES_V631
  let dados;
  if(emLote1()){
    dados=await programacaoFetch(
      'itens=1&ss='+encodeURIComponent(ss)
    );
  }else{
    if(!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(ss)){
      return res.status(400).json({
        ok:false,
        error:'SS invalida.'
      });
    }

    const resultado=await pool.query({
      text:`
        SELECT
          id,
          numeross,
          material,
          unid AS unidade,
          quantidade,
          valortotal AS valor_total
        FROM public.materialss
        WHERE numeross=$1
        ORDER BY id
      `,
      values:[ss],
      query_timeout:8000
    });

    dados=resultado.rows;
  }
  if(incluirNi&&!Array.isArray(dados))throw Error('Resposta de itens invalida');
  const rows=Array.isArray(dados)?dados:[];
  res.json({ok:true,rows:incluirNi?await cgmEnriquecerNiV9B(rows,pool):rows});
 }catch(error){res.status(502).json({ok:false,error:error.message});}
});
async function cgmSalvarMateriaisV03(req,res,lote){
 if(emLote3() || req.divisaoSS?.lote3 ||
    ['ODNO','ODCN'].includes(
      String(req.divisaoSS?.codigo||'')
        .toUpperCase().replace(/-/g,'')
    )){
  return res.status(403).json({
   ok:false,
   error:'Gravacao direta do Lote 3 nao autorizada nesta rota.'
  });
 }


 res.set('Cache-Control','no-store');

 const usuario=siscomIndividual(req);

 if(!usuario || !individualWriteAllowed(usuario)){
  return res.status(403).json({
   ok:false,error:'Usuario sem permissao de gravacao.'
  });
 }

 if(!siscomSameOrigin(req)){
  return res.status(403).json({
   ok:false,error:'Origem nao autorizada.'
  });
 }

 const config=req.divisaoSS;

 if(!config || config.lote1 || emLote1() ||
    !Array.isArray(config.cidades) ||
    !config.cidades.length){
  return res.status(403).json({
   ok:false,error:'Acesse pela divisao correspondente.'
  });
 }

 const ss=String(req.body?.ss||'').trim();

 if(!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(ss)){
  return res.status(400).json({
   ok:false,error:'Numero da SS invalido.'
  });
 }

 const itens=lote?req.body?.itens:[req.body];

 if(!Array.isArray(itens) ||
    !itens.length || itens.length>100){
  return res.status(400).json({
   ok:false,error:'Lista de materiais invalida.'
  });
 }

 const erro=(status,message)=>{
  const e=new Error(message);
  e.status=status;
  return e;
 };

 let db;
 let confirmado=false;

 try{

  db=await poolPrincipal.connect();

  await db.query('BEGIN');

  await db.query(
   "SET LOCAL statement_timeout='15s'"
  );

  await db.query(
   "SET LOCAL lock_timeout='5s'"
  );

  // Serializar gravacoes desta SS pelo Saniflow.
  await db.query(`
   SELECT pg_advisory_xact_lock(
    hashtext('cgm-materialss'),
    hashtext($1::text)
   )
  `,[ss]);

  // Validar novamente a divisao dentro da transacao.
  const cidades=await db.query(`
   SELECT DISTINCT l.loc_city AS cidade
   FROM u45468.task t
   JOIN u45468.local l ON l.loc_id=t.loc_id
   WHERE l.loc_integrationid=$1::text
  `,[ss]);

  const permitidas=config.cidades.map(normalizarCidade);

  if(!cidades.rowCount ||
     cidades.rows.some(x=>
      !permitidas.includes(
       normalizarCidade(x.cidade||'')
      )
     )){
   throw erro(403,'SS nao pertence a esta divisao.');
  }

  const resultados=[];

  for(let index=0;index<itens.length;index++){

   const item=itens[index];

   const material=String(
    item?.material??''
   ).trim();

   const quantidade=String(
    item?.quantidade??''
   ).trim();

   if(!/^\d{1,20}$/.test(material) ||
      !/^\d{1,8}(?:\.\d{1,4})?$/.test(quantidade) ||
      Number(quantidade)<=0){
    throw erro(400,'Material ou quantidade invalida.');
   }

   const cadastro=await db.query(`
    SELECT
     cev_description AS descricao,
     e_unidade AS unidade,
     e_valorunit AS valor
    FROM u45468.dbout_customentity_mc_cadastroni
    WHERE cev_id::text=$1::text
      AND cev_active='1'
      AND e_visivel='1'
   `,[material]);

   if(cadastro.rowCount!==1){
    throw erro(400,'Material indisponivel no catalogo.');
   }

   const m=cadastro.rows[0];

   if(!m.descricao || m.descricao.length>150 ||
      !m.unidade || m.unidade.length>20 ||
      !/^\d+(?:\.\d+)?$/.test(String(m.valor)) ||
      Number(m.valor)<=0){
    throw erro(400,'Cadastro de material invalido.');
   }

   if(item.unidade &&
      String(item.unidade).trim()!==m.unidade.trim()){
    throw erro(409,'Unidade divergente do catalogo.');
   }

   const valores=[
    ss,
    m.descricao,
    m.unidade,
    quantidade,
    m.valor
   ];

   // Bloquear repeticao identica para conferencia.
   const existente=await db.query(`
    SELECT id
    FROM public.materialss
    WHERE numeross=$1::varchar
      AND material=$2::varchar
      AND unid=$3::varchar
      AND quantidade=$4::numeric
      AND valortotal=ROUND(
       $4::numeric*$5::numeric,2
      )
    LIMIT 1
   `,valores);

   if(existente.rowCount){
    throw erro(
     409,
     'Material identico ja existente. Consulte os itens antes de reenviar.'
    );
   }

   const gravado=await db.query(`
    INSERT INTO public.materialss
     (numeross,material,unid,quantidade,valortotal)
    VALUES(
     $1::varchar,
     $2::varchar,
     $3::varchar,
     $4::numeric,
     ROUND($4::numeric*$5::numeric,2)
    )
    RETURNING
     id,numeross,material,
     unid AS unidade,
     quantidade,
     valortotal AS valor_total
   `,valores);

   if(gravado.rowCount!==1){
    throw erro(502,'Gravacao nao confirmada.');
   }

   resultados.push({
    index,
    ok:true,
    id:gravado.rows[0].id,
    item:gravado.rows[0]
   });

  }

  await db.query('COMMIT');
  confirmado=true;

  return res.json({
   ok:true,
   success:true,
   gravados:resultados.length,
   total:itens.length,
   resultados,
   message:'Materiais gravados com sucesso.'
  });

 }catch(e){

  if(db && !confirmado){
   await db.query('ROLLBACK').catch(()=>{});
  }

  console.error(
   'Materiais V03:',
   e.code||e.name
  );

  const message=e.status?e.message:
   'Gravacao nao confirmada. Consulte os itens antes de reenviar.';

  return res.status(e.status||502).json({
   ok:false,
   success:false,
   gravados:0,
   total:itens.length,
   resultados:[],
   error:message
  });

 }finally{

  if(db)db.release();

 }

}


app.post('/api/itens',async(req,res)=>{
 if(emLote3() || req.divisaoSS?.lote3)
  return res.status(403).json({
   ok:false,
   error:'Gravacao de materiais Lote 3 aguarda validacao isolada.'
  });

 if(!emLote1())
  return cgmSalvarMateriaisV03(req,res,false);

try{const ss=String(req.body?.ss||'').trim(),material=String(req.body?.material||'').trim(),unidade=String(req.body?.unidade||'').trim(),quantidade=String(req.body?.quantidade||'').trim(),valor_total=String(req.body?.valor_total||'').trim();if(!ss||!material||!unidade||!quantidade)return res.status(400).json({ok:false,error:'Preencha material, unidade e quantidade.'});const result=await programacaoFetch('',{inserir_item:'1',ss,material,unidade,quantidade,valor_total});res.json({ok:result?.success!==false,message:result?.message||'Item lanÃ§ado com sucesso.'})}catch(error){res.status(502).json({ok:false,error:error.message})}});
// Recebe a lista uma Ãºnica vez; processa sequencialmente para proteger a API de programaÃ§Ã£o.
app.post('/api/itens/lote',async(req,res)=>{
 if(emLote3() || req.divisaoSS?.lote3)
  return res.status(403).json({
   ok:false,
   error:'Gravacao de materiais Lote 3 aguarda validacao isolada.'
  });

 if(!emLote1())
  return cgmSalvarMateriaisV03(req,res,true);


 const ss=String(req.body?.ss||'').trim(),itens=req.body?.itens;
 if(!ss||!Array.isArray(itens)||!itens.length||itens.length>100)return res.status(400).json({ok:false,error:'Informe a SS e de 1 a 100 itens.'});
 const preparados=itens.map((i,index)=>({index,material:String(i?.material||'').trim(),unidade:String(i?.unidade||'').trim(),quantidade:Number(i?.quantidade),valor_total:i?.valor_total==null?'':String(i.valor_total)}));
 if(preparados.some(i=>!i.material||!i.unidade||!Number.isFinite(i.quantidade)||i.quantidade<=0||!Number.isFinite(Number(i.valor_total||0))))return res.status(400).json({ok:false,error:'Confira os materiais, unidades, quantidades e valores.'});
 const resultados=[];
 for(const i of preparados){try{const r=await programacaoFetch('',{inserir_item:'1',ss,material:i.material,unidade:i.unidade,quantidade:String(i.quantidade),valor_total:i.valor_total});if(r?.success===false)throw new Error(r.message||'Falha ao gravar');resultados.push({index:i.index,ok:true});}catch(e){resultados.push({index:i.index,ok:false,error:e.message});break;}}
 res.json({ok:resultados.length===preparados.length&&resultados.every(i=>i.ok),resultados,gravados:resultados.filter(i=>i.ok).length,total:preparados.length,message:'Confira os itens gravados e os pendentes.'});
});

// CGM_MATERIAIS_EXCLUSAO_FINAL

async function cgmExcluirMaterialFinal(req,res){
 if(emLote3() || req.divisaoSS?.lote3 ||
    ['ODNO','ODCN'].includes(
      String(req.divisaoSS?.codigo||'')
        .toUpperCase().replace(/-/g,'')
    )){
  return res.status(403).json({
   ok:false,
   error:'Gravacao direta do Lote 3 nao autorizada nesta rota.'
  });
 }


 res.set('Cache-Control','no-store');

 const usuario=siscomIndividual(req);

 if(!usuario ||
    !individualWriteAllowed(usuario) ||
    !siscomSameOrigin(req)){
  return res.status(403).json({
   ok:false,error:'Operacao nao autorizada.'
  });
 }

 const config=req.divisaoSS;

 if(!config || config.lote1 || emLote1() ||
    !Array.isArray(config.cidades) ||
    !config.cidades.length){
  return res.status(403).json({
   ok:false,error:'Acesse pela divisao correspondente.'
  });
 }

 const id=String(req.params.id||'');
 const ss=String(req.body?.ss||'').trim();

 if(!/^\d{1,10}$/.test(id) ||
    Number(id)<1 ||
    Number(id)>2147483647 ||
    !/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(ss)){
  return res.status(400).json({
   ok:false,error:'Material ou SS invalida.'
  });
 }

 let db;

 try{

  db=await poolPrincipal.connect();

  await db.query('BEGIN');

  await db.query(
   "SET LOCAL statement_timeout='15s'"
  );

  await db.query(
   "SET LOCAL lock_timeout='5s'"
  );

  await db.query(`
   SELECT pg_advisory_xact_lock(
    hashtext('cgm-materialss'),
    hashtext($1::text)
   )
  `,[ss]);

  const cidades=await db.query(`
   SELECT DISTINCT l.loc_city AS cidade
   FROM u45468.task t
   JOIN u45468.local l ON l.loc_id=t.loc_id
   WHERE l.loc_integrationid=$1::text
  `,[ss]);

  const permitidas=config.cidades.map(normalizarCidade);

  if(!cidades.rowCount ||
     cidades.rows.some(x=>
      !permitidas.includes(
       normalizarCidade(x.cidade||'')
      )
     )){

   await db.query('ROLLBACK');

   return res.status(403).json({
    ok:false,error:'SS fora da divisao.'
   });

  }

  const r=await db.query(`
   DELETE FROM public.materialss
   WHERE id=$1::integer
     AND numeross=$2::varchar
   RETURNING id,numeross
  `,[id,ss]);

  if(r.rowCount!==1){

   await db.query('ROLLBACK');

   return res.status(404).json({
    ok:false,error:'Material nao localizado nesta SS.'
   });

  }

  await db.query('COMMIT');

  return res.json({
   ok:true,
   success:true,
   excluido:r.rows[0].id
  });

 }catch(e){

  if(db)await db.query('ROLLBACK').catch(()=>{});

  console.error(
   'Excluir material:',
   e.code||e.name
  );

  return res.status(502).json({
   ok:false,
   error:'Exclusao nao confirmada. Consulte novamente.'
  });

 }finally{

  if(db)db.release();

 }

}

app.delete('/api/itens/:id',async(req,res)=>{
 if(emLote3() || req.divisaoSS?.lote3)
  return res.status(403).json({
   ok:false,
   error:'Exclusao de materiais Lote 3 aguarda validacao isolada.'
  });

 if(!emLote1())return cgmExcluirMaterialFinal(req,res);
try{const item_id=String(req.params.id||'').trim();if(!item_id)return res.status(400).json({ok:false,error:'Item invÃ¡lido.'});const result=await programacaoFetch('',{excluir_item:'1',item_id});res.json({ok:result?.success!==false,message:result?.message||'Item excluÃ­do.'})}catch(error){res.status(502).json({ok:false,error:error.message})}});
// Sincronizar status local SOMENTE apÃ³s job de baixa oficialmente confirmado.
app.post('/api/siscom-gateway/sincronizar-baixa',async(req,res)=>{
 if(!gatewayCanWrite(req))return res.status(401).json({ok:false,error:'NÃ£o autorizado'});
 const numero=String(req.body?.numero_ss||'').trim(),jobId=String(req.body?.job_id||'').trim();
 if(!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(numero)||!/^[0-9a-f-]{36}$/i.test(jobId))return res.status(400).json({ok:false,error:'SS ou job invÃ¡lido'});
 try{
  const jobs=await gatewayRest('siscom_gateway_jobs?select=id,operation,status,result,payload&id=eq.'+encodeURIComponent(jobId)+'&limit=1');
  const j=jobs[0];
  if(!j||j.operation!=='baixar_ss_real'||j.status!=='concluido'||j.payload?.numero_ss!==numero||j.result?.status_baixa!=='CONFIRMADA')return res.status(409).json({ok:false,error:'Baixa nÃ£o confirmada oficialmente neste job'});
  const match=await pool.query({text:`SELECT t.tsk_id FROM u45468.task t JOIN u45468.local l ON l.loc_id=t.loc_id WHERE l.loc_integrationid=$1 ORDER BY t.tsk_id DESC LIMIT 25`,values:[numero],query_timeout:7000});
  if(!match.rows.length)return res.status(404).json({ok:false,error:'SS nÃ£o localizada no uMov; baixa SISCOM confirmada, sincronizaÃ§Ã£o pendente'});
  const valor=xmlEscape(identificadorSituacao('Baixada'));const resultados=[];
  for(const r of match.rows){try{await postUmovXml('schedule',r.tsk_id,`<schedule><customFields><situacao><alternativeIdentifier>${valor}</alternativeIdentifier></situacao></customFields></schedule>`);resultados.push({tarefa:r.tsk_id,ok:true})}catch(e){resultados.push({tarefa:r.tsk_id,ok:false,error:e.message})}}
  if(resultados.some(x=>x.ok))for(const k of [...cache.keys()])if(k.startsWith('ss:'))cache.delete(k);
  const falhas=resultados.filter(x=>!x.ok);
  return res.status(falhas.length?502:200).json({ok:!falhas.length,numero_ss:numero,resultados,error:falhas.length?'Baixa confirmada, mas atualizaÃ§Ã£o do uMov incompleta':null});
 }catch(e){console.error('SincronizaÃ§Ã£o de baixa:',e.message);return res.status(502).json({ok:false,error:'Baixa confirmada, mas falha ao sincronizar status local'});}
});
// SS jÃ¡ encerrada oficialmente: permite apenas sincronizar o status de integraÃ§Ã£o no uMov.
// Verifica o job de consulta de eventos SISCOM no servidor, sem confiar no navegador.
app.post('/api/siscom-gateway/sincronizar-baixa-existente',async(req,res)=>{
 res.set('Cache-Control','no-store');
 const usuario=siscomIndividual(req);
 if(!usuario||!siscomSameOrigin(req))return res.status(401).json({ok:false,error:'FaÃ§a login individual no SISCOM para verificar a baixa.'});
 const numero=String(req.body?.numero_ss||'').trim(),jobId=String(req.body?.job_id||'').trim(),tarefa=Number(req.body?.tarefa);
 if(!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(numero)||!/^[0-9a-f-]{36}$/i.test(jobId)||!Number.isSafeInteger(tarefa)||tarefa<=0)return res.status(400).json({ok:false,error:'IdentificaÃ§Ã£o da SS, tarefa ou consulta invÃ¡lida.'});
 try{
  const jobs=await gatewayRest('siscom_gateway_jobs?select=id,operation,status,result,payload,created_at&id=eq.'+encodeURIComponent(jobId)+'&limit=1');
  const j=jobs[0];
  const eventos=j?.result?.eventos;
  const fechado=j?.result?.status_verificado==='encerrada'&&j?.result?.encerramento_oficial&&Array.isArray(eventos)&&eventos.some(e=>Number(e.codigo)===9||/^encerrada$/i.test(String(e.descricao||'').trim()));
  const criado=Date.parse(j?.created_at||'');
  if(!j||j.operation!=='consultar_eventos_ss'||j.status!=='concluido'||j.payload?.numero_ss!==numero||j.result?.numero_ss!==numero||j.payload?.__siscom_identity?.sid!==usuario.sid||!Number.isFinite(criado)||Date.now()-criado>10*60*1000||!fechado)
   return res.status(409).json({ok:false,error:'Encerramento nÃ£o confirmado pelo histÃ³rico oficial do SISCOM nesta sessÃ£o. O uMov nÃ£o foi alterado.'});
  const schema=req.divisaoSS?.lote1?'u46915':'u45468';
   const q=await pool.query({
    text:`SELECT d.tsk_id,d.e_situacao,l.loc_integrationid AS numero_ss,l.loc_city AS cidade
          FROM ${schema}.dbout_task d
          JOIN ${schema}.task t ON t.tsk_id=d.tsk_id
          JOIN ${schema}.local l ON l.loc_id=t.loc_id
          WHERE d.tsk_id=$1 LIMIT 1`,
    values:[tarefa],
    query_timeout:7000
   });
  const row=q.rows[0];
  if(req.divisaoSS && (
    !row ||
    !req.divisaoSS.cidades.map(normalizarCidade).includes(normalizarCidade(row.cidade))
   ))return res.status(403).json({
    ok:false,
    error:'Tarefa nao pertence aos municipios autorizados desta divisao.'
   });
   if(!row||String(row.numero_ss||'').trim()!==numero)return res.status(409).json({ok:false,error:'A tarefa uMov nÃ£o corresponde Ã  SS validada.'});
  if(/^baixad/i.test(String(row.e_situacao||'').trim()))return res.json({ok:true,ja_baixada:true,mensagem:'SS jÃ¡ estÃ¡ marcada como Baixada no uMov.'});
  if(row.e_situacao&&String(row.e_situacao).trim()&&!/^baixad/i.test(String(row.e_situacao).trim()))return res.status(409).json({ok:false,error:'A SS possui outro status de integraÃ§Ã£o ('+String(row.e_situacao).slice(0,50)+'). RevisÃ£o manual necessÃ¡ria.'});
  const valor=xmlEscape(identificadorSituacao('Baixada'));
  await postUmovXml('schedule',tarefa,`<schedule><customFields><situacao><alternativeIdentifier>${valor}</alternativeIdentifier></situacao></customFields></schedule>`);
  for(const k of [...cache.keys()])if(k.startsWith('ss:'))cache.delete(k);
  return res.json({ok:true,solicitado:true,numero_ss:numero,tarefa,mensagem:'AlteraÃ§Ã£o enviada Ã  API uMov. Confirme apÃ³s sincronizaÃ§Ã£o.'});
 }catch(e){console.error('SincronizaÃ§Ã£o de baixa existente:',e.message);return res.status(502).json({ok:false,error:'Falha ao atualizar o uMov. '+String(e.message||'').slice(0,160)})}
});

const fotosUmovCache = new performance.BoundedMap(12);
const fotosEmAndamento = performance.singleFlight();
const FOTOS_UMOV_TTL = 10 * 60 * 1000;
const FOTOS_CACHE_MAX_BYTES = 32 * 1024 * 1024;
function guardarFotos(chave,dados){
 const bytes=dados.fotos.reduce((total,foto)=>total+foto.length,0);
 if(bytes>FOTOS_CACHE_MAX_BYTES||!dados.fotos.length)return;
 const agora=Date.now();
 for(const [key,item] of fotosUmovCache)if(item.expira<=agora)fotosUmovCache.delete(key);
 let total=bytes+[...fotosUmovCache.values()].reduce((soma,item)=>soma+item.bytes,0);
 while(total>FOTOS_CACHE_MAX_BYTES){
  const key=fotosUmovCache.keys().next().value;
  total-=fotosUmovCache.get(key).bytes;
  fotosUmovCache.delete(key);
 }
 fotosUmovCache.set(chave,{expira:agora+FOTOS_UMOV_TTL,bytes,dados});
}
function resultadoFotos(fotos,origem,total=fotos.length){
 return {ok:true,fotos:fotos.slice(0,MAX_FOTOS),origem,truncado:total>MAX_FOTOS,total};
}
async function extrairFotosUmov(page,link,modoDireto){
 await openReport(page,link,13000);
 const imagens=await page.$$eval('img',images=>images.flatMap((img,index)=>{
  const r=img.getBoundingClientRect();
  const style=getComputedStyle(img);
  const src=img.currentSrc||img.src||'';
  return img.naturalWidth>=180&&img.naturalHeight>=120&&r.width>=90&&r.height>=70&&
    style.display!=='none'&&style.visibility!=='hidden'&&
    !/logo|icone|icon|brasao|banner|assinatura/i.test(src)?[{index,src}]:[];
 }));
 if(modoDireto&&imagens.length){
  const relatorio=new URL(link);
  const fontes=imagens.map(({src})=>fotoPermitida(src,relatorio,relatorio));
  if(fontes.every(Boolean))return resultadoFotos(fontes,'direta');
 }
 const elements=await page.$$('img');
 const fotos=[];
 // Capturas na mesma página são sequenciais para manter o enquadramento.
 for(const {index} of imagens){
  if(fotos.length===MAX_FOTOS)break;
  try{
   const image=await elements[index].screenshot({type:'jpeg',quality:74,encoding:'base64',timeout:6000});
   if(image.length>3336&&image.length<2400000)fotos.push('data:image/jpeg;base64,'+image);
  }catch(e){console.warn('Foto uMov ignorada:',e.name);}
 }
 return resultadoFotos(fotos,'captura',imagens.length);
}
function validarUrlRelatorio(link){
 const host=hostRelatorioUmov();
 if(!host)throw Error('Host UMOV nao configurado');

 const url=new URL(link);

 if(url.protocol!=='https:' ||
    url.hostname!==host ||
    url.port ||
    url.username ||
    url.password ||
    !/^\/CenterWeb\/report\/schedule\/\d+\/[a-zA-Z0-9._~-]+$/.test(url.pathname) ||
    url.search ||
    url.hash){
  throw Error('Endereco do relatorio UMOV nao autorizado');
 }

 return url.toString();
}
app.post('/api/relatorio-fotos',async(req,res)=>{
 res.set('Cache-Control','no-store');
 if(!siscomIndividual(req)||!siscomSameOrigin(req))return res.status(401).json({ok:false,error:'Faça login individual no SISCOM para visualizar fotos.'});
 const tarefa=Number(req.body?.tarefa),ss=String(req.body?.ss||'').trim();
 if(!Number.isSafeInteger(tarefa)||tarefa<=0||!/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(ss))return res.status(400).json({ok:false,error:'Informe uma SS válida.'});
 let etapa='banco';
 try{
  const row=await consultarRelatorioFotos(pool,tarefa,ss);
  const cidades=req.divisaoSS?.cidades||(emLote1()?LOTE1_CIDADES:null);
  if(cidades&&(!row||!cidades.map(normalizarCidade).includes(normalizarCidade(row.cidade||'')))){
   return res.status(403).json({ok:false,error:'Fotos não autorizadas para esta divisão.'});
  }
  if(!row)return res.status(404).json({ok:false,error:'Relatório original uMov não encontrado para esta SS.'});
  const host=hostRelatorioUmov();
  if(!host)return res.status(503).json({ok:false,code:'HOST_RELATORIO_LOTE1',error:'Configure UMOV_REPORT_HOST_LOTE1 com o domínio do relatório original deste lote.'});
  let token=String(row.token||'').trim();
  if(!TOKEN.test(token)){
   token=String(await consultarTokenLegado(pool,tarefa)||'').trim();
  }
  if(!TOKEN.test(token))return res.status(404).json({ok:false,error:'Relatório original uMov não encontrado para esta SS.'});
  const link='https://'+host+'/CenterWeb/report/schedule/'+tarefa+'/'+token;
  etapa='relatorio';
  validarUrlRelatorio(link);
  const chave=cacheScope()+'|'+ss+'|'+link;
  const modoDireto=req.body?.modo==='direto';
  const consulta=modoDireto?chave+'|direta':chave+'|captura';
  const captura=fotosUmovCache.get(chave+'|captura');
  const guardadas=captura?.expira>Date.now()?captura:fotosUmovCache.get(consulta);
  if(guardadas?.expira>Date.now())return res.json(guardadas.dados);
  const dados=await fotosEmAndamento(consulta,async()=>{
   let fontes=[];
   if(modoDireto){
    // Alguns relatórios só inserem as imagens depois de executar JavaScript.
    fontes=await consultarFontesFotos(link).catch(()=>[]);
   }
   const fotos=fontes.length?resultadoFotos(fontes,'direta'):
    await withReportPage(page=>extrairFotosUmov(page,link,modoDireto));
   guardarFotos(chave+'|'+fotos.origem,fotos);
   return fotos;
  });
  return res.json(dados);
 }catch(e){
  console.error('Fotos uMov:',etapa,e.code||e.name);
  const error=etapa==='banco'?'Falha ao consultar a tarefa no banco uMov.':'Não foi possível carregar as fotos do relatório original uMov.';
  return res.status(502).json({ok:false,error});
 }
});


// CGM_STATUS_UMOV_CONFERIR_V2 - somente leitura, sem escrita uMov ou SISCOM.
app.post('/api/status-umov-rejeitar/conferir',async(req,res)=>{
 if(!siscomIndividual(req))return res.status(401).json({ok:false,error:'Login individual SISCOM obrigatorio.'});
 if(!siscomSameOrigin(req))return res.status(403).json({ok:false,error:'Origem nao autorizada.'});
 const entrada=req.body?.tarefas;
 if(!Array.isArray(entrada)||!entrada.length||entrada.length>25||entrada.some(n=>!Number.isSafeInteger(Number(n))||Number(n)<=0))
  return res.status(400).json({ok:false,error:'Informe de 1 a 25 tarefas validas.'});
 const ids=[...new Set(entrada.map(Number))];
 try {
  const sql=[
   "SELECT t.tsk_id,l.loc_city AS cidade,l.loc_integrationid AS ss,",
   "COALESCE((SELECT COALESCE(NULLIF(TRIM(ce.cev_description::text),''),",
   "NULLIF(TRIM(v.cfv_externalvalue::text),''),NULLIF(TRIM(v.cfv_internalvalue::text),''),'')",
   "FROM u45468.customfieldvalue v JOIN u45468.customfield cf ON cf.cfd_id=v.cfd_id",
   "LEFT JOIN u45468.customentityvalue ce ON ce.cev_id=CASE WHEN v.cfv_internalvalue ~ '^[0-9]{1,18}$'",
   "THEN v.cfv_internalvalue::bigint ELSE NULL END",
   "WHERE v.cfv_registerid=t.tsk_id AND LOWER(TRIM(cf.cfd_integrationid))='situacao'",
   "AND LOWER(TRIM(cf.cfd_table))='task' LIMIT 1),'') AS status_integracao",
   "FROM u45468.task t JOIN u45468.local l ON l.loc_id=t.loc_id",
   "WHERE t.tsk_id=ANY($1::bigint[])"
  ].join(' ');
  const q=await pool.query({text:sql,values:[ids],query_timeout:9000});
  const found=new Map(q.rows.map(r=>[String(r.tsk_id),r]));
  const permitidas=req.divisaoSS?new Set(req.divisaoSS.cidades.map(normalizarCidade)):null;
  if(ids.some(id=>!found.has(String(id))||(permitidas&&!permitidas.has(normalizarCidade(found.get(String(id)).cidade||'')))))
   return res.status(403).json({ok:false,error:'Uma ou mais tarefas fora da divisao ou nao encontradas.'});
  const resultados=ids.map(id=>{
   const r=found.get(String(id)),status=String(r.status_integracao||'').trim();
   return {tarefa:id,ss:r.ss,status_integracao:status,confirmado:/^rejeitad/i.test(status.normalize('NFD').replace(/[\u0300-\u036f]/g,''))};
  });
  return res.set('Cache-Control','no-store').json({ok:true,resultados,confirmadas:resultados.filter(r=>r.confirmado).length});
 }catch(e){
  console.error('Conferir situacao uMov:',e.message);
  return res.status(503).json({ok:false,error:'Falha ao conferir status no uMov: '+String(e.message||e).slice(0,200)});
 }
});

// CGM_REJEICAO_UMOV_LOTE_V1
// Acao manual exclusiva de status uMov; NAO aciona a rejeicao oficial SISCOM.
app.post('/api/status-umov-rejeitar',async(req,res)=>{
  if(!siscomIndividual(req))return res.status(401).json({ok:false,error:'Entre no SISCOM com sua sessao individual.'});
  if(!siscomSameOrigin(req))return res.status(403).json({ok:false,error:'Origem nao autorizada.'});
  if(req.body?.confirmacao!=='REJEITAR UMOV')
    return res.status(400).json({ok:false,error:'Confirmacao explicita REJEITAR UMOV obrigatoria.'});
  const recebidas=req.body?.tarefas;
  if(!Array.isArray(recebidas)||recebidas.length<1||recebidas.length>25||
     recebidas.some(x=>!Number.isSafeInteger(Number(x))||Number(x)<=0))
    return res.status(400).json({ok:false,error:'Informe de 1 a 25 tarefas uMov validas.'});
  const tarefas=[...new Set(recebidas.map(Number))];
  try{
    // Identifica cada tarefa antes da escrita, inclusive fora das telas de divisao.
    const conferidos=await pool.query({
      text:`SELECT t.tsk_id,l.loc_integrationid AS ss,l.loc_city AS cidade
                    FROM u45468.task t
                    JOIN u45468.local l ON l.loc_id=t.loc_id
                    WHERE t.tsk_id=ANY($1::bigint[])`,
      values:[tarefas],query_timeout:12000
    });
    const porId=new Map(conferidos.rows.map(x=>[String(x.tsk_id),x]));
    const permitidas=req.divisaoSS?new Set(req.divisaoSS.cidades.map(normalizarCidade)):null;
    if(tarefas.some(t=>!porId.has(String(t)) ||
       (permitidas&&!permitidas.has(normalizarCidade(porId.get(String(t)).cidade||'')))))
      return res.status(403).json({ok:false,error:'Uma ou mais tarefas nao foram encontradas ou estao fora da divisao. Nenhuma alteracao efetuada.'});
    const valor=xmlEscape(identificadorSituacao('Rejeitada'));
    const resultados=[];
    for(const tarefa of tarefas){
      try{
        await postUmovXml('schedule',tarefa,
          `<schedule><customFields><situacao><alternativeIdentifier>${valor}</alternativeIdentifier></situacao></customFields></schedule>`);
        resultados.push({
 tarefa,
 ss:porId.get(String(tarefa)).ss,
 ok:true,
 estado:'Solicitado ao uMov',
 ...await cgmSolicitarCancelamentoV4(
  req,{
   tarefa,
   ss:porId.get(String(tarefa)).ss
  },
  'REJEICAO_DIRETA'
 )
});
      }catch(e){resultados.push({tarefa,ss:porId.get(String(tarefa)).ss,ok:false,error:String(e.message||e).slice(0,500)});}
    }
    const sucesso=resultados.filter(x=>x.ok).length;
    if(sucesso)cache.clear();
    console.info('Status uMov Rejeitada solicitado',JSON.stringify({sucesso,total:tarefas.length,divisao:req.divisaoSS?.codigo||'geral'}));
    return res.status(sucesso?200:502).json({ok:sucesso===tarefas.length,sucesso,falhas:tarefas.length-sucesso,resultados,
      aviso:'Status uMov solicitado. Nao representa rejeicao oficial no SISCOM.'});
  }catch(e){
    console.error('Falha rejeitar uMov:',e.message);
    return res.status(503).json({ok:false,error:'Falha antes da escrita no uMov: '+String(e.message||e).slice(0,250)});
  }
});

app.post('/api/status-integracao',async(req,res)=>{try{
 const status=String(req.body?.status||'').trim();
 const tarefas=[...new Set((Array.isArray(req.body?.tarefas)?req.body.tarefas:[]).map(Number).filter(Number.isInteger))].slice(0,25);
 if(!integrationStatuses.has(status))return res.status(400).json({ok:false,error:'Status de integraÃ§Ã£o invÃ¡lido.'});
 if(status==='Rejeitada')return res.status(403).json({ok:false,error:'RejeiÃ§Ã£o deve ser confirmada oficialmente no SISCOM antes da sincronizaÃ§Ã£o local.'});
 if(!tarefas.length)return res.status(400).json({ok:false,error:'Selecione ao menos uma SS.'});
 const resultados=[];
 for(const tarefa of tarefas){
  try{
   const valor=xmlEscape(identificadorSituacao(status));
   await postUmovXml('schedule',tarefa,`<schedule><customFields><situacao><alternativeIdentifier>${valor}</alternativeIdentifier></situacao></customFields></schedule>`);
   resultados.push({tarefa,ok:true,status});
  }catch(error){resultados.push({tarefa,ok:false,error:error.message})}
 }
 const sucesso=resultados.filter(item=>item.ok).length;
 const primeiraFalha=resultados.find(item=>!item.ok);
 res.status(sucesso?200:502).json({ok:sucesso>0,status,resultados,sucesso,falhas:resultados.length-sucesso,error:primeiraFalha?.error});
}catch(error){
 console.error('Status integraÃ§Ã£o:',error);
 const detalhe=String(error?.message||'Erro interno').replace(/\s+/g,' ').trim().slice(0,300);
 res.status(500).json({ok:false,error:`NÃ£o foi possÃ­vel atualizar o status de integraÃ§Ã£o: ${detalhe}`})
}});
// Retorno para RecepÃ§Ã£o: solicita a mudanÃ§a no uMov e sÃ³ confirma apÃ³s
// verificar o status real no PostgreSQL. Nunca altera apenas a interface.
// Desvincular equipe na RecepÃ§Ã£o sem mudar a situaÃ§Ã£o da SS.

// CGM_UMOV_CONCORRENCIA_V2
async function cgmUmovParalelo(itens,executar){
 const saida=new Array(itens.length);
 let cursor=0;
 await Promise.all(
  Array.from({length:Math.min(4,itens.length)},async()=>{
   while(cursor<itens.length){
    const i=cursor++;
    saida[i]=await executar(itens[i]);
   }
  })
 );
 return saida;
}

app.post('/api/remover-equipe',async(req,res)=>{
 try{
  const tarefas=[...new Set((Array.isArray(req.body?.tarefas)?req.body.tarefas:[]).map(Number))];
  if(!tarefas.length||tarefas.length>100||tarefas.some(x=>!Number.isSafeInteger(x)||x<=0))
   return res.status(400).json({ok:false,error:'Selecione de 1 a 100 SS vÃ¡lidas.'});

   // Validacao obrigatoria das SS na divisao autorizada.
   if(req.divisaoSS){
    const schema=req.divisaoSS.lote1?'u46915':'u45468';
    const permitidas=new Set(
     (req.divisaoSS.cidades||[]).map(normalizarCidade)
    );

    if(!permitidas.size){
     return res.status(403).json({
      ok:false,error:'Divisao sem cidades autorizadas.'
     });
    }

    const verificacao=await pool.query({
     text:`SELECT t.tsk_id,l.loc_city AS cidade
           FROM ${schema}.task t
           JOIN ${schema}.local l ON l.loc_id=t.loc_id
           WHERE t.tsk_id=ANY($1::bigint[])`,
     values:[tarefas],
     query_timeout:7000
    });

    const idsValidos=new Set(
     verificacao.rows
      .filter(x=>permitidas.has(normalizarCidade(x.cidade)))
      .map(x=>String(x.tsk_id))
    );

    if(idsValidos.size!==tarefas.length ||
       tarefas.some(id=>!idsValidos.has(String(id)))){
     return res.status(403).json({
      ok:false,
      error:'Retirada bloqueada: uma ou mais SS nao pertencem a sua divisao. Nenhuma equipe foi retirada.'
     });
    }
   }
  const resultados=await cgmUmovParalelo(tarefas,async tarefa=>{
   try{
    await postUmovXml('schedule',tarefa,'<schedule><agent><id></id></agent></schedule>');
    return {tarefa,ok:true,aviso:'DesvinculaÃ§Ã£o solicitada Ã  API uMov; aguarde a sincronizaÃ§Ã£o.'};
   }catch(e){return {tarefa,ok:false,error:String(e.message||e).slice(0,250)}}
  });
  const sucesso=resultados.filter(x=>x.ok).length;
  if(sucesso)cache.clear();
  res.status(sucesso?200:502).json({ok:sucesso>0,sucesso,falhas:resultados.length-sucesso,resultados,error:resultados.find(x=>!x.ok)?.error});
 }catch(e){res.status(500).json({ok:false,error:e.message})}
});

// CGM_API_RETROCESSO_V5

async function cgmGatewayRetrocessoV5(req,dados){

 const identidade=cgmAuditIdentidade(req);

 const divisao=String(
  req.divisaoSS?.codigo||
  loteContext.getStore()?.divisao||''
 ).toUpperCase();

 if(!identidade.login||!DIVISOES_SS[divisao])
  throw Error('IDENTIDADE_OU_DIVISAO_INVALIDA');

 const url=String(process.env.CGM_GATEWAY_URL||'');
 const secret=String(process.env.CGM_GATEWAY_SECRET||'');

 if(!/^https:\/\/(?:[a-z0-9-]+\.ngrok-free\.dev|cgm\.tail03048b\.ts\.net:10000)\/?$/i.test(url)||
    !/^[a-f0-9]{64}$/.test(secret))
  throw Error('GATEWAY_INDISPONIVEL');

 const r=await fetch(
  url.replace(/\/$/,'')+'/v1/umov-retrocesso-v5',
  {
   method:'POST',
   headers:{
    Authorization:'Bearer '+secret,
    'Content-Type':'application/json',
    'ngrok-skip-browser-warning':'true'
   },
   redirect:'error',
   signal:AbortSignal.timeout(6000),
   body:JSON.stringify({
    ...dados,
    ambiente:emLote1()?'LOTE1':'GLOBAL',
    divisao,
    login_usuario:identidade.login
   })
  }
 );

 const j=await r.json();

 if(!r.ok||!j.ok)
  throw Error(j.error||'RETROCESSO_INDISPONIVEL');

 return j;
}

app.post('/api/retrocesso-recepcao-v5',async(req,res)=>{

 try{

  const itens=req.body?.itens;
  const motivo=String(req.body?.motivo||'').trim();

  if(!Array.isArray(itens)||
     !itens.length||
     itens.length>25||
     !motivo||
     motivo.length>500)
   return res.status(400).json({
    ok:false,error:'SOLICITACAO_INVALIDA'
   });

  if(!req.divisaoSS)
   return res.status(403).json({
    ok:false,error:'DIVISAO_OBRIGATORIA'
   });

  const ids=itens.map(x=>Number(x.tarefa));

  if(ids.some(x=>!Number.isSafeInteger(x)||x<=0)||
     new Set(ids).size!==ids.length)
   return res.status(400).json({
    ok:false,error:'TAREFAS_INVALIDAS'
   });

  const q=await pool.query({
   text:`SELECT t.tsk_id,
                l.loc_integrationid AS ss,
                l.loc_city AS cidade
         FROM u45468.task t
         JOIN u45468.local l
          ON l.loc_id=t.loc_id
         WHERE t.tsk_id=ANY($1::bigint[])`,
   values:[ids],
   query_timeout:7000
  });

  const permitidas=new Set(
   req.divisaoSS.cidades.map(normalizarCidade)
  );

  const encontrados=new Map(
   q.rows.map(x=>[String(x.tsk_id),x])
  );

  if(q.rows.length!==ids.length||
     itens.some(x=>{
      const r=encontrados.get(String(x.tarefa));
      return !r||
       String(r.ss).trim()!==String(x.ss).trim()||
       !permitidas.has(normalizarCidade(r.cidade));
     }))
   return res.status(403).json({
    ok:false,
    error:'SS ou tarefa fora da divisao autorizada'
   });

  const resultados=[];

  for(const item of itens){

   try{

    const r=await cgmGatewayRetrocessoV5(req,{
     tarefa_umov:String(item.tarefa||''),
     ss:String(item.ss||''),
     motivo
    });

    resultados.push({
     ...r,
     tarefa:String(item.tarefa),
     ss:item.ss
    });

   }catch(e){

    resultados.push({
     ok:false,
     tarefa:String(item.tarefa),
     ss:item.ss,
     error:e.message
    });
   }
  }

  return res.json({ok:true,resultados});

 }catch(e){

  return res.status(503).json({
   ok:false,error:'RETROCESSO_INDISPONIVEL'
  });
 }
});

app.post('/api/retrocesso-recepcao-v5/status',async(req,res)=>{

 try{

  const ids=req.body?.ids;

  if(!Array.isArray(ids)||!ids.length||ids.length>25)
   return res.status(400).json({ok:false});

  const resultados=await Promise.all(
   ids.map(async id=>{

    try{

     return await cgmGatewayRetrocessoV5(req,{
      acao:'consultar',
      id:String(id)
     });

    }catch(e){

     return {
      id,
      ok:false,
      error:e.message
     };
    }
   })
  );

  return res.json({ok:true,resultados});

 }catch(e){

  return res.status(503).json({ok:false});
 }
});

app.post('/api/retornar-recepcao',async(req,res)=>{
 try{
  const tarefas=[...new Set((Array.isArray(req.body?.tarefas)?req.body.tarefas:[]).map(Number).filter(x=>Number.isSafeInteger(x)&&x>0))].slice(0,25);
  if(!tarefas.length)return res.status(400).json({ok:false,error:'Selecione ao menos uma SS.'});
  const resultados=await cgmUmovParalelo(tarefas,async tarefa=>{
   try{
    // A API uMov valida a tarefa; evitar espera por PostgreSQL antes da operaÃ§Ã£o.
    // Desvincula o agente e solicita o retorno na mesma operaÃ§Ã£o uMov.
    // NÃ£o modifica diretamente as tabelas espelho do PostgreSQL.
    const pendenteId=String(process.env.UMOV_PENDENTE_SITUATION_ID||'').trim();
    if(pendenteId&&!/^[0-9]+$/.test(pendenteId))throw Error('UMOV_PENDENTE_SITUATION_ID deve ser numÃ©rico quando configurado.');
    // A remoÃ§Ã£o de agente usa o mesmo endpoint comprovado para atribuiÃ§Ã£o.
    // O ID de situaÃ§Ã£o sÃ³ Ã© enviado quando foi explicitamente confirmado.
    const situacaoXml=pendenteId?`<situation><id>${xmlEscape(pendenteId)}</id></situation>`:'';
    const xml=`<schedule><agent><id></id></agent>${situacaoXml}</schedule>`;
    await postUmovXml('schedule',tarefa,xml);
    return {tarefa,ok:true,confirmado:false,situacaoSolicitada:!!pendenteId,aviso:pendenteId?'RequisiÃ§Ã£o aceita pela API; situaÃ§Ã£o solicitada, aguardando atualizaÃ§Ã£o do espelho.':'RemoÃ§Ã£o da equipe solicitada; retorno Ã  RecepÃ§Ã£o nÃ£o garantido sem ID da situaÃ§Ã£o.'};
   }catch(error){return {tarefa,ok:false,error:String(error.message||error).slice(0,250)}}
  });
  const sucesso=resultados.filter(x=>x.ok).length,primeiraFalha=resultados.find(x=>!x.ok);
  if(sucesso)cache.clear();
  res.status(sucesso?200:502).json({ok:sucesso>0,sucesso,falhas:resultados.length-sucesso,resultados,error:primeiraFalha?.error});
 }catch(error){res.status(500).json({ok:false,error:error.message})}
});
// CGM_TAG_EQUIPE_OBSERVACAO_V1
app.post('/api/tags',async(req,res)=>{
 res.set('Cache-Control','no-store');
 try {
  const destino=String(req.body?.destino||'interna');
  const acao=String(req.body?.acao||'adicionar');
  const tarefasOriginais=req.body?.tarefas;
  if(!['interna','campo'].includes(destino) || !['adicionar','limpar'].includes(acao))
   return res.status(400).json({ok:false,error:'Tipo de tag ou acao invalida.'});
  if(!Array.isArray(tarefasOriginais) || tarefasOriginais.length<1 || tarefasOriginais.length>25)
   return res.status(400).json({ok:false,error:'Selecione entre 1 e 25 tarefas.'});
  const tarefas=[...new Set(tarefasOriginais.map(Number))];
  if(tarefas.length!==tarefasOriginais.length || tarefas.some(n=>!Number.isSafeInteger(n)||n<=0))
   return res.status(400).json({ok:false,error:'Identificadores de tarefas invalidos.'});
  if(destino==='campo'){
   if(acao!=='adicionar')return res.status(400).json({ok:false,error:'A orientacao de campo nao pode ser apagada por esta acao.'});
   if(!gatewayAuthorized(req)||!gatewayCanWrite(req)||!siscomSameOrigin(req))
    return res.status(403).json({ok:false,error:'Login com permissao de escrita necessario para orientar a equipe.'});
   const mensagem=String(req.body?.tag||'').trim();
   if(!mensagem||mensagem.length>400 || /[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(mensagem))
    return res.status(400).json({ok:false,error:'Informe uma orientacao de ate 400 caracteres.'});
   // CGM_OBSERVACAO_SOMENTE_TEXTO_V2: substitui pelo texto informado, sem prefixo ou historico.
   const resultados=[];
   for(const tarefa of tarefas){
    try{
     await postUmovXml('schedule',tarefa,'<schedule><observation>'+xmlEscape(mensagem)+'</observation></schedule>');
     resultados.push({tarefa,ok:true});
    }catch(error){resultados.push({tarefa,ok:false,error:String(error.message||error).slice(0,220)})}
   }
   const sucesso=resultados.filter(r=>r.ok).length;
   if(sucesso)cache.clear();
   const falha=resultados.find(r=>!r.ok);
   return res.status(sucesso?200:502).json({ok:sucesso>0,destino,tag:mensagem,resultados,sucesso,falhas:resultados.length-sucesso,error:falha?.error});
  }
  const tag=acao==='limpar'?'':String(req.body?.tag||'').trim().replace(/\s+/g,' ');
  if(tag.length>120||acao==='adicionar'&&!tag)
   return res.status(400).json({ok:false,error:'Informe uma tag interna de ate 120 caracteres.'});
  const resultados=[];
  for(const tarefa of tarefas){
   try{
    await postUmovXml('schedule',tarefa,'<schedule><customFields><tag>'+xmlEscape(tag)+'</tag></customFields></schedule>');
    resultados.push({tarefa,ok:true});
   }catch(error){resultados.push({tarefa,ok:false,error:String(error.message||error).slice(0,220)})}
  }
  const sucesso=resultados.filter(item=>item.ok).length;
  if(sucesso)cache.clear();
  return res.status(sucesso?200:502).json({ok:sucesso>0,destino,tag,resultados,sucesso,falhas:resultados.length-sucesso,error:resultados.find(x=>!x.ok)?.error});
 }catch(error){
  console.error('Atualizacao de tags uMov:',error.code||error.message);
  return res.status(500).json({ok:false,error:'Nao foi possivel atualizar a tag/orientacao no uMov.'});
 }
});
require('./umov-manual-cgm').registrar(app,{
  pool,autorizado:gatewayAuthorized,podeEscrever:gatewayCanWrite,
  origemOk:siscomSameOrigin,postUmovXml,identificadorSituacao,xmlEscape,
  solicitarCancelamento:cgmSolicitarCancelamentoV4,
  cidadesPermitidas:req=>req.divisaoSS?.cidades||(emLote1()?LOTE1_CIDADES:null),
  normalizarCidade
});
require('./duplicidades-index').registrar(app,{
 pool:poolPrincipal, poolLote1, schemaLote1: "u46915",
 autorizado:gatewayAuthorized,
 podeEscrever:gatewayCanWrite,
 origemOk:siscomSameOrigin,
 rest:gatewayRest,
 escreverTag:async(tarefa,tag)=>{
  await postUmovXml('schedule',tarefa,`<schedule><customFields><tag>${xmlEscape(tag)}</tag></customFields></schedule>`);
  cache.clear();
 }
});
require('./duplicidades-cloud-sync').registrar(app,{pool:poolPrincipal,poolLote1,schemaLote1:'u46915',restLocal:gatewayRest});
require('./busca-ss-fisica').registrar(app,{pool,hostRelatorioUmov});
require('./gis-ss').registrar(app,{gatewayRest,gatewayAuthorized,individualJobPayload});
// No computador local, mantenha o comportamento original: `npm start`.
// Na Vercel, o adaptador Node importa este Express app e nÃ£o abre uma porta.
require('./cgm-relatorio-global-v73').registrarCGMGlobal(app,{express,pool,normalizarCidade,siscomIndividual,siscomSameOrigin,gatewayCanWrite,siscomCreateJob,individualJobPayload,gatewayRest,retornoHistorico,getUmovXml,textoXml,normalizaCampo,individualWriteAllowed,anexoStorageUpload,anexoStorageRemove,signedTask,ANEXO_MAX_BYTES});
if (require.main === module) {
 app.listen(PORT,async()=>{
  console.log(`RecepÃ§Ã£o: http://localhost:${PORT}`);
  try{await pool.query('SELECT 1');console.log('âœ“ PostgreSQL/uMov conectado')}
  catch(e){console.error('âœ—',e.message)}
 });
}

module.exports=app;

