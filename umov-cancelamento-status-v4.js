'use strict';

// CGM_CANCELAMENTO_STATUS_V4

const REJEITADA=Object.freeze({
 GLOBAL:'268445219',
 LOTE1:'294747276'
});

const CANCELADA=70;

const XML_CANCELAR=
 '<schedule><situation><id>70</id></situation></schedule>';

function lerEstado(xml){
 const texto=String(xml||'');

 const situacoes=[...texto.matchAll(
  /<situation>\s*<id>(\d+)<\/id>/gi
 )];

 const integracoes=[...texto.matchAll(
  /<situacao>\s*(\d+)\s*<\/situacao>/gi
 )];

 return {
  situacao:situacoes.length===1
   ?Number(situacoes[0][1]):null,
  integracao:integracoes.length===1
   ?integracoes[0][1]:null
 };
}

async function cancelar({
 ambiente,tarefa,api,auditar
}){
 const inicio=performance.now();

 const id=String(tarefa||'');

 if(!Object.hasOwn(REJEITADA,ambiente))
  throw Error('AMBIENTE_INVALIDO');

 if(!/^[1-9]\d{0,17}$/.test(id))
  throw Error('TAREFA_INVALIDA');

 if(typeof auditar!=='function')
  throw Error('AUDITORIA_OBRIGATORIA');

 const esperado=REJEITADA[ambiente];

 const antes=lerEstado(
  await api.getUmovXml('schedule',id)
 );

 if(antes.integracao!==esperado)
  return {ok:false,resultado:'STATUS_NAO_REJEITADA'};

 if(!antes.situacao)
  return {ok:false,resultado:'SITUACAO_INDEFINIDA'};

 if(antes.situacao===CANCELADA)
  return {ok:true,resultado:'JA_CANCELADA'};

 // Estados previstos para a operacao.
 // 30: pendente de envio.
 // 50: retornada, transicao testada.
 // Outros estados exigem validacao especifica.
 if(![30,50].includes(antes.situacao))
  return {
   ok:false,
   resultado:'SITUACAO_NAO_VALIDADA',
   situacao:antes.situacao
  };

 await auditar({
  etapa:'TENTATIVA',
  ambiente,tarefa:id,
  anterior:antes.situacao,
  novo:CANCELADA
 });

 let depois;

 try{
  await api.postUmovXml(
   'schedule',id,XML_CANCELAR
  );

  for(let i=0;i<4;i++){
   depois=lerEstado(
    await api.getUmovXml('schedule',id)
   );

   if(depois.situacao===CANCELADA &&
      depois.integracao===esperado)
    break;

   if(i<3)
    await new Promise(r=>setTimeout(r,250));
  }
 }catch(e){
  await auditar({
   etapa:'INCERTA',
   ambiente,tarefa:id,
   mensagem:'CONFERENCIA_MANUAL'
  });

  return {
   ok:false,
   resultado:'CONFERENCIA_MANUAL'
  };
 }

 const ok=depois?.situacao===CANCELADA &&
          depois?.integracao===esperado;

 const ms=Math.round(performance.now()-inicio);

 await auditar({
  etapa:ok?'CONFIRMADA':'INCERTA',
  ambiente,tarefa:id,
  anterior:antes.situacao,
  novo:depois?.situacao,
  duracao_ms:ms
 });

 return {
  ok,
  resultado:ok
   ?'CANCELADA_OFICIAL'
   :'CONFERENCIA_MANUAL',
  situacao:depois?.situacao,
  duracao_ms:ms
 };
}

module.exports={cancelar,lerEstado,REJEITADA};
