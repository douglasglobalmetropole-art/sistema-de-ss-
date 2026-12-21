'use strict';

const {Pool}=require('pg');

const BANCO='umovme_dbview_consglobalmetropole3';
const SCHEMA='u47066';

const CONTRATOS_LOTE3=Object.freeze([
  274,350,357,358,359,360,361,362
]);

const DIVISOES=Object.freeze({
  ODNO:Object.freeze({
    codigo:'ODNO',
    contratos:CONTRATOS_LOTE3,
    lote:'lote3',
    cidades:Object.freeze([
      'AGUA DOCE DO NORTE',
      'AGUIA BRANCA',
      'ALTO RIO NOVO',
      'BARRA DE SAO FRANCISCO',
      'ECOPORANGA',
      'MANTENOPOLIS',
      'PANCAS',
      'SAO GABRIEL DA PALHA',
      'VILA VALERIO'
    ])
  }),
  ODCN:Object.freeze({
    codigo:'ODCN',
    contratos:CONTRATOS_LOTE3,
    lote:'lote3',
    cidades:Object.freeze([
      'VILA PAVAO',
      'NOVA VENECIA',
      'BOA ESPERANCA',
      'PINHEIROS',
      'MONTANHA',
      'PONTO BELO',
      'MUCURICI',
      'ITAMIRA',
      'ITABAIANA',
      'CRISTAL DO NORTE',
      'FLORESTA DO SUL',
      'PEDRO CANARIO',
      'BRACO DO RIO',
      'CONCEICAO DA BARRA',
      'VINHATICO',
      'SAO JOAO DO SOBRADO',
      'ITAUNAS'
    ])
  })
});

const ENTIDADES=Object.freeze({
  contrato:572246,
  localidade:572243,
  bairro:572240,
  setor:572248,
  areaProcessos:572244,
  fase:572247,
  servicoSolicitado:572237,
  statusSiscom:572249,
  cadastroNi:572250,
  niPorContrato:572253,
  envioMaterial:572251,
  notaTramitacao:572252
});

const normalizar=v=>String(v||'')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g,'')
  .trim()
  .toUpperCase();

function divisao(codigo){
  return DIVISOES[normalizar(codigo).replace(/-/g,'')]||null;
}

function criarPool(){
  const database=String(
    process.env.DB_NAME_LOTE3||BANCO
  ).trim();

  const schema=String(
    process.env.DB_SCHEMA_LOTE3||SCHEMA
  ).trim();

  if(database!==BANCO||schema!==SCHEMA)
    throw Error('Configuracao LOTE3 invalida');

  if(database===process.env.DB_NAME||
     database===process.env.DB_NAME_LOTE1)
    throw Error('Banco LOTE3 nao isolado');

  return new Pool({
    host:process.env.DB_HOST,
    port:Number(process.env.DB_PORT||5432),
    database,
    user:process.env.DB_USER,
    password:process.env.DB_PASSWORD,
    ssl:String(process.env.DB_SSL||'false')
      .toLowerCase()==='true'
      ?{rejectUnauthorized:false}:false,
    max:3,
    connectionTimeoutMillis:5000,
    idleTimeoutMillis:20000,
    allowExitOnIdle:true
  });
}

function token(){
  const valor=String(
    process.env.UMOV_API_TOKEN_LOTE3||''
  ).trim();

  if(!valor)
    throw Error('Token exclusivo LOTE3 nao configurado');

  return valor;
}

function pertence(codigo,contrato,cidade){
  const d=divisao(codigo);

  return Boolean(
    d &&
    CONTRATOS_LOTE3.includes(Number(contrato)) &&
    d.cidades.includes(normalizar(cidade))
  );
}


const CAMPOS=Object.freeze({
  contrato:'1768176',
  cliente:'1768141',
  matricula:'1768147',
  hidrometro:'1768143',
  localidadeSS:'1768165',
  localidadeTarefa:'1768173',
  bairroTarefa:'1768155',
  setorSS:'1768172',
  setorTarefa:'1768174',
  statusSS:'1768188',
  statusTarefa:'1768178',
  tagSS:'1768187',
  tagTarefa:'1768177',
  servicoSolicitado:'1768139',
  fase:'1768168',
  servicoExecutado:'1768198',
  usuarioBaixa:'1768200',
  horarioBaixa:'1768201'
});

module.exports={CONTRATOS_LOTE3,
  CAMPOS,
  BANCO,SCHEMA,DIVISOES,ENTIDADES,
  normalizar,divisao,criarPool,token,pertence
};
