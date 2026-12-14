'use strict';

const {validarRetrocesso}=require('./umov-retrocesso-v5');

async function restaurar({
 ambiente,
 tarefa,
 api,
 auditar,
 validarSISCOM,
 comBloqueio
}){
 if(!/^[1-9]\d{0,14}$/.test(String(tarefa)))
  throw Error('TAREFA_INVALIDA');

 return comBloqueio(ambiente,tarefa,async()=>{

  const anterior=String(
   await api.getUmovXml('schedule',tarefa)
  );

  const validacao=validarRetrocesso(
   anterior,ambiente
  );

  if(!validacao.permitido)
   return {
    ok:false,
    motivo:validacao.motivo
   };

  // Exige confirmacao de que a SS pode
  // retornar ao atendimento no SISCOM.
  const siscom=await validarSISCOM();

  if(siscom?.permitido!==true)
   return {
    ok:false,
    motivo:'SISCOM_NAO_LIBERADO'
   };

  const xml=`<schedule>
   <agent><id></id></agent>
   <situation><id>30</id></situation>
   <customFields>
    <situacao></situacao>
   </customFields>
  </schedule>`;

  await auditar({
   etapa:'TENTATIVA',
   anterior:validacao,
   novo:{
    situacao:30,
    integracao:''
   }
  });

  try{
   await api.postUmovXml(
    'schedule',tarefa,xml
   );

   for(let i=0;i<4;i++){

    const atual=String(
     await api.getUmovXml('schedule',tarefa)
    );

    const estados=[...atual.matchAll(
     /<situation>\s*<id>(\d+)<\/id>/gi
    )];

    const campos=atual.match(
     /<customFields(?:\s[^>]*)?>[\s\S]*?<\/customFields>/i
    );

    const integracaoVazia=campos&&(
     /<situacao>\s*<\/situacao>/i.test(campos[0])||
     /<situacao\s*\/>/i.test(campos[0])
    );

    if(estados.length===1&&
       estados[0][1]==='30'&&
       integracaoVazia){

     await auditar({
      etapa:'CONFIRMADA',
      novo:{
       situacao:30,
       integracao:''
      }
     });

     return {
      ok:true,
      confirmado:true,
      situacao:30,
      status_integracao:'',
      motivo:'RETORNADA_RECEPCAO'
     };
    }

    await new Promise(
     r=>setTimeout(r,250)
    );
   }

  }catch(e){
   // Nao repetir POST automaticamente.
  }

  await auditar({
   etapa:'INCERTA',
   motivo:'CONFERENCIA_MANUAL'
  });

  return {
   ok:false,
   confirmado:false,
   motivo:'CONFERENCIA_MANUAL'
  };

 });
}

module.exports={restaurar};
