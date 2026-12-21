'use strict';

const CONTRATOS={
 ODVV:270,
 ODCV:271,
 ODLS:272,
 ODVT:355,
 ODLN:356
};

function install({
 app,
 siscomIndividual,
 siscomSameOrigin,
 individualWriteAllowed,
 cgmTramContratoDivisao,
 cgmTramScope,
 signedTask,
 siscomCreateJob,
 anexoStorageUpload
}){

 app.use('/api/siscom-gateway/tramitacao',async(req,res,next)=>{

  if(req.method!=='POST'||
     !['tram_lancar_ni','tram_anexar_medicao']
       .includes(req.body?.operation))
    return next();

  res.set('Cache-Control','no-store');

  const user=siscomIndividual(req);

  if(!user)
    return res.status(401).json({
      error:'Login individual SISCOM obrigatorio.'
    });

  if(!siscomSameOrigin(req))
    return res.status(403).json({
      error:'Origem nao autorizada.'
    });

  const operation=req.body.operation;

  const flag=operation==='tram_lancar_ni'
    ? 'SISCOM_MEDICAO_NI_WRITE_ENABLED'
    : 'SISCOM_MEDICAO_ANEXO_WRITE_ENABLED';

  if(!individualWriteAllowed(user)||
     process.env[flag]!=='true')
    return res.status(403).json({
      error:'Lancamento de NI desabilitado.'
    });

  try{

    const p=req.body?.params||{};

    if(operation==='tram_anexar_medicao'){

      const contrato=p.contrato;
      const ss=String(p.ss||'').trim();
      const nomeArquivo=String(p.nomeArquivo||'').trim();
      const descricao=String(p.descricao||'').trim();

      if(
        !Object.values(CONTRATOS).includes(contrato)||
        !/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(ss)||
        !nomeArquivo||
        nomeArquivo.length>200||
        /[\/\\\x00-\x1f]/.test(nomeArquivo)||
        !/\.pdf$/i.test(nomeArquivo)||
        !descricao||
        descricao.length>250||
        p.confirmacao!=='ANEXAR '+ss
      ){
        return res.status(400).json({
          error:'Dados do anexo invalidos.'
        });
      }

      const permitido=cgmTramContratoDivisao(req);
      const scope=cgmTramScope(req);

      const normalizado=String(scope)
        .toUpperCase().replace(/[\s_-]/g,'');

      if(
        (permitido!==null&&permitido!==contrato)||
        (CONTRATOS[normalizado]&&
         CONTRATOS[normalizado]!==contrato)||
        (normalizado==='LOTE1'&&
         ![355,356].includes(contrato))||
        (!CONTRATOS[normalizado]&&
         !['GERAL','LOTE1'].includes(normalizado))
      ){
        return res.status(403).json({
          error:'Contrato fora da divisao autorizada.'
        });
      }

      // O arquivo deve ser recebido e vinculado
      // pelo servidor a sessao individual.
      // Nao aceitar caminhos de Storage do cliente.

      const crypto=require('node:crypto');
      const base64=p.pdfBase64;

      if(
        typeof base64!=='string'||
        base64.length>4*1024*1024||
        base64.length%4!==0||
        !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)
      ){
        return res.status(400).json({
          error:'PDF invalido ou acima de 3 MB.'
        });
      }

      const buffer=Buffer.from(base64,'base64');

      if(
        buffer.length<100||
        buffer.length>3*1024*1024||
        buffer.subarray(0,5).toString()!=='%PDF-'||
        buffer.toString('base64')!==base64
      ){
        return res.status(400).json({
          error:'Conteudo PDF invalido.'
        });
      }

      const arquivo=crypto.randomUUID()+'.pdf';

      const sha256=crypto
        .createHash('sha256')
        .update(buffer)
        .digest('hex');

      await anexoStorageUpload(arquivo,buffer);

      const params={
        contrato,
        ss,
        nomeArquivo,
        descricao,
        arquivo,
        sha256,
        bytes:buffer.length,
        armazenamento:'linux-v1',
        confirmacao:p.confirmacao
      };

      const payload=signedTask(
        operation,
        {
          params,
          __tram_scope:scope
        },
        user.sid
      );

      // Em caso de resposta incerta da fila,
      // preservar o PDF para conferencia.
      const job=await siscomCreateJob(
        operation,
        payload
      );

      return res.status(202).json(job);

    }

    const contrato=p.contrato;
    const ss=String(p.ss||'').trim();
    const ni=String(p.ni||'').trim();
    const idItemContrato=p.idItemContrato;
    const quantidade=p.quantidade;

    if(
      !Object.values(CONTRATOS).includes(contrato)||
      !/^\d{2}\/\d{2}-\d{6}-\d{2}$/.test(ss)||
      !/^\d{10}$/.test(ni)||
      !Number.isSafeInteger(idItemContrato)||
      idItemContrato<=0||
      typeof quantidade!=='number'||
      !Number.isFinite(quantidade)||
      quantidade<=0
    ){
      return res.status(400).json({
        error:'Dados do lancamento invalidos.'
      });
    }

    const permitido=cgmTramContratoDivisao(req);
    const scope=cgmTramScope(req);

    const normalizado=String(scope)
      .toUpperCase()
      .replace(/[\s_-]/g,'');

    if(
      (permitido!==null&&permitido!==contrato)||
      (CONTRATOS[normalizado]&&
       CONTRATOS[normalizado]!==contrato)||
      (normalizado==='LOTE1'&&
       ![355,356].includes(contrato))||
      (!CONTRATOS[normalizado]&&
       !['GERAL','LOTE1'].includes(normalizado))
    ){
      return res.status(403).json({
        error:'Contrato fora da divisao autorizada.'
      });
    }

    if(p.confirmacao!=='LANCAR '+ss)
      return res.status(400).json({
        error:'Confirmacao explicita obrigatoria.'
      });

    const params={
      contrato,
      ss,
      ni,
      idItemContrato,
      quantidade,
      confirmacao:p.confirmacao
    };



    const payload=signedTask(
      operation,
      {
        params,
        __tram_scope:scope
      },
      user.sid
    );

    const job=await siscomCreateJob(
      operation,
      payload
    );

    return res.status(202).json(job);

  }catch(e){

    console.error(
      '[CGM MEDICAO NI]',
      String(e.message).slice(0,200)
    );

    return res.status(409).json({
      error:'Lancamento nao confirmado pela fila. Confira antes de reenviar.'
    });

  }

 });

}

module.exports={install};
