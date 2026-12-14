'use strict';

async function comBloqueio(pool,ambiente,tarefa,fn){

 if(!['GLOBAL','LOTE1'].includes(ambiente))
  throw Error('AMBIENTE_INVALIDO');

 if(!/^[1-9]\d{0,14}$/.test(String(tarefa)))
  throw Error('TAREFA_INVALIDA');

 const chave=`CGM_UMOV:${ambiente}:${tarefa}`;
 const client=await pool.connect();

 let adquirido=false;
 let destruir=false;

 try{

  const r=await client.query(
   `SELECT pg_try_advisory_lock(
     hashtextextended($1,0)
    ) AS adquirido`,
   [chave]
  );

  adquirido=r.rows[0]?.adquirido===true;

  if(!adquirido)
   return {
    ok:false,
    motivo:'TAREFA_EM_PROCESSAMENTO'
   };

  return await fn(client);

 }finally{

  try{
   if(adquirido){
    await client.query(
     `SELECT pg_advisory_unlock(
       hashtextextended($1,0)
      )`,
     [chave]
    );
   }
  }catch(e){
   destruir=true;
   throw e;
  }finally{
   client.release(destruir);
  }
 }
}

module.exports={comBloqueio};
