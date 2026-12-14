'use strict';

// CGM_RETROCESSO_RECEPCAO_V5

const REJEITADA={
 GLOBAL:['268445219','268445220'],
 LOTE1:['294747276','294747277']
};

function validarRetrocesso(xml,ambiente){
 xml=String(xml||'');

 const bloquear=motivo=>({
  permitido:false,
  motivo
 });

 if(!Object.hasOwn(REJEITADA,ambiente))
  return bloquear('AMBIENTE_INVALIDO');

 const situacoes=[...xml.matchAll(
  /<situation>\s*<id>(\d+)<\/id>/gi
 )];

 const integracoes=[...xml.matchAll(
  /<situacao>\s*(\d+)\s*<\/situacao>/gi
 )];

 if(situacoes.length!==1||
    integracoes.length!==1)
  return bloquear('ESTADO_INDEFINIDO');

 const situacao=Number(situacoes[0][1]);
 const integracao=integracoes[0][1];

 if(!REJEITADA[ambiente].includes(integracao))
  return bloquear('STATUS_NAO_REJEITADA');

 const h=xml.match(
  /<situationHistories(?:\s[^>]*)?>[\s\S]*?<\/situationHistories>/i
 );

 if(!h)
  return bloquear('HISTORICO_INDISPONIVEL');

 const estados=[...h[0].matchAll(
  /<scheduleSituation>\s*<id>(\d+)<\/id>/gi
 )].map(x=>Number(x[1]));

 if(!estados.length)
  return bloquear('HISTORICO_VAZIO');

 if(estados.includes(50))
  return bloquear('TAREFA_FINALIZADA_EM_CAMPO');

 const campos=[
  'executionDate',
  'executionHour',
  'executionStartDate',
  'executionStartTime',
  'executionEndDate',
  'executionEndTime'
 ];

 for(const nome of campos){
  const r=xml.match(new RegExp(
   '<'+nome+'(?:\\s[^>]*)?>([^<]*)</'+nome+'>',
   'i'
  ));

  if(r?.[1]?.trim())
   return bloquear('REGISTRO_DE_EXECUCAO');
 }

 // Liberacao inicial conservadora:
 // somente tarefas que nunca foram enviadas.
 if(![30,70].includes(situacao))
  return bloquear('SITUACAO_NAO_PERMITIDA');

 if(estados[0]!==30||
    estados.at(-1)!==situacao||
    estados.some(x=>![30,70].includes(x)))
  return bloquear('HISTORICO_PROTEGIDO');

 return {
  permitido:true,
  motivo:'SEM_FINALIZACAO_EM_CAMPO',
  situacao,
  integracao,
  historico:estados
 };
}

module.exports={validarRetrocesso};
